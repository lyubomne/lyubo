/* The text Postgres gives a `numeric` of this scale ('8' → '8.0' for scale 1), so a value a field
   writes compares equal to the one the DB returns. Empty and non-numeric text stays as it is. */
export const formatDecimal = (value: unknown, decimals: number): string => {
	const text = String(value ?? '').trim();
	const number = Number(text);

	return text === '' || !Number.isFinite(number) ? text : number.toFixed(decimals);
};
