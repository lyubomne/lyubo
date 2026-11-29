<script lang="ts">
	import { FieldError } from '$lib/components/ui';
	import type { IInputProps } from './types';

	let {
		value = $bindable(),
		ref = $bindable(null),
		type,
		handleKeyDown: handleKeyDownOriginal,
		error,
		errorAlign,
		...restProps
	}: IInputProps = $props();

	const errorId = $props.id();

	// TODO: The input could be improved towards inserting numbers, UX and a11y
	function restrictNumberInput(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) {
			return;
		}

		if (e.key.length > 1) {
			return;
		}

		if (/[eE+-]/.test(e.key)) {
			e.preventDefault();
			return;
		}

		if (/[0-9]/.test(e.key)) {
			return;
		}

		if (e.key === '.') {
			const strValue = value !== null ? `${value}` : '';

			if (strValue.length === 0 || strValue.includes('.')) {
				e.preventDefault();
			}

			return;
		}

		e.preventDefault();
	}

	const handleKeyDown = (e: KeyboardEvent) => {
		if (type === 'number') {
			restrictNumberInput(e);
		}

		handleKeyDownOriginal?.(e);
	};
</script>

<input
	bind:value
	bind:this={ref}
	{type}
	onkeydown={handleKeyDown}
	aria-invalid={error ? 'true' : undefined}
	aria-describedby={error ? errorId : undefined}
	{...restProps}
/>
{#if error}
	<FieldError id={errorId} message={error} align={errorAlign} />
{/if}

<style>
	input[type='number']::-webkit-inner-spin-button,
	input[type='number']::-webkit-outer-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}

	input[type='number'] {
		font-variant-numeric: tabular-nums;
	}

	input {
		width: 100%;
		box-sizing: border-box;
		border-radius: var(--radius-4);
		padding-inline: var(--space-8);

		/* The rim its row asks for (TableBody), or the dark one of an invalid field (app.css) */
		box-shadow: var(--field-rim, none);

		&:not(:focus-visible) {
			outline: var(--field-edge, none);
		}
	}
</style>
