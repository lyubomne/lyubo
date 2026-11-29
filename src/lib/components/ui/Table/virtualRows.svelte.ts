import { untrack } from 'svelte';
import type { IBaseTableData } from './types';
import { findRowAt, getScrollShift, getTypicalHeight } from './utils';

// Before the first rows are measured: a collapsed row on a desktop (docs/DESIGN.md, 40 → 50 px)
const FIRST_ROW_HEIGHT = 40;
// Rendered above and below the visible rows, in rows of the estimated height
const OVERSCAN_ROWS = 10;

/*
 * Renders only the rows in and near the view of the scroll container, so a table of thousands of
 * records mounts a few dozen. Each record (its row and its expanded rows) is measured once rendered,
 * at the width of the table; the others count with the typical height of the first ones. A record
 * above the view that turns out taller or shorter moves the scroll position with it, so the rows in
 * view stay in place.
 */
export class VirtualRows<TTableData extends IBaseTableData> {
	#data: () => TTableData[];
	// Not a SvelteMap: one change per batch of measured records, not one signal per record
	#heights: Record<string, { height: number; width: number }> = {};
	#heightsVersion = $state(0);
	// A height measured at another width (a resized window, a turned phone) no longer counts
	#width = $state(0);
	// Set once, from the first measured rows: a later change would move every row below them
	#estimate = $state<number>();
	#scroller: HTMLElement | null = null;
	#recordIds = new WeakMap<Element, string>();
	#recordObserver: ResizeObserver | undefined;
	#scrollTop = $state(0);
	#viewHeight = $state(0);

	#indexById: Record<string, number>;

	#offsets = $derived.by(() => {
		void this.#heightsVersion;
		const data = this.#data();
		const offsets = new Float64Array(data.length + 1);

		data.forEach((row, index) => {
			offsets[index + 1] = offsets[index] + this.#getHeight(row.id);
		});

		return offsets;
	});

	#overscan = $derived((this.#estimate ?? FIRST_ROW_HEIGHT) * OVERSCAN_ROWS);
	// The index of the first rendered record in the data
	start = $derived(findRowAt(this.#offsets, this.#scrollTop - this.#overscan));
	#end = $derived.by(() =>
		Math.min(
			this.#data().length,
			findRowAt(this.#offsets, this.#scrollTop + this.#viewHeight + this.#overscan) + 1
		)
	);

	rows = $derived.by(() => this.#data().slice(this.start, this.#end));
	// The heights of the rows that are not rendered, above and below the rendered ones
	spaceBefore = $derived(this.#offsets[this.start]);
	spaceAfter = $derived(this.#offsets[this.#offsets.length - 1] - this.#offsets[this.#end]);

	constructor(data: () => TTableData[]) {
		this.#data = data;
		this.#indexById = $derived(Object.fromEntries(data().map((row, index) => [row.id, index])));
	}

	// Attachment for the scroll container of the table
	scroller = (element: HTMLElement) => {
		this.#scroller = element;

		const viewObserver = new ResizeObserver(() => (this.#viewHeight = element.clientHeight));
		viewObserver.observe(element);

		const handleScroll = () => {
			this.#scrollTop = element.scrollTop;
			this.#blurLeavingRow();
		};
		element.addEventListener('scroll', handleScroll, { passive: true });

		return () => {
			element.removeEventListener('scroll', handleScroll);
			viewObserver.disconnect();
			this.#scroller = null;
		};
	};

	// Attachment for the element that holds one record, its row and its expanded rows
	record = (rowId: string) => (element: HTMLElement) => {
		this.#recordIds.set(element, rowId);
		this.#recordObserver ??= new ResizeObserver((entries) => this.#measure(entries));
		this.#recordObserver.observe(element);

		return () => this.#recordObserver?.unobserve(element);
	};

	/*
	 * Scrolls a record that is not rendered to the top of the view, so a field of it can take focus.
	 * Runs again when the record arrives in the data, not when the view moves: a request no field
	 * takes must not pull the table back on every scroll
	 */
	reveal(rowId: string) {
		const index = this.#indexById[rowId];

		untrack(() => {
			if (index !== undefined && this.#scroller && (index < this.start || index >= this.#end)) {
				this.#scroller.scrollTop = this.#offsets[index];
			}
		});
	}

	#getHeight(rowId: string): number {
		const measured = this.#heights[rowId];

		return measured?.width === this.#width ? measured.height : (this.#estimate ?? FIRST_ROW_HEIGHT);
	}

	#measure(entries: ResizeObserverEntry[]) {
		// A record that is leaving reports 0
		const sizes = entries.flatMap((entry) => {
			const rowId = this.#recordIds.get(entry.target);
			const { blockSize: height, inlineSize: width } = entry.borderBoxSize[0];
			const index = rowId === undefined ? undefined : this.#indexById[rowId];

			return rowId !== undefined && index !== undefined && height > 0
				? [{ rowId, index, height, width }]
				: [];
		});

		if (sizes.length === 0) {
			return;
		}

		const resizes = sizes.map(({ rowId, index, height }) => ({
			top: this.#offsets[index],
			previousHeight: this.#getHeight(rowId),
			height
		}));
		const shift = getScrollShift(resizes, this.#scroller?.scrollTop ?? 0);

		this.#estimate ??= getTypicalHeight(sizes.map(({ height }) => height));
		this.#width = sizes[0].width;

		for (const { rowId, height, width } of sizes) {
			this.#heights[rowId] = { height, width };
		}

		this.#heightsVersion++;

		if (shift !== 0 && this.#scroller) {
			this.#scroller.scrollTop += shift;
		}
	}

	/*
	 * A field in a record that scrolls out of the rendered rows would be removed with its draft and
	 * without a blur: blur it first, which saves it
	 */
	#blurLeavingRow() {
		const focused = document.activeElement;
		const rowId =
			focused instanceof HTMLElement && this.#scroller?.contains(focused)
				? focused.closest<HTMLElement>('[data-row-id]')?.dataset.rowId
				: undefined;
		const index = rowId === undefined ? undefined : this.#indexById[rowId];

		if (index !== undefined && (index < this.start || index >= this.#end)) {
			(focused as HTMLElement).blur();
		}
	}
}
