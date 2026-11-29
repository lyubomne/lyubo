/*
 * The lower case Postgres compares names in (`lower()` under C.UTF-8, as on Neon and in PGlite):
 * each letter on its own, by the simple Unicode mapping. JavaScript's `toLowerCase` maps İ to two
 * letters and a final Σ to ς, so 'İzmir' and 'izmir' would be two names for it and one for the
 * server, which refuses the second.
 */
export const toLowerCaseKey = (text: string): string =>
	Array.from(text, (char) => (char === 'İ' ? 'i' : char.toLowerCase())).join('');
