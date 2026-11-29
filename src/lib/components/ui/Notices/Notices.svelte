<script lang="ts">
	import { Button } from '$lib/components/ui';
	import { getNotices } from './context.svelte';

	const notices = getNotices();
</script>

<!-- Always in the page: a live region announces only what is added to it after it exists -->
<div class="notices" role="status" aria-live="polite">
	{#each notices.items as notice (notice.id)}
		<div class="notice">
			<span class="notice-message">{notice.message}</span>
			<Button onclick={() => notices.dismiss(notice.id)}>OK</Button>
		</div>
	{/each}
</div>

<style>
	.notices {
		position: fixed;
		bottom: calc(var(--space-16) + var(--space-safe-bottom));
		left: 50%;
		z-index: 40;
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		width: min(calc(100% - 2 * var(--space-16)), var(--size-448));
		translate: -50% 0;
	}

	.notice {
		display: flex;
		align-items: center;
		gap: var(--space-8);
		padding: var(--space-8) var(--space-8) var(--space-8) var(--space-16);
		background: var(--color-body);
		border: var(--border-2) solid var(--color-white);
		border-radius: var(--radius-16);
		box-shadow: var(--shadow-panel);
		font-size: var(--font-14);
		color: var(--color-dark);
	}

	.notice-message {
		flex: 1;
	}

	/* Breakpoints.sm */
	@media (width < 40rem) {
		.notices {
			bottom: calc(var(--space-add-key-clearance) + var(--space-safe-bottom));
		}
	}
</style>
