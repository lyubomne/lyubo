<script lang="ts">
	import { DataInput, DataRemoveButton } from '$lib/components/data';
	import type { ITag } from '$lib/entities/CollectionTags';
	import { validationSchema } from './validationSchema';

	const { tag }: { tag: ITag } = $props();
</script>

<div class="tags-editor-item">
	<DataInput
		value={tag.name}
		name="name"
		label="Tag"
		rowId={tag.id}
		tableName="tags"
		{validationSchema}
	/>
	<DataRemoveButton
		rowId={tag.id}
		tableName="tags"
		aria-label={`Remove ${tag.name}`}
		title="Remove"
	/>
</div>

<style>
	.tags-editor-item {
		display: flex;
		align-items: center;
		gap: var(--space-8);
	}
</style>
