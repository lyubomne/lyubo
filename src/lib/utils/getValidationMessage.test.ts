import { describe, expect, it } from 'vitest';
import z from 'zod';
import { getValidationMessage } from './getValidationMessage';

const RANGE_MESSAGE = '0 to 10';
const rating = z.number({ error: RANGE_MESSAGE }).min(0, RANGE_MESSAGE).max(10, RANGE_MESSAGE);
const name = z.string().max(3, 'Up to 3 characters').startsWith('a', 'Starts with a');

describe('getValidationMessage', () => {
	it('returns nothing for valid text', () => {
		expect(getValidationMessage({ schema: name, text: 'ab' })).toBe('');
	});

	it('returns the message of the first broken rule', () => {
		expect(getValidationMessage({ schema: name, text: 'bcde' })).toBe('Up to 3 characters');
	});

	it('returns nothing without a schema', () => {
		expect(getValidationMessage({ schema: undefined, text: 'anything' })).toBe('');
	});

	describe('for a number field', () => {
		it.each(['0', '7.5', ' 10 '])('checks %j as a number', (text) => {
			expect(getValidationMessage({ schema: rating, text, isNumber: true })).toBe('');
		});

		it.each(['11', '-1'])('rejects %j out of range', (text) => {
			expect(getValidationMessage({ schema: rating, text, isNumber: true })).toBe(RANGE_MESSAGE);
		});

		// Number('') is 0, which the range accepts
		it.each(['', '  '])('rejects %j as no number', (text) => {
			expect(getValidationMessage({ schema: rating, text, isNumber: true })).toBe(RANGE_MESSAGE);
		});
	});
});
