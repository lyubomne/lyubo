const isSameValue = (a: unknown, b: unknown): boolean => {
	if (Object.is(a, b)) {
		return true;
	}

	// `timestamptz` columns read as new `Date`s, `jsonb` arrays (the tags of a record) as new arrays
	if (a instanceof Date && b instanceof Date) {
		return a.getTime() === b.getTime();
	}

	if (Array.isArray(a) && Array.isArray(b)) {
		return a.length === b.length && a.every((item, index) => isSameValue(item, b[index]));
	}

	return false;
};

const isSameRow = (a: object, b: object): boolean => {
	const keys = Object.keys(a);

	return (
		keys.length === Object.keys(b).length &&
		keys.every((key) => isSameValue(a[key as keyof typeof a], b[key as keyof typeof b]))
	);
};

/*
 * A query result is all new objects. Returns `next` with every row that has not changed since
 * `previous` (same `key`, same values) replaced by its previous object, so a keyed `{#each}` updates
 * only the rows that changed. Values are compared one level deep: an object column counts as
 * changed.
 */
export const reuseUnchangedRows = <TRow extends object>(
	previous: TRow[],
	next: TRow[],
	key: keyof TRow
): TRow[] => {
	if (previous.length === 0) {
		return next;
	}

	const previousByKey = new Map(previous.map((row) => [row[key], row]));

	return next.map((row) => {
		const previousRow = previousByKey.get(row[key]);

		return previousRow && isSameRow(previousRow, row) ? previousRow : row;
	});
};
