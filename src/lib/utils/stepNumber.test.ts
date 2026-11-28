import { describe, expect, it } from 'vitest';
import { stepNumber } from './stepNumber';

describe('stepNumber', () => {
	it.each([
		{ value: 7.3, delta: 1, result: 8.3 },
		{ value: 7.3, delta: 0.1, result: 7.4 },
		{ value: 0.2, delta: 0.1, result: 0.3 },
		{ value: 8, delta: -0.1, result: 7.9 },
		{ value: 7.3, delta: -1, result: 6.3 }
	])('adds $delta to $value without float noise', ({ value, delta, result }) => {
		expect(stepNumber({ value, delta, min: 0, max: 10 })).toBe(result);
	});

	it.each([
		{ value: 9.5, delta: 1, result: 10 },
		{ value: 0.4, delta: -1, result: 0 },
		{ value: 12, delta: 0.1, result: 10 }
	])('keeps $value + $delta within the range', ({ value, delta, result }) => {
		expect(stepNumber({ value, delta, min: 0, max: 10 })).toBe(result);
	});

	it('starts from the minimum when the value is not a number', () => {
		expect(stepNumber({ value: NaN, delta: 1, min: 0, max: 10 })).toBe(1);
	});
});
