import { isBelowBreakpoint, isLessThanCurrentBreakpoint } from '$lib/utils';
import type { NonNullableRequired } from '$lib/types';
import type {
	IBaseTableData,
	ITableActionColumn,
	ITableColumns,
	ITableExpandableRowColumns,
	ITableExpandableColumnConfig,
	ITableSort
} from './types';

export const isActionColumn = <TTableData extends IBaseTableData>(
	column: ITableColumns<TTableData>
): column is
	ITableActionColumn<TTableData, 'expand'> | ITableActionColumn<TTableData, 'remove'> => {
	return ['expand', 'remove'].includes(column.name);
};

export const isExpandableColumn = <TTableData extends IBaseTableData>(
	column: ITableColumns<TTableData>
): column is NonNullableRequired<ITableColumns<TTableData>, 'expandableRows'> => {
	return 'expandableRows' in column && column.expandableRows !== undefined;
};

export const prepareColumns = <TTableData extends IBaseTableData>(
	columns: ITableColumns<TTableData>[],
	currentWidth: number
) => {
	const mainColumns: ITableColumns<TTableData>[] = [];
	const expandableRowsColumns: ITableExpandableRowColumns<TTableData>[] = [];

	if (!currentWidth) {
		return { mainColumns, expandableRowsColumns };
	}

	for (const col of columns) {
		if (!isExpandableColumn(col)) {
			mainColumns.push(col);
			continue;
		}

		let chosen: { config: ITableExpandableColumnConfig; rowIndex: number } | null = null;

		for (let rowIndex = 0; rowIndex < col.expandableRows.length; rowIndex++) {
			const expandableRow = col.expandableRows[rowIndex];

			if (!expandableRow) {
				continue;
			}

			for (const config of expandableRow) {
				if (
					isBelowBreakpoint(currentWidth, config.breakpoint) &&
					isLessThanCurrentBreakpoint({
						newBreakpoint: config.breakpoint,
						currentBreakpoint: chosen?.config.breakpoint
					})
				) {
					chosen = { config, rowIndex };
				}
			}
		}

		if (chosen) {
			if (!expandableRowsColumns[chosen.rowIndex]) {
				expandableRowsColumns[chosen.rowIndex] = [];
			}

			expandableRowsColumns[chosen.rowIndex].push({
				...col,
				currentExpandableColumn: chosen.config
			});
		} else {
			mainColumns.push(col);
		}
	}

	return { mainColumns, expandableRowsColumns };
};

// A column cycles from ascending to descending and back to the default order
export const getNextSort = (
	sort: ITableSort | null | undefined,
	column: string
): ITableSort | null => {
	if (sort?.column !== column) {
		return { column, direction: 'asc' };
	}

	return sort.direction === 'asc' ? { column, direction: 'desc' } : null;
};

/*
 * The row at `y` px from the top of the rows. `offsets` holds the top of every row and, last, the
 * bottom of the rows (n + 1 values). Above the rows it is the first row, below them the last.
 */
export const findRowAt = (offsets: ArrayLike<number>, y: number): number => {
	let low = 0;
	let high = offsets.length - 2;

	while (low < high) {
		const middle = (low + high) >> 1;

		if (offsets[middle + 1] > y) {
			high = middle;
		} else {
			low = middle + 1;
		}
	}

	return Math.max(low, 0);
};

// The height most of `heights` have, so an estimate matches the common rows exactly
export const getTypicalHeight = (heights: number[]): number | undefined => {
	const counts = new Map<number, number>();
	let typical: number | undefined;

	for (const height of heights) {
		const count = (counts.get(height) ?? 0) + 1;
		counts.set(height, count);

		if (typical === undefined || count > (counts.get(typical) ?? 0)) {
			typical = height;
		}
	}

	return typical;
};

/*
 * How far to scroll when records change height, so the rows in view stay in place: by the change of
 * every record that lies wholly above the view. `top` and `scrollTop` count from the top of the rows.
 */
export const getScrollShift = (
	resizes: { top: number; previousHeight: number; height: number }[],
	scrollTop: number
): number =>
	resizes.reduce(
		(shift, { top, previousHeight, height }) =>
			top + previousHeight <= scrollTop ? shift + height - previousHeight : shift,
		0
	);
