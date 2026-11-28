<script lang="ts">
	import '../app.css';
	import { setDB } from '$lib/db';
	import { onMount } from 'svelte';

	let { children } = $props();

	const dbStore = setDB();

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

<style>
	.main {
		display: flex;
		place-content: center;
		width: 100%;
		height: 100%;
	}
</style>
