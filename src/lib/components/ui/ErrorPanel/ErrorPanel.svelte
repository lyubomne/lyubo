<script lang="ts">
	import type { IErrorPanelProps } from './types';

	const { status, title, message, children }: IErrorPanelProps = $props();
</script>

<section class="error-panel" aria-labelledby="error-panel-title">
	{#if status}
		<p class="error-panel-status">Error {status}</p>
	{/if}
	<h1 class="error-panel-title" id="error-panel-title">{title}</h1>
	<p class="error-panel-message">{message}</p>
	{@render children()}
</section>

<style>
	.error-panel {
		display: flex;
		flex-direction: column;
		align-items: center;
		align-self: center;
		gap: var(--space-8);
		box-sizing: border-box;
		width: min(100%, var(--size-448));
		padding: var(--space-16);
		background: var(--color-body);
		border: var(--border-2) solid var(--color-white);
		border-radius: var(--radius-24);
		box-shadow: var(--shadow-panel);
		text-align: center;
	}

	.error-panel-status {
		margin: 0;
		font-size: var(--font-12);
		font-variant-numeric: tabular-nums;
		color: var(--color-unaccent-1);
	}

	.error-panel-title {
		margin: 0;
		font-size: var(--font-16);
		font-weight: 600;
	}

	.error-panel-message {
		margin: 0 0 var(--space-8);
		font-size: var(--font-14);
		color: var(--color-unaccent-1);
	}
</style>
