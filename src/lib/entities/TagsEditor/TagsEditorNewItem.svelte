<script lang="ts">
	import { ColumnLimits } from '$lib/constants';
	import { Input } from '$lib/components/ui';
	import { getDB, reportWriteError } from '$lib/db';
	import type { EventHandler } from 'svelte/elements';
	import { v4 as uuidv4 } from 'uuid';

	const { collectionId }: { collectionId: string } = $props();

	const dbStore = getDB();

	let error = $state('');

	const handleNewTagSubmit: EventHandler<SubmitEvent, HTMLFormElement> = async (event) => {
		event.preventDefault();

		if (event.currentTarget && dbStore.db) {
			const formData = new FormData(event.currentTarget);

			try {
				await dbStore.db
					.sql` INSERT INTO tags (id, collection_id, name) VALUES (${uuidv4()}, ${collectionId}, ${formData.get('new-tag')})`;
				error = '';
			} catch (err) {
				error = reportWriteError(err);
			}
		}
	};
</script>

<form class="tags-editor-new-item" onsubmit={handleNewTagSubmit}>
	<Input
		name="new-tag"
		aria-label="New tag"
		placeholder="Add a new tag"
		maxlength={ColumnLimits.tags.name}
		{error}
		oninput={() => (error = '')}
	/>
</form>

<style>
	.tags-editor-new-item {
		position: relative;
	}
</style>
