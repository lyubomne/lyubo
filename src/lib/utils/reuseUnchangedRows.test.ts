import { describe, expect, it } from 'vitest';
import { reuseUnchangedRows } from './reuseUnchangedRows';

const row = (id: string, values: Record<string, unknown> = {}) => ({
	id,
	name: `Record ${id}`,
	created_at: new Date('2026-01-01T00:00:00Z'),
	tags: ['tag-1', 'tag-2'],
	...values
});

describe('reuseUnchangedRows', () => {
	it('keeps the previous object of a row whose values are the same', () => {
		const previous = [row('a'), row('b')];

		const result = reuseUnchangedRows(previous, [row('a'), row('b')], 'id');

		expect(result[0]).toBe(previous[0]);
		expect(result[1]).toBe(previous[1]);
	});

	it.each([
		['a text column', { name: 'Renamed' }],
		['a date', { created_at: new Date('2026-01-02T00:00:00Z') }],
		['an item of an array', { tags: ['tag-1', 'tag-3'] }],
		['the length of an array', { tags: ['tag-1'] }],
		['an object column', { meta: {} }]
	])('takes the new object of a row when %s changed', (_, values) => {
		const previous = [row('a', 'meta' in values ? { meta: {} } : {})];
		const next = [row('a', values)];

		expect(reuseUnchangedRows(previous, next, 'id')[0]).toBe(next[0]);
	});

	it('follows the new order and takes new rows, leaving out removed ones', () => {
		const previous = [row('a'), row('b'), row('c')];
		const next = [row('c'), row('d'), row('a')];

		const result = reuseUnchangedRows(previous, next, 'id');

		expect(result).toEqual(next);
		expect(result[0]).toBe(previous[2]);
		expect(result[1]).toBe(next[1]);
		expect(result[2]).toBe(previous[0]);
	});
});
