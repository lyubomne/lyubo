<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { Button, ErrorPanel, Notices, setNotices } from '$lib/components/ui';
	import { setDB } from '$lib/db';
	import { onMount } from 'svelte';

	let { children } = $props();

	const notices = setNotices();
	const dbStore = setDB({
		onRollback: () => notices.add('The server refused a change. Edits not yet sent were undone.')
	});

	let hasLoadFailed = $state(false);

	onMount(() => {
		dbStore.loadPGlite().catch((err: unknown) => {
			console.error(err);
			hasLoadFailed = true;
		});

		return () => void dbStore.stop();
	});
</script>

<main class="main">
	<!-- The error page needs no database: it shows also while PGlite loads or when it fails -->
	{#if page.error || dbStore?.db}
		{@render children()}
	{:else if hasLoadFailed}
		<ErrorPanel
			title="Could not open your collections"
			message="The database on this device did not start. Reload the page to try again."
		>
			<Button onclick={() => location.reload()}>Reload</Button>
		</ErrorPanel>
	{/if}
</main>

<Notices />

<style>
	.main {
		display: flex;
		place-content: center;
		width: 100%;
		height: 100%;
	}
</style>
