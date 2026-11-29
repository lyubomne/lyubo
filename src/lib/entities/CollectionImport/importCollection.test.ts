import type { PGliteWithLive } from '@electric-sql/pglite/live';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_SYNC_REQUEST_BYTES, MAX_SYNC_REQUEST_CHANGES } from '$lib/constants';
import { ChangeLogSynchronizer } from '$lib/db/sync';
import { createLocalDB, readChangeLog } from '$lib/testing';
import { importCollection } from './importCollection';
import type { IImportPlan, IImportRecord } from './types';
import { buildImportPlan, toImportTable } from './utils';

const NOW = new Date('2026-11-29T12:00:00.000Z');

const record = (overrides: Partial<IImportRecord> = {}): IImportRecord => ({
	name: 'Amélie',
	rating: 9,
	review: '',
	favorite: false,
	rated_on: '2026-11-01',
	tags: [],
	...overrides
});

const importPlan = (records: IImportRecord[], tags: string[] = []): IImportPlan => ({
	records,
	tags,
	skippedRows: 0,
	issues: {}
});

describe('importCollection', () => {
	let db: PGliteWithLive;

	beforeEach(async () => {
		db = await createLocalDB();
	});

	afterEach(async () => {
		await db.close();
	});

	// Every local transaction as the server gets it: its number of changes and its size
	const transactions = async () =>
		(
			await db.query<{ changes: number; bytes: number }>(`
				SELECT count(*)::integer AS changes, sum(octet_length(value::text) + 200)::integer AS bytes
				FROM changes
				GROUP BY transaction_id
				ORDER BY transaction_id
			`)
		).rows;

	it('creates the collection with its records and their tags, in the order of the file', async () => {
		const plan = importPlan(
			[
				record({
					name: 'Amélie',
					rating: 9.5,
					review: 'Sweet',
					favorite: true,
					tags: ['drama', 'comedy']
				}),
				record({ name: 'Her', rating: 8, rated_on: '2026-10-02', tags: ['drama'] })
			],
			['drama', 'comedy']
		);

		const id = await importCollection({ db, name: 'Films', plan, now: NOW });

		const { rows: collections } = await db.sql`SELECT id, name FROM collections`;
		const { rows: records } = await db.sql`
			SELECT name, rating, review, favorite, rated_on, created_at,
				(SELECT array_agg(t.name ORDER BY t.name) FROM lyubo_tags lt JOIN tags t ON t.id = lt.tag_id
					WHERE lt.lyubo_id = l.id) AS tags
			FROM lyubo l WHERE collection_id = ${id}
			ORDER BY created_at DESC
		`;
		expect(collections).toEqual([{ id, name: 'Films' }]);
		expect(records).toEqual([
			{
				name: 'Amélie',
				rating: '9.5',
				review: 'Sweet',
				favorite: true,
				rated_on: '2026-11-01',
				created_at: NOW,
				tags: ['comedy', 'drama']
			},
			{
				name: 'Her',
				rating: '8.0',
				review: '',
				favorite: false,
				rated_on: '2026-10-02',
				created_at: new Date(NOW.getTime() - 1),
				tags: ['drama']
			}
		]);
	});

	it('writes once the tag names that Postgres takes as one in any case', async () => {
		const table = toImportTable(
			[
				['a', 'İzmir, ΟΔΟΣ'],
				['b', 'izmir, οδοσ']
			],
			false
		);
		const plan = buildImportPlan({
			table,
			mapping: { name: 0, rating: null, review: null, favorite: null, rated_on: null, tags: 1 },
			dateOrder: 'dmy',
			today: '2026-11-29'
		});

		const id = await importCollection({ db, name: 'Places', plan, now: NOW });

		const { rows } = await db.sql<{ name: string }>`
			SELECT name FROM tags WHERE collection_id = ${id} ORDER BY name
		`;
		expect(rows.map((row) => row.name)).toEqual(['İzmir', 'ΟΔΟΣ']);
	});

	it('logs every row for the server', async () => {
		const plan = importPlan([record({ tags: ['drama'] })], ['drama']);

		await importCollection({ db, name: 'Films', plan, now: NOW });

		expect(
			(await readChangeLog(db)).map((change) => `${change.operation} ${change.table_name}`)
		).toEqual(['insert collections', 'insert tags', 'insert lyubo', 'insert lyubo_tags']);
	});

	it('puts the collection at the end of the rack', async () => {
		await db.sql`INSERT INTO collections (id, name, position) VALUES (gen_random_uuid(), 'First', 4)`;

		const id = await importCollection({ db, name: 'Films', plan: importPlan([]), now: NOW });

		const { rows } = await db.sql<{
			position: number;
		}>`SELECT position FROM collections WHERE id = ${id}`;
		expect(rows).toEqual([{ position: 5 }]);
	});

	it('splits many records into transactions the server takes in one request each', async () => {
		const tags = Array.from({ length: 300 }, (_, index) => `tag ${index}`);
		const plan = importPlan(
			Array.from({ length: 700 }, (_, index) =>
				record({ name: `r${index}`, tags: [tags[index % 300]] })
			),
			tags
		);

		await importCollection({ db, name: 'Films', plan, now: NOW });

		const result = await transactions();
		const { rows } = await db.sql<{
			count: number;
		}>`SELECT count(*)::integer AS count FROM lyubo_tags`;
		expect(result.length).toBeGreaterThan(1);
		expect(result.every((transaction) => transaction.changes <= MAX_SYNC_REQUEST_CHANGES)).toBe(
			true
		);
		expect(rows).toEqual([{ count: 700 }]);
	});

	it('splits long reviews into transactions within the request size', async () => {
		const plan = importPlan(
			Array.from({ length: 80 }, (_, index) =>
				record({ name: `r${index}`, review: 'ж'.repeat(20_000) })
			)
		);

		await importCollection({ db, name: 'Films', plan, now: NOW });

		const result = await transactions();
		expect(result.length).toBeGreaterThan(1);
		expect(result.every((transaction) => transaction.bytes <= MAX_SYNC_REQUEST_BYTES)).toBe(true);
	});

	it('reports the records written so far', async () => {
		const onProgress = vi.fn();
		const plan = importPlan(
			Array.from({ length: 300 }, (_, index) => record({ name: `r${index}` }))
		);

		await importCollection({ db, name: 'Films', plan, now: NOW, onProgress });

		expect(onProgress.mock.calls.at(-1)).toEqual([300, 300]);
		expect(onProgress.mock.calls.length).toBeGreaterThan(1);
	});

	it('deletes the collection again when a later part fails', async () => {
		const plan = importPlan([
			...Array.from({ length: 300 }, (_, index) => record({ name: `r${index}` })),
			record({ rated_on: 'not a date' })
		]);

		await expect(importCollection({ db, name: 'Films', plan, now: NOW })).rejects.toThrow();

		const { rows: collections } = await db.sql`SELECT id FROM collections`;
		const { rows: records } = await db.sql`SELECT id FROM lyubo`;
		expect(collections).toEqual([]);
		expect(records).toEqual([]);
	});
	it('marks the collection unfinished until its last part is written', async () => {
		const unfinished: Promise<unknown[]>[] = [];
		const plan = importPlan(
			Array.from({ length: 300 }, (_, index) => record({ name: `r${index}` }))
		);

		const id = await importCollection({
			db,
			name: 'Films',
			plan,
			now: NOW,
			// Runs after each part, before the next one starts
			onProgress: () =>
				unfinished.push(
					db.sql`SELECT collection_id FROM collection_imports`.then(({ rows }) => rows)
				)
		});

		const results = await Promise.all(unfinished);
		expect(results.length).toBeGreaterThan(1);
		expect(results.at(0)).toEqual([{ collection_id: id }]);
		expect(results.at(-1)).toEqual([]);
	});

	it('stops and deletes the collection when a rollback takes away a written part', async () => {
		const synchronizer = new ChangeLogSynchronizer(db);
		const plan = importPlan(
			Array.from({ length: 300 }, (_, index) => record({ name: `r${index}` }))
		);

		const result = importCollection({
			db,
			name: 'Films',
			plan,
			now: NOW,
			// A change the server refused, between two parts
			onProgress: (imported) => imported < 300 && void synchronizer.rollback()
		});

		await expect(result).rejects.toThrow();
		const { rows: collections } = await db.sql`SELECT id FROM collections`;
		const { rows: records } = await db.sql`SELECT id FROM lyubo`;
		const { rows: unfinished } = await db.sql`SELECT collection_id FROM collection_imports`;
		expect(collections).toEqual([]);
		expect(records).toEqual([]);
		expect(unfinished).toEqual([]);
	});
});
