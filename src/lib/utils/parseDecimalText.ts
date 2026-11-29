/*
 * A number as people type it: '7,4' and '7.4', spaces between thousands ('1 000,5'). `null` for
 * empty text and for anything else ('7/10', '$65', '1e3').
 */
export const parseDecimalText = (text: string): number | null => {
	const normalized = text.trim().replace(/\s/g, '').replace(',', '.');

	return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized) ? Number(normalized) : null;
};
