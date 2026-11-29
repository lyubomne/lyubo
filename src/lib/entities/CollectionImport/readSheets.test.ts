import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportFileError, readSheets } from './readSheets';

const utf16le = (text: string) => {
	const bytes = new Uint8Array(2 + text.length * 2);
	const view = new DataView(bytes.buffer);

	view.setUint16(0, 0xfeff, true);

	for (let i = 0; i < text.length; i++) {
		view.setUint16(2 + i * 2, text.charCodeAt(i), true);
	}

	return bytes;
};

describe('readSheets', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('reads a CSV with commas, quotes and line breaks in a value', async () => {
		const file = new File(
			['Название,Отзыв\n"Амели","Первая строка\nвторая, с запятой"\n'],
			'Фильмы.csv'
		);

		const sheets = await readSheets(file);

		expect(sheets).toEqual([
			{
				name: 'Фильмы',
				rows: [
					['Название', 'Отзыв'],
					['Амели', 'Первая строка\nвторая, с запятой']
				]
			}
		]);
	});

	it.each([
		{ name: 'tabs in UTF-16', bytes: utf16le('"Title"\t"My rating"\n"Amélie"\t"9"\n') },
		{ name: 'semicolons', bytes: new TextEncoder().encode('Title;My rating\nAmélie;9\n') }
	])('finds the separator: $name', async ({ bytes }) => {
		const file = new File([bytes], 'votes.csv');

		const [sheet] = await readSheets(file);

		expect(sheet.rows).toEqual([
			['Title', 'My rating'],
			['Amélie', '9']
		]);
	});

	it('reads a file of one column', async () => {
		const file = new File(['Title\nAmélie\nHer\n'], 'list.txt');

		const [sheet] = await readSheets(file);

		expect(sheet.rows).toEqual([['Title'], ['Amélie'], ['Her']]);
	});

	it('gives no tables for an empty file', async () => {
		const file = new File(['\n\n'], 'empty.csv');

		expect(await readSheets(file)).toEqual([]);
	});

	it('refuses an old Excel file', async () => {
		const file = new File([new Uint8Array([0xd0, 0xcf])], 'ratings.xls');

		await expect(readSheets(file)).rejects.toBeInstanceOf(ImportFileError);
	});

	it.each(['poster.png', 'notes.pdf', 'archive'])(
		'refuses %s, dropped past the picker',
		async (name) => {
			const file = new File(['%PDF-1.7'], name);

			await expect(readSheets(file)).rejects.toBeInstanceOf(ImportFileError);
		}
	);

	it('refuses a broken workbook with a message for the user', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const file = new File(['not a zip'], 'ratings.xlsx');

		await expect(readSheets(file)).rejects.toBeInstanceOf(ImportFileError);
	});
});
