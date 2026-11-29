import { ColumnLimits, DATE_ORDERS, RatingRange } from '$lib/constants';
import type { TDateOrder } from '$lib/types';
import { parseDateText, parseDecimalText, toLowerCaseKey } from '$lib/utils';
import type {
	IImportCell,
	IImportField,
	IImportIssue,
	IImportMapping,
	IImportOptions,
	IImportPlan,
	IImportRecord,
	IImportTable
} from './types';

export const IMPORT_FIELDS = ['name', 'rating', 'review', 'favorite', 'rated_on', 'tags'] as const;

// The titles of the table's columns
export const IMPORT_FIELD_LABELS: Record<IImportField, string> = {
	name: 'Name',
	rating: 'Rating',
	review: 'Review',
	favorite: 'Favorite',
	rated_on: 'Rated on',
	tags: 'Tags'
};

export const DATE_ORDER_LABELS: Record<TDateOrder, string> = {
	dmy: 'Day first: 31.12.2026',
	mdy: 'Month first: 12/31/2026',
	ymd: 'Year first: 2026-12-31'
};

/*
 * Column names that mean a field, the likelier ones first. A header matches after
 * `normalizeHeader`. Exact names only: 'IMDb rating' is not the user's rating.
 */
const FIELD_HEADERS: Record<IImportField, string[]> = {
	name: [
		'name',
		'title',
		'название',
		'наименование',
		'имя',
		'фильм',
		'сериал',
		'игра',
		'книга',
		'movie',
		'film',
		'show',
		'game',
		'book',
		'item'
	],
	rating: [
		'my rating',
		'моя оценка',
		'rating',
		'оценка',
		'рейтинг',
		'my score',
		'score',
		'rate',
		'stars',
		'баллы'
	],
	review: [
		'review',
		'отзыв',
		'рецензия',
		'my review',
		'мой отзыв',
		'note',
		'notes',
		'заметка',
		'заметки',
		'comment',
		'comments',
		'комментарий',
		'комментарии'
	],
	favorite: [
		'favorite',
		'favourite',
		'favorites',
		'избранное',
		'любимое',
		'любимый',
		'fav',
		'liked'
	],
	rated_on: [
		'rated on',
		'date rated',
		'дата оценки',
		'date watched',
		'дата просмотра',
		'дата пр',
		'watched',
		'date read',
		'date',
		'дата'
	],
	tags: ['tags', 'теги', 'тэги', 'метки', 'labels', 'genres', 'жанры', 'genre', 'жанр', 'категории']
};

const FAVORITE_ON = new Set([
	'true',
	'yes',
	'y',
	'1',
	'+',
	'x',
	'✓',
	'✔',
	'★',
	'♥',
	'❤',
	'да',
	'д'
]);
const FAVORITE_OFF = new Set(['false', 'no', 'n', '0', '-', 'нет', 'н']);

const TAG_SEPARATOR = /[,;|\n]/;

