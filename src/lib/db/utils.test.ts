import type { PGliteWithLive } from '@electric-sql/pglite/live';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	COLLECTION_ID,
	LYUBO_ID,
	OTHER_TAG_ID,
	createLocalDB,
	serverTag,
	syncIn
} from '$lib/testing';
import { reportWriteError } from './utils';

// The write fails in real SQL, so the test covers what the local schema raises
const failedWrite = async (write: Promise<unknown>): Promise<unknown> => {
	try {
		await write;
	} catch (err) {
		return err;
	}

	throw new Error('The write did not fail');
};

describe('reportWriteError', () => {
	let db: PGliteWithLive;
	let consoleError: ReturnType<typeof vi.spyOn>;

	beforeEach(async () => {
		db = await createLocalDB();
		consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(async () => {
		await db.close();
		vi.restoreAllMocks();
	});

	it('returns the message of a local check, without logging it', async () => {
		await syncIn(db, 'tags', [serverTag({ name: 'Drama' })]);
		const err = await failedWrite(
			db.sql`INSERT INTO tags (id, collection_id, name) VALUES (${OTHER_TAG_ID}, ${COLLECTION_ID}, 'drama')`
		);

		const message = reportWriteError(err);

		expect(message).toBe('A tag with this name already exists');
		expect(consoleError).not.toHaveBeenCalled();
	});

	it.each([
		{
			failure: 'a unique index (23505)',
			write: async (db: PGliteWithLive) => {
				await db.sql`INSERT INTO lyubo (id, collection_id) VALUES (${LYUBO_ID}, ${COLLECTION_ID})`;
				await db.sql`INSERT INTO lyubo (id, collection_id) VALUES (${LYUBO_ID}, ${COLLECTION_ID})`;
			}
		},
		{
			failure: 'a value of the wrong type',
			write: (db: PGliteWithLive) =>
				db.sql`INSERT INTO lyubo (id, collection_id, rating) VALUES (${LYUBO_ID}, ${COLLECTION_ID}, 'null')`
		}
	])('returns a general message for $failure and logs the error', async ({ write }) => {
		const err = await failedWrite(write(db));

		const message = reportWriteError(err);

		expect(message).toBe('Could not save. Try again.');
		expect(consoleError).toHaveBeenCalledWith(err);
	});

	it('names the subject that was not saved', async () => {
		const err = await failedWrite(
			db.sql`INSERT INTO lyubo (id, collection_id, rating) VALUES (${LYUBO_ID}, ${COLLECTION_ID}, 'null')`
		);

		expect(reportWriteError(err, 'the date')).toBe('Could not save the date. Try again.');
	});
});
