/*
 * The indexes of the panels wholly in the view of the rack. While the same panels are in view it
 * returns `previous` itself: a new array would re-run everything that reads it (the tabs scroll
 * back to the pressed key) on every update of the collections, also after the user scrolled them.
 */
export const getVisiblePanels = ({
	panels,
	scrollLeft,
	clientWidth,
	previous
}: {
	panels: { offsetLeft: number; offsetWidth: number }[];
	scrollLeft: number;
	clientWidth: number;
	previous: number[];
}): number[] => {
	// A pixel of slack for fractional scroll positions
	const visible = panels.flatMap((panel, index) =>
		panel.offsetLeft >= scrollLeft - 1 &&
		panel.offsetLeft + panel.offsetWidth <= scrollLeft + clientWidth + 1
			? [index]
			: []
	);

	return visible.length === previous.length && visible.every((index, i) => index === previous[i])
		? previous
		: visible;
};
