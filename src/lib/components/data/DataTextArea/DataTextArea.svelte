<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import type { IDataTextAreaSnippetProps } from './types';
	import { TextArea, getTableFocus } from '$lib/components/ui';
	import { getDB, reportWriteError, updateFieldById } from '$lib/db';
	import { focusNextField, isTextField } from '$lib/browser';
	import { OptimisticValue } from '$lib/state';
	import { getValidationMessage } from '$lib/utils';

	const {
		tableName,
		label,
		validationSchema,
		name,
		value,
		rowId,
		...restProps
	}: Omit<HTMLTextareaAttributes, 'value'> & IDataTextAreaSnippetProps = $props();

	const dbStore = getDB();
	const tableFocus = getTableFocus();

	const text = new OptimisticValue(() => value ?? '');
	let error = $state('');
	let textArea = $state<HTMLTextAreaElement | null>(null);

	const validate = (newValue: string) => {
		error = getValidationMessage({ schema: validationSchema?.shape[name], text: newValue });
	};

	const commit = async () => {
		if (error) {
			return;
		}

		try {
			await text.save((newValue) =>
				updateFieldById({ db: dbStore.db, name, value: newValue, rowId, tableName })
			);
		} catch (err) {
			error = reportWriteError(err);
		}
	};

	// Enter is a line break; there is no Ctrl/Cmd+Enter on a phone keyboard, so blur commits too
	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			void commit();

			// Text fields only: the next key in the row may be remove, which deletes at once
			if (textArea) {
				focusNextField(textArea, isTextField);
			}
		}

		if (e.key === 'Escape') {
			textArea?.blur();
		}
	};
</script>

<div class="data-text-area">
	<TextArea
		bind:value={text.value}
		bind:ref={textArea}
		{@attach (field) => {
			if (tableFocus?.take(rowId, name)) field.focus();
		}}
		{error}
		oninput={(e) => validate(e.currentTarget.value)}
		onblur={commit}
		onkeydown={handleKeyDown}
		autocomplete="off"
		aria-label={label}
		{...restProps}
	/>
</div>

<style>
	.data-text-area {
		position: relative;
	}
</style>
