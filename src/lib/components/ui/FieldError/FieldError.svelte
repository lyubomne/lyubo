<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { IFieldErrorProps } from './types';

	const { id, message, align = 'start' }: IFieldErrorProps = $props();

	// The nearest ancestor that clips: the scroll container of a table, a popover
	const getClippingBox = (element: HTMLElement): DOMRect | undefined => {
		for (let node = element.parentElement; node; node = node.parentElement) {
			if (getComputedStyle(node).overflowY !== 'visible') {
				return node.getBoundingClientRect();
			}
		}
	};

	// Under the last row of a table the label would be cut off: it goes above the field instead
	const placeInView: Attachment<HTMLElement> = (label) => {
		const box = getClippingBox(label);
		const field = label.offsetParent?.getBoundingClientRect();
		const { bottom, height } = label.getBoundingClientRect();

		if (box && field && bottom > box.bottom && field.top - height > box.top) {
			label.dataset.side = 'above';
		}
	};
</script>

<!-- The parent of the field is the positioned box: the label floats under it, over the next row -->
<div {id} class={['field-error', align]} role="alert" {@attach placeInView}>{message}</div>

<style>
	.field-error {
		position: absolute;
		top: calc(100% + var(--space-4));
		/* Over the sticky table head (TableHead: 10), which a label above the first row reaches */
		z-index: 11;
		width: max-content;
		max-width: var(--size-200);
		padding: var(--space-2) var(--space-8);
		background: var(--color-surface);
		border: var(--border-2) solid var(--color-white);
		border-radius: var(--radius-8);
		box-shadow: var(--shadow-panel);
		font-size: var(--font-12);
		color: var(--color-dark);
		white-space: normal;
		/* The field under it stays reachable */
		pointer-events: none;

		/* Set by `placeInView`, not in the markup */
		&:global([data-side='above']) {
			top: auto;
			bottom: calc(100% + var(--space-4));
		}
	}

	.start {
		left: 0;
	}

	.end {
		right: 0;
	}
</style>
