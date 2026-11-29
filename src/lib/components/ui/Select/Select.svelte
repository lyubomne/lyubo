<script lang="ts">
	import { Select } from 'bits-ui';
	import { MediaQuery } from 'svelte/reactivity';
	import { Button, DotSmallIcon, DownIcon } from '$lib/components/ui';
	import type { ISelectProps } from './types';

	let { items, value = $bindable(), label, id, disabled, onValueChange }: ISelectProps = $props();

	// Below `sm` a floating list cannot be pinned to the bottom: use the static part as a sheet
	const isNarrow = new MediaQuery('width < 40rem');

	const selectedLabel = $derived(items.find((item) => item.value === value)?.label ?? '');
</script>

{#snippet Items()}
	<Select.Viewport>
		{#each items as item (item.value)}
			<Select.Item value={item.value} label={item.label}>
				{#snippet children({ selected })}
					<span class="select-item-label">{item.label}</span>
					{#if selected}
						<DotSmallIcon />
					{/if}
				{/snippet}
			</Select.Item>
		{/each}
	</Select.Viewport>
{/snippet}

<Select.Root type="single" {items} bind:value {disabled} {onValueChange}>
	<Select.Trigger {id} aria-label={label}>
		{#snippet child({ props })}
			<Button class="select-trigger" icon={DownIcon} {...props}>
				<span class="select-trigger-label">{selectedLabel}</span>
			</Button>
		{/snippet}
	</Select.Trigger>
	<Select.Portal>
		<div class="select-content">
			{#if isNarrow.current}
				<Select.ContentStatic class="select-sheet">
					{@render Items()}
				</Select.ContentStatic>
			{:else}
				<Select.Content sideOffset={4} class="select-list">
					{@render Items()}
				</Select.Content>
			{/if}
		</div>
	</Select.Portal>
</Select.Root>

<style>
	.select-trigger-label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: start;
	}

	/* The trigger takes the width its parent gives it */
	:global(.select-trigger) {
		justify-content: space-between;
		width: 100%;
		max-width: 100%;
	}

	.select-content {
		display: contents;

		:global {
			/* Above a dialog */
			[data-bits-floating-content-wrapper] {
				z-index: 50 !important;
			}

			[data-select-content] {
				background-color: var(--color-surface);
				border: var(--border-2) solid var(--color-white);
				border-radius: var(--radius-8);
				box-shadow: var(--shadow-panel);
			}

			.select-list {
				max-height: min(var(--size-448), var(--bits-select-content-available-height));
				min-width: var(--bits-select-anchor-width);
				overflow-y: auto;
			}

			[data-select-item] {
				display: flex;
				justify-content: space-between;
				align-items: center;
				gap: var(--space-8);
				margin: var(--space-4);
				padding: var(--space-2) var(--space-4);
				border-radius: var(--radius-4);
				font-size: var(--font-14);
				cursor: default;

				svg {
					flex: none;
					width: var(--size-16);
					height: var(--size-16);
					fill: var(--color-unaccent-1);
				}
			}

			.select-item-label {
				min-width: 0;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}

			[data-highlighted] {
				outline: var(--border-1) solid var(--color-accent-1);
			}

			.select-sheet {
				position: fixed;
				inset: auto 0 0;
				z-index: 50;
				max-height: 80dvh;
				overflow-y: auto;
				padding: var(--space-4) calc(var(--space-4) + var(--space-safe-right))
					calc(var(--space-4) + var(--space-safe-bottom))
					calc(var(--space-4) + var(--space-safe-left));
				border-radius: var(--radius-16) var(--radius-16) 0 0;

				[data-select-item] {
					padding: var(--space-4) var(--space-8);
					border-radius: var(--radius-8);
					font-size: var(--font-16);
				}
			}

			@media (pointer: coarse) {
				[data-select-item] {
					min-height: var(--size-44);
				}
			}
		}
	}
</style>