const normalizeHeader = (text: string) =>
	text
		.toLowerCase()
		.replace(/ё/g, 'е')
		.replace(/[.:*#№()[\]]/g, '')
		.replace(/\s+/g, ' ')
		.trim();

const pad = (value: number) => String(value).padStart(2, '0');

// A spreadsheet date is midnight UTC of its day
const formatDate = (date: Date) =>
	`${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

export const isEmptyCell = (cell: IImportCell): boolean =>
	cell === null || (typeof cell === 'string' && cell.trim() === '');

// A cell the way a person reads it
export const cellToText = (cell: IImportCell): string => {
	if (cell === null) {
		return '';
	}

	if (cell instanceof Date) {
		return Number.isNaN(cell.getTime()) ? '' : formatDate(cell);
	}

	if (typeof cell === 'boolean') {
		return cell ? 'Yes' : 'No';
	}

	return String(cell).trim();
};

// 'A', 'B', … 'Z', 'AA': the name a spreadsheet gives a column
const columnLetter = (index: number): string =>
	(index >= 26 ? columnLetter(Math.floor(index / 26) - 1) : '') +
	String.fromCharCode(65 + (index % 26));

const isValueLike = (cell: IImportCell) =>
	typeof cell === 'number' ||
	typeof cell === 'boolean' ||
	cell instanceof Date ||
	(typeof cell === 'string' &&
		(parseDecimalText(cell) !== null || DATE_ORDERS.some((order) => parseDateText(cell, order))));

/*
 * Whether the first row names the columns: it holds text only, and none of it reads as a number
 * or a date.
 */
export const guessHasHeader = (rows: IImportCell[][]): boolean => {
	const cells = (rows[0] ?? []).filter((cell) => !isEmptyCell(cell));

	return cells.length > 0 && cells.every((cell) => typeof cell === 'string' && !isValueLike(cell));
};

/*
 * The rows to import and their columns. Rows and columns without a value are dropped; a column
 * without a name is called by its letter.
 */
export const toImportTable = (rows: IImportCell[][], hasHeader: boolean): IImportTable => {
	const header = hasHeader ? (rows[0] ?? []) : [];
	const body = (hasHeader ? rows.slice(1) : rows).filter((row) =>
		row.some((cell) => !isEmptyCell(cell))
	);
	// A loop, not Math.max(...): a spread of 150 000 rows is more arguments than a call takes
	const width = body.reduce((max, row) => Math.max(max, row.length), header.length);
	const columns = Array.from({ length: width }, (_, index) => index)
		.filter(
			(index) =>
				!isEmptyCell(header[index] ?? null) || body.some((row) => !isEmptyCell(row[index] ?? null))
		)
		.map((index) => ({
			index,
			label: cellToText(header[index] ?? null) || `Column ${columnLetter(index)}`
		}));

	return {
		columns,
		rows: body.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? null))
	};
};

const columnCells = (table: IImportTable, index: number) =>
	table.rows.map((row) => row[index]).filter((cell) => !isEmptyCell(cell));

/*
 * The order of the text dates in a column: the one that reads the most of them, day first when
 * both day and month fit (31.12 and 12/31 are both common; day first is the more common one).
 */
export const detectDateOrder = (cells: IImportCell[]): TDateOrder => {
	const texts = cells.filter((cell): cell is string => typeof cell === 'string');
	const counts = DATE_ORDERS.map(
		(order) => texts.filter((text) => parseDateText(text, order) !== null).length
	);

	return DATE_ORDERS[counts.indexOf(Math.max(...counts))];
};

// Whether a column holds dates typed as text, whose order can be chosen
export const hasTextDates = (table: IImportTable, index: number | null): boolean =>
	index !== null &&
	columnCells(table, index).some(
		(cell) => typeof cell === 'string' && DATE_ORDERS.some((order) => parseDateText(cell, order))
	);

export const guessDateOrder = (table: IImportTable, index: number | null): TDateOrder =>
	index === null ? 'dmy' : detectDateOrder(columnCells(table, index));

// A column is of a kind when most of its values are: a few odd ones stay in the summary
const MOSTLY = 0.6;

const share = (cells: IImportCell[], test: (cell: IImportCell) => boolean) =>
	cells.length ? cells.filter(test).length / cells.length : 0;

const toRating = (cell: IImportCell): number | null => {
	const number =
		typeof cell === 'number' ? cell : typeof cell === 'string' ? parseDecimalText(cell) : null;

	return number !== null && number >= RatingRange.min && number <= RatingRange.max
		? Math.round(number * 10) / 10
		: null;
};

const isTextCell = (cell: IImportCell) => typeof cell === 'string' && !isValueLike(cell);

/*
 * Which column each field takes its values from. Column names decide first; a file without names
 * is read by its values: ratings 0–10, dates, the first column of text as the name and the
 * longest text as the review. Every column goes to one field at most.
 */
export const guessMapping = (table: IImportTable, hasHeader: boolean): IImportMapping => {
	const mapping: IImportMapping = {
		name: null,
		rating: null,
		review: null,
		favorite: null,
		rated_on: null,
		tags: null
	};
	const used = new Set<number>();
	const take = (field: IImportField, index: number) => {
		mapping[field] = index;
		used.add(index);
	};

	if (hasHeader) {
		const matches = IMPORT_FIELDS.flatMap((field) =>
			table.columns.flatMap((column) => {
				const rank = FIELD_HEADERS[field].indexOf(normalizeHeader(column.label));

				return rank === -1 ? [] : [{ field, index: column.index, rank }];
			})
		).sort((a, b) => a.rank - b.rank);

		for (const { field, index } of matches) {
			if (mapping[field] === null && !used.has(index)) {
				take(field, index);
			}
		}
	} else {
		const byValues: { field: IImportField; test: (cell: IImportCell) => boolean }[] = [
			{ field: 'rating', test: (cell) => toRating(cell) !== null },
			{
				field: 'rated_on',
				test: (cell) =>
					cell instanceof Date ||
					(typeof cell === 'string' && DATE_ORDERS.some((order) => parseDateText(cell, order)))
			}
		];

		for (const { field, test } of byValues) {
			const column = table.columns.find(
				(column) =>
					!used.has(column.index) && share(columnCells(table, column.index), test) >= MOSTLY
			);

			if (column) {
				take(field, column.index);
			}
		}
	}

	const textColumns = table.columns
		.filter(
			(column) =>
				!used.has(column.index) && share(columnCells(table, column.index), isTextCell) >= MOSTLY
		)
		.map((column) => {
			const cells = columnCells(table, column.index);

			return {
				index: column.index,
				length:
					cells.reduce<number>((sum, cell) => sum + cellToText(cell).length, 0) /
					(cells.length || 1)
			};
		});

	if (mapping.name === null && textColumns.length) {
		take('name', textColumns[0].index);
	}

	if (!hasHeader && mapping.review === null) {
		const longest = textColumns
			.filter((column) => !used.has(column.index))
			.sort((a, b) => b.length - a.length)[0];

		// Longer than a title: a review, not a second name
		if (longest && longest.length > 40) {
			take('review', longest.index);
		}
	}

	return mapping;
};

const codePoints = (text: string) => Array.from(text);

const cut = (text: string, limit: number): { text: string; isCut: boolean } => {
	const points = codePoints(text);

	return points.length > limit
		? { text: points.slice(0, limit).join('').trim(), isCut: true }
		: { text, isCut: false };
};

const toDate = (cell: IImportCell, order: TDateOrder): string | null => {
	if (cell instanceof Date) {
		return Number.isNaN(cell.getTime()) ? null : formatDate(cell);
	}

	return typeof cell === 'string' ? parseDateText(cell, order) : null;
};

const toFavorite = (cell: IImportCell): boolean | null => {
	if (typeof cell === 'boolean') {
		return cell;
	}

	const text = cellToText(cell).toLowerCase();

	return FAVORITE_ON.has(text) ? true : FAVORITE_OFF.has(text) ? false : null;
};

/*
 * The tag names of a cell: split at `,` `;` `|` and line breaks, each name once in any case, cut to
 * the tag limit.
 */
const toTags = (cell: IImportCell): { tags: string[]; cutCount: number } => {
	const seen = new Set<string>();
	const tags: string[] = [];
	let cutCount = 0;

	for (const part of cellToText(cell).split(TAG_SEPARATOR)) {
		const { text, isCut } = cut(part.trim(), ColumnLimits.tags.name);
		const key = toLowerCaseKey(text);

		cutCount += isCut ? 1 : 0;

		if (text && !seen.has(key)) {
			seen.add(key);
			tags.push(text);
		}
	}

	return { tags, cutCount };
};

/*
 * The records a mapping gives, with what had to change on the way. Values that do not fit their
 * field import as its default (rating 0, not a favorite, today's date) and are counted, so the
 * server never refuses them: a refused change would undo every unsent edit.
 */
export const buildImportPlan = ({
	table,
	mapping,
	dateOrder,
	today
}: IImportOptions): IImportPlan => {
	const issues: Partial<Record<IImportIssue, number>> = {};
	const count = (issue: IImportIssue, by = 1) => {
		if (by) {
			issues[issue] = (issues[issue] ?? 0) + by;
		}
	};
	const mapped = IMPORT_FIELDS.flatMap((field) => {
		const index = mapping[field];

		return index === null ? [] : [index];
	});
	const tagNames = new Map<string, string>();
	const records: IImportRecord[] = [];
	let skippedRows = 0;

	for (const row of table.rows) {
		const cell = (field: IImportField): IImportCell => {
			const index = mapping[field];

			return index === null ? null : (row[index] ?? null);
		};

		if (mapped.every((index) => isEmptyCell(row[index] ?? null))) {
			skippedRows++;
			continue;
		}

		// A name is one line
		const name = cut(cellToText(cell('name')).replace(/\s*\n\s*/g, ' '), ColumnLimits.lyubo.name);
		const review = cut(cellToText(cell('review')), ColumnLimits.lyubo.review);
		const ratingCell = cell('rating');
		const rating = toRating(ratingCell);
		const dateCell = cell('rated_on');
		const date = toDate(dateCell, dateOrder);
		const favoriteCell = cell('favorite');
		const favorite = toFavorite(favoriteCell);
		const { tags, cutCount } = toTags(cell('tags'));

		count('name_cut', Number(name.isCut));
		count('review_cut', Number(review.isCut));
		count('rating_invalid', Number(!isEmptyCell(ratingCell) && rating === null));
		count('date_missing', Number(isEmptyCell(dateCell)));
		count('date_invalid', Number(!isEmptyCell(dateCell) && date === null));
		count('favorite_invalid', Number(!isEmptyCell(favoriteCell) && favorite === null));
		count('tag_cut', cutCount);

		const recordTags = tags.map((tag) => {
			const key = toLowerCaseKey(tag);

			if (!tagNames.has(key)) {
				tagNames.set(key, tag);
			}

			return tagNames.get(key) as string;
		});

		records.push({
			name: name.text,
			rating: rating ?? 0,
			review: review.text,
			favorite: favorite ?? false,
			rated_on: date ?? today,
			tags: recordTags
		});
	}

	// Without a date column every record takes today: nothing to tell
	if (mapping.rated_on === null) {
		delete issues.date_missing;
	}

	return { records, tags: [...tagNames.values()], skippedRows, issues };
};

// The first value of a column as the field will show it, for the mapping row
export const getSampleValue = ({
	table,
	field,
	index,
	dateOrder
}: {
	table: IImportTable;
	field: IImportField;
	index: number | null;
	dateOrder: TDateOrder;
}): string => {
	if (index === null) {
		return '';
	}

	const cell = columnCells(table, index)[0] ?? null;

	if (cell === null) {
		return '';
	}

	switch (field) {
		case 'rating':
			return toRating(cell)?.toFixed(1) ?? cellToText(cell);
		case 'rated_on':
			return toDate(cell, dateOrder) ?? cellToText(cell);
		case 'favorite': {
			const favorite = toFavorite(cell);

			return favorite === null ? cellToText(cell) : favorite ? 'Yes' : 'No';
		}
		case 'tags':
			return toTags(cell).tags.join(', ');
		default:
			return cellToText(cell).replace(/\s*\n\s*/g, ' ');
	}
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

// One line per issue of a plan, for the summary
export const describeIssues = (plan: IImportPlan): string[] => {
	const { issues } = plan;
	const lines: string[] = [];

	if (plan.skippedRows) {
		lines.push(
			`${plural(plan.skippedRows, 'row has', 'rows have')} nothing in these columns: skipped.`
		);
	}

	if (issues.rating_invalid) {
		lines.push(
			`${plural(issues.rating_invalid, 'rating is', 'ratings are')} not ${RatingRange.min} to ${RatingRange.max}: imported as 0.`
		);
	}

	if (issues.date_invalid) {
		lines.push(
			`${plural(issues.date_invalid, 'date does', 'dates do')} not read in this order: today instead.`
		);
	}

	if (issues.date_missing) {
		lines.push(
			`${plural(issues.date_missing, 'record has', 'records have')} no date: today instead.`
		);
	}

	if (issues.favorite_invalid) {
		lines.push(
			`${plural(issues.favorite_invalid, 'favorite value is', 'favorite values are')} not yes or no: not a favorite.`
		);
	}

	if (issues.name_cut) {
		lines.push(
			`${plural(issues.name_cut, 'name is', 'names are')} longer than ${ColumnLimits.lyubo.name} characters: cut.`
		);
	}

	if (issues.review_cut) {
		lines.push(
			`${plural(issues.review_cut, 'review is', 'reviews are')} longer than ${ColumnLimits.lyubo.review} characters: cut.`
		);
	}

	if (issues.tag_cut) {
		lines.push(
			`${plural(issues.tag_cut, 'tag is', 'tags are')} longer than ${ColumnLimits.tags.name} characters: cut.`
		);
	}

	return lines;
};
