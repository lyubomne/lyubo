import { describe, expect, it } from 'vitest';
import type { IImportCell, IImportMapping, IImportTable } from './types';
import {
	buildImportPlan,
	describeIssues,
	detectDateOrder,
	getSampleValue,
	guessHasHeader,
	guessMapping,
	toImportTable
} from './utils';

const TODAY = '2026-11-29';

const NO_MAPPING: IImportMapping = {
	name: null,
	rating: null,
	review: null,
	favorite: null,
	rated_on: null,
	tags: null
};

// One row per record, columns: name, rating, date, review, favorite, tags
const table = (rows: IImportCell[][]): IImportTable => toImportTable(rows, false);

const FULL_MAPPING: IImportMapping = {
	name: 0,
	rating: 1,
	rated_on: 2,
	review: 3,
	favorite: 4,
	tags: 5
};

const plan = (rows: IImportCell[][], mapping = FULL_MAPPING, dateOrder = 'dmy' as const) =>
	buildImportPlan({ table: table(rows), mapping, dateOrder, today: TODAY });

describe('guessHasHeader', () => {
	it.each([
		{ name: 'column names', row: ['Title', 'My rating', 'Date', null], result: true },
		{ name: 'a record', row: ['Amélie', '9', '01.02.2026'], result: false },
		{ name: 'a number cell', row: ['Amélie', 9], result: false },
		{ name: 'a date cell', row: ['Amélie', new Date(0)], result: false },
		{ name: 'an empty row', row: [null, ''], result: false }
	])('says $result for $name', ({ row, result }) => {
		expect(guessHasHeader([row, ['Her', '8']])).toBe(result);
	});
});

describe('toImportTable', () => {
	it('drops empty rows and columns and names unnamed columns by their letter', () => {
		const rows = [
			['Title', null, '', 'Note'],
			['Amélie', null, '', null],
			[null, null, '', ''],
			['Her', '', '', 'Sad', 'extra']
		];

		const result = toImportTable(rows, true);

		expect(result.columns).toEqual([
			{ index: 0, label: 'Title' },
			{ index: 3, label: 'Note' },
			{ index: 4, label: 'Column E' }
		]);
		expect(result.rows).toEqual([
			['Amélie', null, '', null, null],
			['Her', '', '', 'Sad', 'extra']
		]);
	});

	it('reads a file of more rows than a call takes arguments', () => {
		const rows = Array.from({ length: 200_000 }, (_, index) => [`r${index}`]);

		expect(toImportTable(rows, false).rows).toHaveLength(200_000);
	});

	it('keeps the first row as a record without a header', () => {
		const result = toImportTable([['Amélie', 9]], false);

		expect(result.columns.map((column) => column.label)).toEqual(['Column A', 'Column B']);
		expect(result.rows).toEqual([['Amélie', 9]]);
	});
});

describe('guessMapping', () => {
	it('maps the columns of a ratings sheet by their Russian names', () => {
		const rows = [
			['Название', 'Рейтинг', 'дата пр.', 'Отзыв'],
			['Resident Evil', '7,4', '08.11.2026', '']
		];

		expect(guessMapping(toImportTable(rows, true), true)).toEqual({
			...NO_MAPPING,
			name: 0,
			rating: 1,
			rated_on: 2,
			review: 3
		});
	});

	it('picks the user’s rating and date over other ratings and dates', () => {
		const header = [
			'Knrm rating',
			'My rating',
			'World premier date',
			'Date',
			'Original Title',
			'Title',
			'Genres',
			'IMDb rating',
			'Note'
		];
		const rows = [header, header.map(() => 'x')];

		expect(guessMapping(toImportTable(rows, true), true)).toEqual({
			...NO_MAPPING,
			name: 5,
			rating: 1,
			rated_on: 3,
			review: 8,
			tags: 6
		});
	});

	it('falls back to the first text column for the name', () => {
		const rows = [
			['Год', 'Что', 'Сколько'],
			[2020, 'Hades', 9]
		];

		expect(guessMapping(toImportTable(rows, true), true).name).toBe(1);
	});

	it('reads a file without column names by its values', () => {
		const review = 'A long review that is clearly longer than any title would ever be.';
		const rows = [
			['Amélie', '9', '01.02.2026', review],
			['Her', '8,5', '02.02.2026', review],
			['Dune', 7, new Date(Date.UTC(2026, 1, 3)), review]
		];

		expect(guessMapping(toImportTable(rows, false), false)).toEqual({
			...NO_MAPPING,
			name: 0,
			rating: 1,
			rated_on: 2,
			review: 3
		});
	});
});

describe('detectDateOrder', () => {
	it.each([
		{ cells: ['31.12.2026', '1.5.2026'], result: 'dmy' },
		{ cells: ['12/31/2026', '1/5/2026'], result: 'mdy' },
		{ cells: ['2026-11-09 21:07:44'], result: 'ymd' },
		{ cells: ['01.02.2026', '03.04.2026'], result: 'dmy' },
		{ cells: [new Date(0), 7], result: 'dmy' }
	])('reads $cells as $result', ({ cells, result }) => {
		expect(detectDateOrder(cells)).toBe(result);
	});
});

