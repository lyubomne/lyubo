import { describe, expect, it } from 'vitest';
import { formatDecimal } from './formatDecimal';

describe('formatDecimal', () => {
	it.each([
		{ value: '8', result: '8.0' },
		{ value: 8, result: '8.0' },
		{ value: '8.0', result: '8.0' },
		{ value: '7.5', result: '7.5' },
		{ value: '0', result: '0.0' },
		{ value: ' 10 ', result: '10.0' }
	])('writes $value with the scale of the column', ({ value, result }) => {
		expect(formatDecimal(value, 1)).toBe(result);
	});

	it.each([
		{ value: '', result: '' },
		{ value: null, result: '' },
		{ value: undefined, result: '' },
		{ value: 'abc', result: 'abc' }
	])('keeps $value that is not a number', ({ value, result }) => {
		expect(formatDecimal(value, 1)).toBe(result);
	});
});
