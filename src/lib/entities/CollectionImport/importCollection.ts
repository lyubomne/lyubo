import type { PGliteWithLive } from '@electric-sql/pglite/live';
import { v4 as uuidv4 } from 'uuid';
import { MAX_SYNC_REQUEST_BYTES, MAX_SYNC_REQUEST_CHANGES } from '$lib/constants';
import type { TNillable } from '$lib/types';
import type { IImportPlan } from './types';

/*
 * One local transaction must fit into one request to the server, which refuses a larger one (and
 * a refusal undoes every unsent edit). Half the limits leave room for what the log adds to each
 * change: keys, write ids, the transport.
 */
const TRANSACTION_CHANGES = MAX_SYNC_REQUEST_CHANGES / 2;
const TRANSACTION_BYTES = MAX_SYNC_REQUEST_BYTES / 2;
// What a logged change carries besides its own values
const CHANGE_OVERHEAD_BYTES = 300;

const encoder = new TextEncoder();

const byteLength = (value: unknown) => encoder.encode(JSON.stringify(value)).byteLength;

// PGlite answers in microtasks: without a task boundary the parts run as one task, and the page
// shows no progress and takes no input until the last one. A message waits its turn behind the
// page's other tasks (`scheduler.yield()` goes ahead of them) and, unlike a timer, is not
// throttled in a background tab
const yieldToPage = (): Promise<void> =>
	new Promise((resolve) => {
		const channel = new MessageChannel();

		channel.port1.onmessage = () => {
			channel.port1.close();
			resolve();
		};
		channel.port2.postMessage(null);
	});

interface IImportUnit {
	tags: { id: string; collection_id: string; name: string }[];
	records: {
		id: string;
		collection_id: string;
		name: string;
		rating: number;
		review: string;
		favorite: boolean;
		rated_on: string;
		created_at: string;
	}[];
	relations: { lyubo_id: string; tag_id: string }[];
	changes: number;
	bytes: number;
}

const emptyUnit = (): IImportUnit => ({
	tags: [],
	records: [],
	relations: [],
	changes: 0,
	bytes: 0
});

/*
 * Creates a collection with the records of a plan and returns its id. The tags go first, then
 * the records with their tags, in transactions within the limits of one sync request. The rack
 * shows the records in the order of the file: each one is a millisecond older than the one above.
 * The collection is the last in the rack. Until the last part is written, `collection_imports`
 * hides it, and the next start deletes it if the tab closes first. When a part fails, or a
 * rollback of the sync takes away what was written, the collection is deleted again and the error
 * is thrown.
 */
export const importCollection = async ({
	db,
	collectionId = uuidv4(),
	name,
	plan,
	now = new Date(),
	onProgress
}: {
	db: TNillable<PGliteWithLive>;
	collectionId?: string;
	name: string;
	plan: IImportPlan;
	now?: Date;
	onProgress?: (imported: number, total: number) => void;
}): Promise<string | undefined> => {
	if (!db) {
		return;
	}

	const units = splitIntoUnits({ collectionId, plan, now });
	const written = { tags: 0, records: 0 };

	try {
		for (const [index, unit] of units.entries()) {
			await db.transaction(async (tx) => {
				if (index === 0) {
					// The rest refers to the collection
					await tx.sql`
						INSERT INTO collections (id, name, position)
						SELECT ${collectionId}::uuid, ${name}::text, COALESCE(MAX(position) + 1, 0)::integer
						FROM collections
					`;
					await tx.sql`INSERT INTO collection_imports (collection_id) VALUES (${collectionId})`;
				} else {
					await checkWritten(tx, collectionId, written);
				}

				await writeUnit(tx, unit);

				if (index === units.length - 1) {
					await tx.sql`DELETE FROM collection_imports WHERE collection_id = ${collectionId}`;
				}
			});

			written.tags += unit.tags.length;
			written.records += unit.records.length;
			onProgress?.(written.records, plan.records.length);
			await yieldToPage();
		}
	} catch (err) {
		// No half a file: the collection goes with what was written, here and on the server
		try {
			await db.transaction(async (tx) => {
				await tx.sql`DELETE FROM collections WHERE id = ${collectionId}`;
				await tx.sql`DELETE FROM collection_imports WHERE collection_id = ${collectionId}`;
			});
		} catch (cleanupErr) {
			// The next start deletes it. The user reads why the import failed, not this
			console.error(cleanupErr);
		}

		throw err;
	}

	return collectionId;
};

