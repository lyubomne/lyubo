import { describe, expect, it } from 'vitest';
import { parseDecimalText } from './parseDecimalText';

describe('parseDecimalText', () => {
	it.each([
		{ text: '7', result: 7 },
		{ text: '7,4', result: 7.4 },
		{ text: '7.4', result: 7.4 },
		{ text: ' 10 ', result: 10 },
		{ text: '1 000,5', result: 1000.5 },
		{ text: '1\u00a0000', result: 1000 },
		{ text: ',5', result: 0.5 },
		{ text: '-1', result: -1 }
	])('reads $text', ({ text, result }) => {
		expect(parseDecimalText(text)).toBe(result);
	});

	it.each(['', ' ', '7/10', '$65', '1e3', '7,4,1', 'abc', '1.2.3'])('gives null for %j', (text) => {
		expect(parseDecimalText(text)).toBeNull();
	});
});
