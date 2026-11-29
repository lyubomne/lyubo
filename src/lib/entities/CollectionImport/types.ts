import type { TDateOrder } from '$lib/types';
import type { IMPORT_FIELDS } from './utils';

// A cell as the file gives it: CSV has only text, a spreadsheet also numbers, booleans and dates
export type IImportCell = string | number | boolean | Date | null;

// One table of a file: the only one of a CSV, a sheet of a workbook
export interface IImportSheet {
	name: string;
	rows: IImportCell[][];
}

export interface IImportColumn {
	// Index into every row of `IImportTable.rows`
	index: number;
	label: string;
}

// A sheet without its header row and without empty rows and columns
export interface IImportTable {
	columns: IImportColumn[];
	rows: IImportCell[][];
}

export type IImportField = (typeof IMPORT_FIELDS)[number];

// The column each field takes its values from, `null`: not imported
export type IImportMapping = Record<IImportField, number | null>;

export interface IImportOptions {
	table: IImportTable;
	mapping: IImportMapping;
	dateOrder: TDateOrder;
	// 'YYYY-MM-DD' in the user's time zone: the date of a record without one
	today: string;
}

export interface IImportRecord {
	name: string;
	rating: number;
	review: string;
	favorite: boolean;
	// 'YYYY-MM-DD'
	rated_on: string;
	tags: string[];
}

// Values that do not import as they are: the summary says how many
export type IImportIssue =
	| 'rating_invalid'
	| 'date_invalid'
	| 'date_missing'
	| 'favorite_invalid'
	| 'name_cut'
	| 'review_cut'
	| 'tag_cut';

export interface IImportPlan {
	// In the order of the file
	records: IImportRecord[];
	// The tags of the new collection, each name once in any case
	tags: string[];
	// Rows with nothing in the chosen columns
	skippedRows: number;
	issues: Partial<Record<IImportIssue, number>>;
}

export interface ICollectionImportProps {
	open: boolean;
	onImported: (collectionId: string) => void;
}