const splitIntoUnits = ({
	collectionId,
	plan,
	now
}: {
	collectionId: string;
	plan: IImportPlan;
	now: Date;
}): IImportUnit[] => {
	const tagIds = new Map(plan.tags.map((tag) => [tag, uuidv4()]));
	const units: IImportUnit[] = [emptyUnit()];
	const add = (changes: number, bytes: number, fill: (unit: IImportUnit) => void) => {
		let unit = units[units.length - 1];

		if (
			unit.changes &&
			(unit.changes + changes > TRANSACTION_CHANGES || unit.bytes + bytes > TRANSACTION_BYTES)
		) {
			unit = emptyUnit();
			units.push(unit);
		}

		fill(unit);
		unit.changes += changes;
		unit.bytes += bytes;
	};

	for (const [tag, id] of tagIds) {
		const row = { id, collection_id: collectionId, name: tag };

		add(1, byteLength(row) + CHANGE_OVERHEAD_BYTES, (unit) => unit.tags.push(row));
	}

	for (const [index, record] of plan.records.entries()) {
		const id = uuidv4();
		const row = {
			id,
			collection_id: collectionId,
			name: record.name,
			rating: record.rating,
			review: record.review,
			favorite: record.favorite,
			rated_on: record.rated_on,
			created_at: new Date(now.getTime() - index).toISOString()
		};
		const relations = record.tags.map((tag) => ({
			lyubo_id: id,
			tag_id: tagIds.get(tag) as string
		}));

		add(
			1 + relations.length,
			byteLength(row) + (1 + relations.length) * CHANGE_OVERHEAD_BYTES,
			(unit) => {
				unit.records.push(row);
				unit.relations.push(...relations);
			}
		);
	}

	return units;
};

type ITransaction = Parameters<Parameters<PGliteWithLive['transaction']>[0]>[0];

/*
 * A rejected change rolls back every unsent local write, also of this import: a later part would
 * then refer to a collection or tags that are gone, or leave a gap in the records
 */
const checkWritten = async (
	tx: ITransaction,
	collectionId: string,
	written: { tags: number; records: number }
) => {
	const { rows } = await tx.sql<{ hasCollection: boolean; tags: number; records: number }>`
		SELECT
			EXISTS (SELECT 1 FROM collections WHERE id = ${collectionId}) AS "hasCollection",
			(SELECT count(*)::integer FROM tags WHERE collection_id = ${collectionId}) AS tags,
			(SELECT count(*)::integer FROM lyubo WHERE collection_id = ${collectionId}) AS records
	`;
	const [found] = rows;

	if (!found.hasCollection || found.tags !== written.tags || found.records !== written.records) {
		throw new Error('A rollback of the sync took away part of the import');
	}
};

// One statement per table: the views' INSTEAD OF triggers keep and log every row
const writeUnit = async (tx: ITransaction, unit: IImportUnit) => {
	if (unit.tags.length) {
		await tx.sql`
			INSERT INTO tags (id, collection_id, name)
			SELECT id, collection_id, name
			FROM jsonb_to_recordset(${JSON.stringify(unit.tags)}::jsonb)
				AS x(id uuid, collection_id uuid, name text)
		`;
	}

	if (unit.records.length) {
		await tx.sql`
			INSERT INTO lyubo (id, collection_id, name, rating, review, favorite, rated_on, created_at)
			SELECT id, collection_id, name, rating, review, favorite, rated_on, created_at
			FROM jsonb_to_recordset(${JSON.stringify(unit.records)}::jsonb)
				AS x(
					id uuid,
					collection_id uuid,
					name text,
					rating numeric,
					review text,
					favorite boolean,
					rated_on date,
					created_at timestamptz
				)
		`;
	}

	if (unit.relations.length) {
		await tx.sql`
			INSERT INTO lyubo_tags (lyubo_id, tag_id)
			SELECT lyubo_id, tag_id
			FROM jsonb_to_recordset(${JSON.stringify(unit.relations)}::jsonb)
				AS x(lyubo_id uuid, tag_id uuid)
		`;
	}
};
