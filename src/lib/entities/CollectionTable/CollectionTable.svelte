<script lang="ts">
	import type { ICollectionTable, ICollectionTableProps } from './types';
	import { Button, type ITableColumns, TableExpandButtonSnippet } from '$lib/components/ui';
	import { validationSchema } from './validationSchema';
	import { ColumnLimits, RatingRange } from '$lib/constants';
	import { createTagsSelectorRenderer } from '$lib/entities/TagsSelector';
	import {
		DataTable,
		createDataInputRenderer,
		createDataRemoveButtonRenderer,
		createDataTextAreaRenderer
	} from '$lib/components/data';
	import {
		CollectionTableDatePickerSnippet,
		CollectionTableFavoriteButtonSnippet,
		createCollectionTableNameRenderer
	} from './components';
	import { RECORD_ORDER_BY, buildRecordConditions } from './utils';

	const { collectionId, filter, sort, onSortChange, focus }: ICollectionTableProps = $props();

	const where = $derived(buildRecordConditions(filter));

	// TODO: tableName should be defined as prop in table component and be set to context
	const columns: ITableColumns<ICollectionTable>[] = $derived([
		{
			name: 'review',
			title: null,
			...createDataTextAreaRenderer({
				label: 'Review',
				validationSchema,
				placeholder: 'Enter review',
				maxlength: ColumnLimits.lyubo.review,
				tableName: 'lyubo'
			}),
			style: {
				paddingLeft: 'var(--space-8)'
			},
			expandableRows: [
				[
					{
						breakpoint: 'fullWidth',
						colSpan: 5
					}
				]
			]
		},
		{
			name: 'name',
			sortable: true,
			title: 'Name',
			...createCollectionTableNameRenderer({
				label: 'Name',
				validationSchema,
				placeholder: 'Enter name',
				maxlength: ColumnLimits.lyubo.name,
				tableName: 'lyubo'
			}),
			style: {
				paddingLeft: 'var(--space-8)'
			}
			// No width: Name takes the remaining space
		},
		{
			name: 'rating',
			sortable: true,
			title: 'Rating',
			...createDataInputRenderer({
				label: 'Rating',
				validationSchema,
				type: 'number',
				arrowSteps: { step: 1, shiftStep: 0.1, ...RatingRange },
				// `numeric(3, 1)`
				decimals: 1,
				tableName: 'lyubo'
			}),
			width: 72
		},
		{
			name: 'favorite',
			sortable: true,
			title: 'Fav',
			renderer: CollectionTableFavoriteButtonSnippet,
			width: 48,
			style: {
				textAlign: 'center'
			}
		},
		{
			name: 'tags',
			sortable: true,
			title: 'Tags',
			...createTagsSelectorRenderer({}),
			width: 120,
			expandableRows: [
				null,
				[
					{
						breakpoint: 'fullWidth',
						colSpan: 4
					},
					{
						breakpoint: 'sm',
						colSpan: 1
					}
				]
			]
		},
		{
			name: 'rated_on',
			sortable: true,
			title: 'Rated on',
			renderer: CollectionTableDatePickerSnippet,
			width: 120,
			// The date field has its own padding (DatePicker): the digits stay under the label
			style: {
				paddingLeft: 'var(--space-4)'
			},
			expandableRows: [
				null,
				[
					{
						breakpoint: 'sm',
						colSpan: 2
					}
				]
			]
		},
		{
			name: 'expand',
			renderer: TableExpandButtonSnippet,
			width: 36
		},
		{
			name: 'remove',
			...createDataRemoveButtonRenderer({ tableName: 'lyubo' }),
			expandableRows: [
				null,
				[
					{
						breakpoint: 'fullWidth'
					}
				]
			]
		}
	]);
</script>

{#snippet empty()}
	{#if filter.isActive}
		<div class="collection-table-no-match">
			No records match the search or filters.
			<Button onclick={filter.clear}>Clear</Button>
		</div>
	{:else}
		No records yet. Add the first one with the + key.
	{/if}
{/snippet}

<DataTable
	{columns}
	name="lyubo_with_tags"
	label="Records"
	filter={{ collection_id: collectionId }}
	{where}
	{sort}
	{onSortChange}
	orderBy={RECORD_ORDER_BY}
	{empty}
	{focus}
/>

<style>
	.collection-table-no-match {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-8);
	}
</style>
