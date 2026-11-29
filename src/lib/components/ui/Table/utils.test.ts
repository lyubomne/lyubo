import { describe, expect, it } from 'vitest';

import type { ITableColumns, ITableExpandableColumnConfig } from './types';
import { findRowAt, getNextSort, getScrollShift, getTypicalHeight, prepareColumns } from './utils';

interface IRow {
	id: string;
	name: string;
	rating: number;
}

type TColumn = ITableColumns<IRow>;

const name: TColumn = { name: 'name', title: 'Name' };
const rating = (expandableRows: (ITableExpandableColumnConfig[] | null)[]): TColumn => ({
	name: 'rating',
	title: 'Rating',
	expandableRows
});

describe('prepareColumns', () => {
	it('returns no columns while the width is unknown', () => {
		const result = prepareColumns([name], 0);

		expect(result).toEqual({ mainColumns: [], expandableRowsColumns: [] });
	});

	it('keeps a column in the main row above its breakpoint', () => {
		const column = rating([[{ breakpoint: 'md' }]]);

		const result = prepareColumns([name, column], 1_000);

		expect(result).toEqual({ mainColumns: [name, column], expandableRowsColumns: [] });
	});

	it('moves a column into its expandable row at or below its breakpoint', () => {
		const column = rating([[{ breakpoint: 'md', colSpan: 2 }]]);

		const result = prepareColumns([name, column], 768);

		expect(result).toEqual({
			mainColumns: [name],
			expandableRowsColumns: [
				[{ ...column, currentExpandableColumn: { breakpoint: 'md', colSpan: 2 } }]
			]
		});
	});

	it('uses the smallest breakpoint that matches the width', () => {
		const column = rating([[{ breakpoint: 'lg' }], null, [{ breakpoint: 'sm' }]]);

		const { expandableRowsColumns } = prepareColumns([column], 600);

		expect(expandableRowsColumns[2]).toEqual([
			{ ...column, currentExpandableColumn: { breakpoint: 'sm' } }
		]);
		expect(expandableRowsColumns[0]).toBeUndefined();
	});

	it('moves a full-width column into its expandable row at any width', () => {
		const column = rating([[{ breakpoint: 'fullWidth' }]]);

		const { expandableRowsColumns } = prepareColumns([column], 2_000);

		expect(expandableRowsColumns[0]).toEqual([
			{ ...column, currentExpandableColumn: { breakpoint: 'fullWidth' } }
		]);
	});

	it('prefers a matching breakpoint over full width', () => {
		const column = rating([[{ breakpoint: 'fullWidth' }], [{ breakpoint: 'md' }]]);

		const { expandableRowsColumns } = prepareColumns([column], 700);

		expect(expandableRowsColumns[1]).toEqual([
			{ ...column, currentExpandableColumn: { breakpoint: 'md' } }
		]);
		expect(expandableRowsColumns[0]).toBeUndefined();
	});
});

describe('getNextSort', () => {
	it.each([
		{ name: 'an unsorted table', sort: null, expected: { column: 'name', direction: 'asc' } },
		{
			name: 'another column',
			sort: { column: 'rating', direction: 'desc' } as const,
			expected: { column: 'name', direction: 'asc' }
		},
		{
			name: 'the column ascending',
			sort: { column: 'name', direction: 'asc' } as const,
			expected: { column: 'name', direction: 'desc' }
		},
		{
			name: 'the column descending',
			sort: { column: 'name', direction: 'desc' } as const,
			expected: null
		}
	])('cycles the column of $name', ({ sort, expected }) => {
		expect(getNextSort(sort, 'name')).toEqual(expected);
	});
});

describe('findRowAt', () => {
	// Three rows: 0–40, 40–90, 90–130
	const offsets = [0, 40, 90, 130];

	it.each([
		[0, 0],
		[39.5, 0],
		[40, 1],
		[89, 1],
		[90, 2],
		[129, 2]
	])('finds the row at %s px', (y, row) => {
		expect(findRowAt(offsets, y)).toBe(row);
	});

	it('returns the first row above the rows and the last below them', () => {
		expect(findRowAt(offsets, -100)).toBe(0);
		expect(findRowAt(offsets, 500)).toBe(2);
	});

	it('returns 0 when there are no rows', () => {
		expect(findRowAt([0], 10)).toBe(0);
	});
});

describe('getTypicalHeight', () => {
	it('returns the most common height, not the mean', () => {
		expect(getTypicalHeight([40, 50, 40, 40, 50])).toBe(40);
	});

	it('takes the first of equally common heights', () => {
		expect(getTypicalHeight([50, 40])).toBe(50);
	});

	it('returns undefined for no heights', () => {
		expect(getTypicalHeight([])).toBeUndefined();
	});
});

describe('getScrollShift', () => {
	it('adds the change of a record wholly above the view', () => {
		expect(getScrollShift([{ top: 100, previousHeight: 40, height: 50 }], 140)).toBe(10);
		expect(getScrollShift([{ top: 100, previousHeight: 50, height: 40 }], 500)).toBe(-10);
	});

	it('leaves out a record that reaches into the view or lies below its top', () => {
		expect(getScrollShift([{ top: 100, previousHeight: 40, height: 50 }], 139)).toBe(0);
		expect(getScrollShift([{ top: 200, previousHeight: 40, height: 50 }], 100)).toBe(0);
	});

	it('sums the changes of several records', () => {
		const resizes = [
			{ top: 0, previousHeight: 40, height: 50 },
			{ top: 40, previousHeight: 40, height: 44 },
			{ top: 400, previousHeight: 40, height: 50 }
		];

		expect(getScrollShift(resizes, 200)).toBe(14);
	});
});
