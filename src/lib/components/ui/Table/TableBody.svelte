<script lang="ts">
	import { getNestedValues, styleObjectToString } from '$lib/utils';
	import { isActionColumn } from './utils';
	import { getTableContext } from './context.svelte';
	import type { ITableExpandableRowColumn, IBaseTableData, ITableColumns } from './types';

	const tableContext = getTableContext();
</script>

{#snippet TableCell<TTableData extends IBaseTableData>(
	column: ITableColumns<TTableData> | ITableExpandableRowColumn<TTableData>,
	dataItem: TTableData
)}
	{#if column.renderer}
		{#if isActionColumn(column)}
			{@render column.renderer({
				rendererProps: column.rendererProps ?? {},
				rowId: dataItem.id
			})}
		{:else}
			{@render column.renderer({
				value: getNestedValues(dataItem, column.name),
				name: column.name,
				rendererProps: column.rendererProps ?? {},
				rowId: dataItem.id
			})}
		{/if}
	{:else}
		{getNestedValues(dataItem, column.name)}
	{/if}
{/snippet}

{#snippet Space(height: number)}
	<tbody class="table-space" aria-hidden="true">
		<tr>
			<td colspan={tableContext.columns.length || 1} style:height="{height}px"></td>
		</tr>
	</tbody>
{/snippet}

<!-- Only the records in and near the view (VirtualRows): the space stands in for the others -->
{@render Space(tableContext.virtualRows.spaceBefore)}
{#each tableContext.virtualRows.rows as dataItem, position (dataItem.id)}
	{@const isExpanded = tableContext.expandedRows[dataItem.id]}
	{@const ariaRowIndex = tableContext.getAriaRowIndex(tableContext.virtualRows.start + position)}
	<tbody
		class={['table-record', isExpanded && 'open']}
		data-row-id={dataItem.id}
		{@attach tableContext.virtualRows.record(dataItem.id)}
	>
		<tr class={[isExpanded && 'expanded']} aria-rowindex={ariaRowIndex}>
			{#each tableContext.columns as column (column.name)}
				<td style={styleObjectToString(column.style)}>
					{@render TableCell(column, dataItem)}
				</td>
			{/each}
		</tr>
		{#if isExpanded}
			{#each tableContext.expandableRowsColumns as expandableRow, rowIndex (rowIndex)}
				<tr class="expandable-row" aria-rowindex={ariaRowIndex + 1 + rowIndex}>
					{#each expandableRow as expandableColumn, index (expandableColumn?.name ?? index)}
						{#if expandableColumn}
							<td
								colspan={expandableColumn.currentExpandableColumn.colSpan || 1}
								style={styleObjectToString(expandableColumn.style)}
							>
								{@render TableCell(expandableColumn, dataItem)}
							</td>
						{/if}
					{/each}
				</tr>
			{/each}
		{/if}
	</tbody>
{/each}
{@render Space(tableContext.virtualRows.spaceAfter)}

<style>
	td {
		text-align: left;
		/* A cell taller than one line (a review preview) keeps the first line in line with the rest */
		vertical-align: top;
		padding: var(--space-8);
	}

	tr {
		background-color: var(--color-surface);
	}

	td:first-child {
		padding-left: var(--space-16);
	}

	td:last-child {
		padding-right: var(--space-16);
	}

	td:only-child {
		padding-inline: var(--space-16);
	}

	/* A key cell (expand, remove) keeps its key close to the edge: not in the column's inline style,
	   which the touch rule below could not override */
	td:has(> :global(.icon-button)) {
		padding-right: var(--space-4);
	}

	/* Under the header or under another open record, the line above is already there */
	.table-record.open:not(.table-space + *, .open + *) > tr.expanded {
		box-shadow: inset 0 1px 0 0 var(--color-shadow-1);
	}

	.table-space td {
		padding: 0;
	}

	tr.expandable-row:not(:has(+ .expandable-row)) {
		box-shadow: inset 0 -1px 0 0 var(--color-shadow-1);
	}

	/* The fields of an open or focused row show their rim (Input, TextArea, DatePicker) */
	tr:is(.expanded, .expandable-row, :focus-within) {
		--field-rim: inset 1px 1px 0 0 var(--color-shadow-1);
		--field-edge: var(--border-2) solid var(--color-white);
	}

	/* Room for the 44 px touch areas of the keys (IconButton): a row as tall as one, 20 px between
	   two keys in a row, 10 px from a key to the table's edge, where the scroll container clips */
	@media (pointer: coarse) {
		td {
			padding-block: calc((var(--size-44) - var(--size-24)) / 2);
		}

		td:has(> :global(.icon-button)) {
			padding-inline: calc((var(--size-44) - var(--size-24)) / 2);
		}
	}

	@media (hover: hover) {
		tr:hover {
			--field-rim: inset 1px 1px 0 0 var(--color-shadow-1);
			--field-edge: var(--border-2) solid var(--color-white);
		}
	}
</style>
