import type { ZodType } from 'zod';

const toFieldValue = (text: string, isNumber: boolean): string | number => {
	if (!isNumber) {
		return text;
	}

	// `Number('')` is 0: an empty number field would pass as zero
	return text.trim() === '' ? NaN : Number(text);
};

/*
 * The message of the first rule the text of a field breaks, or '' when it is valid. The text of a
 * number field is checked as a number, and an empty one as no number.
 */
export const getValidationMessage = ({
	schema,
	text,
	isNumber = false
}: {
	schema: ZodType | undefined;
	text: string;
	isNumber?: boolean;
}): string => {
	const result = schema?.safeParse(toFieldValue(text, isNumber));

	if (!result || result.success) {
		return '';
	}

	return result.error.issues[0]?.message || 'Invalid value';
};
