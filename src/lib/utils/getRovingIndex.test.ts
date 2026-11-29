import { describe, expect, it } from 'vitest';
import { getRovingIndex } from './getRovingIndex';

describe('getRovingIndex', () => {
	it.each([
		{ key: 'ArrowRight', index: 1, result: 2 },
		{ key: 'ArrowLeft', index: 1, result: 0 },
		{ key: 'Home', index: 2, result: 0 },
		{ key: 'End', index: 0, result: 3 }
	])('moves from $index with $key', ({ key, index, result }) => {
		expect(getRovingIndex({ key, index, count: 4 })).toBe(result);
	});

	it.each([
		{ key: 'ArrowRight', index: 3, result: 0 },
		{ key: 'ArrowLeft', index: 0, result: 3 }
	])('wraps around from $index with $key', ({ key, index, result }) => {
		expect(getRovingIndex({ key, index, count: 4 })).toBe(result);
	});

	it.each(['Tab', 'Enter', 'ArrowDown', 'a'])('ignores %s', (key) => {
		expect(getRovingIndex({ key, index: 1, count: 4 })).toBeUndefined();
	});

	it('ignores every key in an empty group', () => {
		expect(getRovingIndex({ key: 'Home', index: 0, count: 0 })).toBeUndefined();
	});
});
