import { decodeText } from '$lib/utils';
import type { IImportSheet } from './types';

// A file the import cannot read; the message is written for the user
export class ImportFileError extends Error {}

export const IMPORT_FILE_TYPES = '.csv,.tsv,.txt,.xlsx';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const TEXT_EXTENSIONS = new Set(['csv', 'tsv', 'txt']);

const baseName = (fileName: string) => fileName.replace(/\.[^.]*$/, '').trim();

/*
 * The tables of a file: every sheet of a workbook that has a value, or the one table of a CSV in
 * any common encoding and separator. The parsers load only when a file is read.
 */
export const readSheets = async (file: File): Promise<IImportSheet[]> => {
	const extension = /\.([^.]*)$/.exec(file.name)?.[1]?.toLowerCase() ?? '';

	if (extension === 'xls' || extension === 'numbers' || extension === 'ods') {
		throw new ImportFileError('This file type is not supported. Save it as .xlsx or CSV.');
	}

	const isWorkbook = extension === 'xlsx' || file.type === XLSX_TYPE;
	const isText = TEXT_EXTENSIONS.has(extension) || (!extension && file.type.startsWith('text/'));

	// `accept` filters only the file picker: a dropped file can be anything
	if (!isWorkbook && !isText) {
		throw new ImportFileError('This file type is not supported. Choose a CSV or .xlsx file.');
	}

	if (isWorkbook) {
		const { default: readXlsxFile } = await import('read-excel-file/universal');
		let sheets;

		try {
			sheets = await readXlsxFile(file);
		} catch (err) {
			console.error(err);
			throw new ImportFileError('Could not read this workbook. Save it again as .xlsx or CSV.');
		}

		return sheets
			.map(({ sheet, data }) => ({ name: sheet, rows: data }))
			.filter((sheet) =>
				sheet.rows.some((row) => row.some((cell) => cell !== null && cell !== ''))
			);
	}

	const text = decodeText(new Uint8Array(await file.arrayBuffer()));
	const { default: Papa } = await import('papaparse');
	// A file of one column has no separator to find: that is not an error
	const { data } = Papa.parse<string[]>(text, {
		skipEmptyLines: 'greedy',
		delimitersToGuess: [',', '\t', ';', '|']
	});

	return data.length ? [{ name: baseName(file.name), rows: data }] : [];
};
