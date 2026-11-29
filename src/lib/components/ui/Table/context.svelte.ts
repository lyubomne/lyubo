import type {
	IBaseTableData,
	ITableExpandableRowColumns,
	ITableProps,
	ITablePropsWithExpandable
} from './types';
import { getContext, setContext } from 'svelte';
import type { TableFocus } from './focus.svelte';
import { VirtualRows } from './virtualRows.svelte';

class TableStore<TTableData extends IBaseTableData> {
	columns: ITableProps<TTableData>['columns'];
	data: ITableProps<TTableData>['data'];
	expandableRowsColumns: ITableExpandableRowColumns<TTableData>[];
	expandedRows: Record<string, boolean>;
	focus: TableFocus;
	sort: ITableProps<TTableData>['sort'];
	onSortChange: ITableProps<TTableData>['onSortChange'];
	virtualRows: VirtualRows<TTableData>;
	// Every row for screen readers, also those VirtualRows does not render: the header, the records
	// and the expanded rows of the open ones
	ariaRowCount: number;
	#rowsById: Map<string, TTableData>;
	// The positions of the open records in the data, in order
	#openIndexes: number[];

	constructor(propsFn: () => ITablePropsWithExpandable<TTableData>) {
		this.columns = $derived(propsFn().columns);
		this.data = $derived(propsFn().data);
		this.#rowsById = $derived(new Map(this.data.map((row) => [row.id, row])));
		this.expandableRowsColumns = $derived(propsFn().expandableRowsColumns);
		this.expandedRows = $state({});
		this.focus = $derived(propsFn().focus);
		this.sort = $derived(propsFn().sort);
		this.onSortChange = $derived(propsFn().onSortChange);
		this.virtualRows = new VirtualRows(() => this.data);
		this.#openIndexes = $derived(
			Object.keys(this.expandedRows)
				.filter((rowId) => this.expandedRows[rowId])
				.map((rowId) => this.data.findIndex((row) => row.id === rowId))
				.filter((index) => index >= 0)
				.sort((a, b) => a - b)
		);
		this.ariaRowCount = $derived(
			1 + this.data.length + this.#openIndexes.length * this.expandableRowsColumns.length
		);
	}

	// The `aria-rowindex` of the row of the record at `index` in the data; its expanded rows follow
	getAriaRowIndex(index: number): number {
		const openBefore = this.#openIndexes.filter((openIndex) => openIndex < index).length;

		return 2 + index + openBefore * this.expandableRowsColumns.length;
	}

	expandRow(rowId: string) {
		this.expandedRows = { ...this.expandedRows, [rowId]: !this.expandedRows[rowId] };
	}

	// For a renderer that shows another column of its row
	getRow(rowId: string): TTableData | undefined {
		return this.#rowsById.get(rowId);
	}
}

const TABLE_KEY = Symbol('table');

export const setTableContext = <TTableData extends IBaseTableData>(
	accessor: () => ITablePropsWithExpandable<TTableData>
) => setContext(TABLE_KEY, new TableStore(accessor));
export const getTableContext = <TTableData extends IBaseTableData = IBaseTableData>() =>
	getContext<TableStore<TTableData>>(TABLE_KEY);
// For a field that is also used outside a table
export const getTableFocus = (): TableFocus | undefined =>
	getContext<TableStore<IBaseTableData> | undefined>(TABLE_KEY)?.focus;
