import { describe, expect, it } from 'vitest';
import { parseDateText } from './parseDateText';

describe('parseDateText', () => {
	it.each([
		{ text: '2026-11-09', order: 'ymd', result: '2026-11-09' },
		{ text: '2026-11-09 21:07:44', order: 'ymd', result: '2026-11-09' },
		{ text: '2026-11-09T21:07:44Z', order: 'ymd', result: '2026-11-09' },
		{ text: '2026/1/5', order: 'ymd', result: '2026-01-05' },
		{ text: '08.11.2026', order: 'dmy', result: '2026-11-08' },
		{ text: '1.5.2026', order: 'dmy', result: '2026-05-01' },
		{ text: '31/12/26', order: 'dmy', result: '2026-12-31' },
		{ text: '1-5-99', order: 'dmy', result: '1999-05-01' },
		{ text: '12/31/2026', order: 'mdy', result: '2026-12-31' },
		{ text: ' 29.02.2024 ', order: 'dmy', result: '2024-02-29' }
	] as const)('reads $text as $order', ({ text, order, result }) => {
		expect(parseDateText(text, order)).toBe(result);
	});

	it.each([
		{ text: '', order: 'dmy' },
		{ text: '2026', order: 'dmy' },
		{ text: '31.02.2026', order: 'dmy' },
		{ text: '29.02.2026', order: 'dmy' },
		{ text: '12/31/2026', order: 'dmy' },
		{ text: '2026-11-09', order: 'dmy' },
		{ text: '08.11.2026', order: 'ymd' },
		{ text: '1.5.123', order: 'dmy' },
		{ text: '7,4', order: 'dmy' },
		{ text: 'вчера', order: 'dmy' }
	] as const)('gives null for $text as $order', ({ text, order }) => {
		expect(parseDateText(text, order)).toBeNull();
	});
});
