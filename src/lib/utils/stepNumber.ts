const countDecimals = (value: number): number => String(value).split('.')[1]?.length ?? 0;

/* Adds `delta` to `value` without float noise (7.3 + 0.1 is 7.4, not 7.399…) and keeps the result
   within `min`..`max`. A value that is not a number starts from `min`. */
export const stepNumber = ({
	value,
	delta,
	min,
	max
}: {
	value: number;
	delta: number;
	min: number;
	max: number;
}): number => {
	const start = Number.isFinite(value) ? value : min;
	const sum = Number((start + delta).toFixed(Math.max(countDecimals(start), countDecimals(delta))));

	return Math.min(max, Math.max(min, sum));
};
