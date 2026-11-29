<script lang="ts">
	import { FieldError } from '$lib/components/ui';
	import type { ITextAreaProps } from './types';

	let {
		value = $bindable(),
		ref = $bindable(null),
		error,
		errorAlign,
		...restProps
	}: ITextAreaProps = $props();

	const errorId = $props.id();

	// Firefox and older Safari lack `field-sizing`: grow to the content height by hand
	const hasFieldSizing = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

	const fitHeight = (textArea: HTMLTextAreaElement) => {
		textArea.style.height = 'auto';
		textArea.style.height = `${textArea.scrollHeight}px`;
	};

	$effect(() => {
		// Reading `value` refits after typing and after the live query brings a new value
		if (!hasFieldSizing && ref && value !== undefined) {
			fitHeight(ref);
		}
	});
</script>

<textarea
	bind:value
	bind:this={ref}
	rows="1"
	aria-invalid={error ? 'true' : undefined}
	aria-describedby={error ? errorId : undefined}
	{...restProps}
></textarea>
{#if error}
	<FieldError id={errorId} message={error} align={errorAlign} />
{/if}

<style>
	textarea {
		display: block;
		width: 100%;
		box-sizing: border-box;
		min-height: var(--size-24);
		field-sizing: content;
		resize: none;
		overflow: hidden;
		border-radius: var(--radius-4);
		padding-inline: var(--space-8);
		white-space: pre-wrap;
		overflow-wrap: anywhere;

		/* The rim its row asks for (TableBody), or the dark one of an invalid field (app.css) */
		box-shadow: var(--field-rim, none);

		&:not(:focus-visible) {
			outline: var(--field-edge, none);
		}
	}
</style>
