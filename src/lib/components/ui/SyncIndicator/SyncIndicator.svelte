<script lang="ts">
	import type { TSyncStatus } from '$lib/types';
	import type { ISyncIndicatorProps } from './types';

	const LABELS: Record<TSyncStatus, string> = {
		synced: 'Synced',
		pending: 'Changes not sent yet',
		offline: 'Offline'
	};

	const { status }: ISyncIndicatorProps = $props();

	const label = $derived(LABELS[status]);
</script>

<span class="sync-indicator" role="img" aria-label={label} title={label}>
	<span class={['sync-indicator-led', status]}></span>
</span>

<style>
	.sync-indicator {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: var(--size-20);
		height: var(--size-32);
	}

	.sync-indicator-led {
		width: var(--size-10);
		height: var(--size-10);
		background: var(--color-unaccent-2);
		border-radius: var(--radius-full);
		box-shadow: inset 0 0 0 1px var(--color-shadow-1);
		transition: background-color var(--duration-fast);

		&.synced {
			background: var(--color-indicator-on);
		}

		&.pending {
			background: oklch(from var(--color-indicator-on) l c h / 0.4);
		}
	}
</style>
