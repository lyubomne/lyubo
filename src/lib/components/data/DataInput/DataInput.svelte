<script lang="ts">
	import { ZodError } from 'zod';
	import type { IDataInputSnippetProps } from './types';
	import { Input, getTableFocus } from '$lib/components/ui';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { getDB, getUniqueViolationMessage, updateFieldById } from '$lib/db';
	import { focusNextField } from '$lib/browser';
	import { OptimisticValue } from '$lib/state';
	import { formatDecimal, stepNumber } from '$lib/utils';

	const {
		tableName,
		validationSchema,
		name,
		value,
		rowId,
		type = 'text',
		arrowSteps,
		decimals,
		...restProps
	}: Omit<HTMLInputAttributes, 'value'> & IDataInputSnippetProps = $props();

	const dbStore = getDB();
	const tableFocus = getTableFocus();

	const text = new OptimisticValue(() => String(value ?? ''));
	// `bind:value` on a number input sets a number
	const setText = (newValue: string | number) => (text.value = String(newValue));
	let error = $state('');
	let inputComponent = $state<HTMLInputElement | null>(null);

	const validate = (newValue: string) => {
		try {
			validationSchema?.shape[name].parse(type === 'number' ? Number(newValue) : newValue);
			error = '';
		} catch (err) {
			if (err instanceof ZodError) {
				error = err.issues[0]?.message || 'Invalid value';
			}
		}
	};

	const commit = async () => {
		if (error) {
			return;
		}

		// Only a draft gets the scale: setting the shown value would start a draft without an edit
		const scaled = decimals === undefined ? text.value : formatDecimal(text.value, decimals);

		if (scaled !== text.value) {
			text.value = scaled;
		}

		try {
			await text.save((newValue) =>
				updateFieldById({ db: dbStore.db, name, value: newValue, rowId, tableName })
			);
		} catch (err) {
			// The local schema rejects a duplicate value before it reaches the change log
			const message = getUniqueViolationMessage(err);

			if (!message) {
				throw err;
			}

			error = message;
		}
	};

	const step = (e: KeyboardEvent, steps: NonNullable<typeof arrowSteps>) => {
		const delta = (e.shiftKey ? steps.shiftStep : steps.step) * (e.key === 'ArrowUp' ? 1 : -1);
		const number = stepNumber({ value: Number(text.value), delta, min: steps.min, max: steps.max });
		const newValue = decimals === undefined ? String(number) : formatDecimal(number, decimals);

		e.preventDefault();
		text.value = newValue;
		validate(newValue);
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		if (arrowSteps && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
			step(e, arrowSteps);
		}

		if (e.key === 'Enter') {
			commit();
			e.preventDefault();

			if (inputComponent) {
				focusNextField(inputComponent);
			}
		}

		if (e.key === 'Escape') {
			inputComponent?.blur();
		}
	};
</script>

<!-- TODO: Add aria-labelledby -->
<div class="data-input">
	<Input
		bind:value={() => text.value, setText}
		bind:ref={inputComponent}
		{@attach (input) => {
			if (tableFocus?.take(rowId, name)) input.focus();
		}}
		aria-invalid={error ? 'true' : 'false'}
		oninput={(e) => validate(e.currentTarget.value)}
		onblur={commit}
		inputmode={type === 'number' ? 'decimal' : undefined}
		autocomplete="off"
		{handleKeyDown}
		{type}
		{...restProps}
	/>
	{#if error}
		<div class="error" role="alert">{error}</div>
	{/if}
</div>
