<script lang="ts">
	import '../app.css';
	import { Notices, setNotices } from '$lib/components/ui';
	import { setDB } from '$lib/db';
	import { onMount } from 'svelte';

	let { children } = $props();

	const notices = setNotices();
	const dbStore = setDB({
		onRollback: () => notices.add('The server refused a change. Edits not yet sent were undone.')
	});

	onMount(() => {
		void dbStore.loadPGlite();

		return () => void dbStore.stop();
	});
</script>

<div class="main">
	{#if dbStore?.db}
		{@render children()}
	{/if}
</div>

<Notices />

<style>
	.main {
		display: flex;
		place-content: center;
		width: 100%;
		height: 100%;
	}
</style>
