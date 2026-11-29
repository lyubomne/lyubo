/* The item a key moves to in a horizontal group with one Tab stop (a toolbar): ←/→ step and wrap
   around, Home/End go to the ends. Undefined for any other key, so the caller leaves it alone. */
export const getRovingIndex = ({
	key,
	index,
	count
}: {
	key: string;
	index: number;
	count: number;
}): number | undefined => {
	if (count === 0) {
		return undefined;
	}

	switch (key) {
		case 'ArrowRight':
			return (index + 1) % count;
		case 'ArrowLeft':
			return (index - 1 + count) % count;
		case 'Home':
			return 0;
		case 'End':
			return count - 1;
		default:
			return undefined;
	}
};
