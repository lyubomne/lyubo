import { describe, expect, it } from 'vitest';
import { toLowerCaseKey } from './toLowerCaseKey';

describe('toLowerCaseKey', () => {
	it.each([
		{ text: 'Drama', result: 'drama' },
		{ text: 'ДРАМА Ёлки', result: 'драма ёлки' },
		{ text: 'İzmir', result: 'izmir' },
		{ text: 'ΟΔΟΣ', result: 'οδοσ' },
		{ text: 'ǅ', result: 'ǆ' }
	])('gives $result for $text', ({ text, result }) => {
		expect(toLowerCaseKey(text)).toBe(result);
	});
});
