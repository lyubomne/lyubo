import type { TDateOrder } from '$lib/types';

const pad = (value: number) => String(value).padStart(2, '0');

// Two-digit years: 00–69 are 20xx, 70–99 are 19xx, as in spreadsheets
const toFullYear = (text: string) => {
	const year = Number(text);

	return text.length === 2 ? (year < 70 ? 2000 + year : 1900 + year) : year;
};

/*
 * A date typed as text into 'YYYY-MM-DD', with day, month and year in the given order and any of
 * `.`, `/`, `-` or a space between them. A time after the date is ignored ('2026-11-09 21:07:44').
 * `null` for text that is not a real date in this order (31.02, month 13).
 */
export const parseDateText = (text: string, order: TDateOrder): string | null => {
	const match = /^(\d{1,4})[./\- ](\d{1,2})[./\- ](\d{1,4})(?:[T ,].*)?$/.exec(text.trim());

	if (!match) {
		return null;
	}

	const [, first, second, third] = match;
	const [yearText, monthText, dayText] =
		order === 'ymd'
			? [first, second, third]
			: order === 'dmy'
				? [third, second, first]
				: [third, first, second];

	if (![2, 4].includes(yearText.length) || dayText.length > 2) {
		return null;
	}

	const year = toFullYear(yearText);
	const month = Number(monthText);
	const day = Number(dayText);
	const date = new Date(Date.UTC(year, month - 1, day));

	if (
		year < 1000 ||
		date.getUTCFullYear() !== year ||
		date.getUTCMonth() !== month - 1 ||
		date.getUTCDate() !== day
	) {
		return null;
	}

	return `${year}-${pad(month)}-${pad(day)}`;
};