describe('buildImportPlan', () => {
	it('converts every field', () => {
		const rows = [
			['Amélie', '9,5', '01.02.2026', 'Sweet', 'yes', 'drama, comedy; Drama'],
			['Her', 8.04, new Date(Date.UTC(2026, 1, 3)), '', true, 'drama']
		];

		const result = plan(rows);

		expect(result.records).toEqual([
			{
				name: 'Amélie',
				rating: 9.5,
				review: 'Sweet',
				favorite: true,
				rated_on: '2026-02-01',
				tags: ['drama', 'comedy']
			},
			{
				name: 'Her',
				rating: 8,
				review: '',
				favorite: true,
				rated_on: '2026-02-03',
				tags: ['drama']
			}
		]);
		expect(result.tags).toEqual(['drama', 'comedy']);
		expect(result.issues).toEqual({});
	});

	it('takes names that differ only in case as one tag, as the server does', () => {
		const result = plan([
			['a', '', '', '', '', 'İzmir, izmir'],
			['b', '', '', '', '', 'IZMIR']
		]);

		expect(result.tags).toEqual(['İzmir']);
		expect(result.records.map((record) => record.tags)).toEqual([['İzmir'], ['İzmir']]);
	});

	it('keeps the first spelling of a tag for the whole collection', () => {
		const result = plan([
			['a', '', '', '', '', 'Drama'],
			['b', '', '', '', '', 'DRAMA, Comedy']
		]);

		expect(result.tags).toEqual(['Drama', 'Comedy']);
		expect(result.records.map((record) => record.tags)).toEqual([['Drama'], ['Drama', 'Comedy']]);
	});

	it('gives values that do not fit their field the default and counts them', () => {
		const rows = [
			['a', '11', '31.02.2026', '', 'maybe', ''],
			['b', '$65', '', '', '', ''],
			['c', '', '', '', '', '']
		];

		const result = plan(rows);

		expect(
			result.records.map(({ rating, rated_on, favorite }) => ({ rating, rated_on, favorite }))
		).toEqual([
			{ rating: 0, rated_on: TODAY, favorite: false },
			{ rating: 0, rated_on: TODAY, favorite: false },
			{ rating: 0, rated_on: TODAY, favorite: false }
		]);
		expect(result.issues).toEqual({
			rating_invalid: 2,
			date_invalid: 1,
			date_missing: 2,
			favorite_invalid: 1
		});
	});

	it('cuts text over the server limits and counts it', () => {
		const rows = [['n'.repeat(201), '', '01.01.2026', 'r'.repeat(20_001), '', 't'.repeat(51)]];

		const result = plan(rows);

		expect(result.records[0].name).toHaveLength(200);
		expect(result.records[0].review).toHaveLength(20_000);
		expect(result.tags).toEqual(['t'.repeat(50)]);
		expect(result.issues).toEqual({ name_cut: 1, review_cut: 1, tag_cut: 1 });
	});

	it('joins the lines of a name', () => {
		const result = plan([['First line\n  second line']], { ...NO_MAPPING, name: 0 });

		expect(result.records[0].name).toBe('First line second line');
	});

	it('skips rows with nothing in the chosen columns', () => {
		const rows = [
			['Amélie', 'unused'],
			['', 'unused']
		];

		const result = plan(rows, { ...NO_MAPPING, name: 0 });

		expect(result.records.map((record) => record.name)).toEqual(['Amélie']);
		expect(result.skippedRows).toBe(1);
	});

	it('gives every record today’s date without a date column, without counting it', () => {
		const result = plan([['Amélie']], { ...NO_MAPPING, name: 0 });

		expect(result.records[0].rated_on).toBe(TODAY);
		expect(result.issues).toEqual({});
	});

	it('reads text dates in the chosen order', () => {
		const result = plan([['a', '', '02/01/2026']], FULL_MAPPING, 'mdy' as 'dmy');

		expect(result.records[0].rated_on).toBe('2026-02-01');
	});
});

describe('getSampleValue', () => {
	it.each([
		{ field: 'rating', cell: '7,4', result: '7.4' },
		{ field: 'rated_on', cell: '1.5.2026', result: '2026-05-01' },
		{ field: 'favorite', cell: 'да', result: 'Yes' },
		{ field: 'tags', cell: 'a; b', result: 'a, b' },
		{ field: 'name', cell: 'two\nlines', result: 'two lines' },
		{ field: 'rating', cell: 'n/a', result: 'n/a' }
	] as const)('shows $cell as $result in $field', ({ field, cell, result }) => {
		const sample = getSampleValue({
			table: table([[null], [cell]]),
			field,
			index: 0,
			dateOrder: 'dmy'
		});

		expect(sample).toBe(result);
	});
});

describe('describeIssues', () => {
	it('says what happens to each kind of value', () => {
		const lines = describeIssues({
			records: [],
			tags: [],
			skippedRows: 1,
			issues: { rating_invalid: 2, date_missing: 1 }
		});

		expect(lines).toEqual([
			'1 row has nothing in these columns: skipped.',
			'2 ratings are not 0 to 10: imported as 0.',
			'1 record has no date: today instead.'
		]);
	});
});
