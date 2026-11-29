import { describe, expect, it } from 'vitest';
import { decodeText } from './decodeText';

const TEXT = 'Название,Rating\nАмели,9';

const utf16le = (text: string, bom: boolean) => {
	const bytes = new Uint8Array((bom ? 2 : 0) + text.length * 2);
	const view = new DataView(bytes.buffer);

	if (bom) {
		view.setUint16(0, 0xfeff, true);
	}

	for (let i = 0; i < text.length; i++) {
		view.setUint16((bom ? 2 : 0) + i * 2, text.charCodeAt(i), true);
	}

	return bytes;
};

const utf16be = (text: string) => {
	const bytes = new Uint8Array(2 + text.length * 2);
	const view = new DataView(bytes.buffer);

	view.setUint16(0, 0xfeff, false);

	for (let i = 0; i < text.length; i++) {
		view.setUint16(2 + i * 2, text.charCodeAt(i), false);
	}

	return bytes;
};

// Windows-1251: А = 0xC0 … я = 0xFF
const cp1251 = (text: string) =>
	Uint8Array.from(text, (char) => {
		const code = char.charCodeAt(0);

		return code >= 0x410 && code <= 0x44f ? code - 0x410 + 0xc0 : code;
	});

// Windows-1252: Latin-1 letters at their own code points
const cp1252 = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

describe('decodeText', () => {
	it.each([
		{ name: 'UTF-8', bytes: new TextEncoder().encode(TEXT) },
		{
			name: 'UTF-8 with a byte order mark',
			bytes: Uint8Array.of(0xef, 0xbb, 0xbf, ...new TextEncoder().encode(TEXT))
		},
		{ name: 'UTF-16 LE with a byte order mark', bytes: utf16le(TEXT, true) },
		{ name: 'UTF-16 LE without a byte order mark', bytes: utf16le(TEXT, false) },
		{ name: 'UTF-16 BE with a byte order mark', bytes: utf16be(TEXT) },
		{ name: 'Windows-1251', bytes: cp1251(TEXT) }
	])('reads $name', ({ bytes }) => {
		expect(decodeText(bytes)).toBe(TEXT);
	});

	it.each([
		{
			name: 'Windows-1251 with one-letter words',
			text: 'Кино и я,9\nДом в лесу,8',
			encode: cp1251
		},
		{ name: 'Windows-1252', text: 'Title,Note\nAmélie,Café crème\nGröße,año', encode: cp1252 }
	])('tells the code page of $name', ({ text, encode }) => {
		expect(decodeText(encode(text))).toBe(text);
	});

	it('reads an empty file', () => {
		expect(decodeText(new Uint8Array())).toBe('');
	});
});
