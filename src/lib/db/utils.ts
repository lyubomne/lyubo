import type { TNillable } from '$lib/types';
import type { PGliteWithLive } from '@electric-sql/pglite/live';
import { identifier } from '@electric-sql/pglite/template';

// TODO: Add error handler? Should a consumer handle error?
export const updateFieldById = <TValue>({
	db,
	rowId,
	name,
	value,
	tableName
}: {
	db: TNillable<PGliteWithLive>;
	rowId: string;
	name: string;
	value: TValue;
	tableName: string;
}) => {
	if (!db) {
		return;
	}

	return db.sql`
			UPDATE ${identifier`${tableName}`}
			SET ${identifier`${name}`} = ${value}
			WHERE id = ${rowId}
		`;
};

export const assignRelation = ({
	db,
	table,
	leftKey,
	rightKey,
	leftId,
	rightId
}: {
	db: TNillable<PGliteWithLive>;
	table: string;
	leftKey: string;
	rightKey: string;
	leftId: string;
	rightId: string;
}) => {
	if (!db) return;

	return db.sql`
    INSERT INTO ${identifier`${table}`} (
      ${identifier`${leftKey}`},
      ${identifier`${rightKey}`}
    )
    VALUES (${leftId}, ${rightId})
    ON CONFLICT DO NOTHING
  `;
};

export const unassignRelation = ({
	db,
	table,
	leftKey,
	rightKey,
	leftId,
	rightId
}: {
	db: TNillable<PGliteWithLive>;
	table: string;
	leftKey: string;
	rightKey: string;
	leftId: string;
	rightId: string;
}) => {
	if (!db) return;

	return db.sql`
    DELETE FROM ${identifier`${table}`}
    WHERE ${identifier`${leftKey}`} = ${leftId}
      AND ${identifier`${rightKey}`} = ${rightId}
  `;
};

// SQLSTATE of a local check whose message is written for the user (`tags_assert_unique_name`)
export const USER_ERROR_CODE = 'LY001';

/*
 * Returns the message to show for a failed local write, and logs a failure the user cannot fix to
 * the console. A local check (`USER_ERROR_CODE`) says why in its own words; anything else gets a
 * general message, naming the `subject` when the error is not shown at its field.
 */
export const reportWriteError = (err: unknown, subject?: string): string => {
	if (err instanceof Error && 'code' in err && err.code === USER_ERROR_CODE) {
		return err.message;
	}

	console.error(err);

	return subject ? `Could not save ${subject}. Try again.` : 'Could not save. Try again.';
};
