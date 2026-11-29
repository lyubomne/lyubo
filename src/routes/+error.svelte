<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button, ErrorPanel } from '$lib/components/ui';

	// The message of an unexpected error is internal: the page says only what the user can do
	const isNotFound = $derived(page.status === 404);
</script>

<ErrorPanel
	status={page.status}
	title={isNotFound ? 'Page not found' : 'Something went wrong'}
	message={isNotFound
		? 'This address does not lead to any collection.'
		: 'The page could not be shown. Your collections are still on this device.'}
>
	<Button onclick={() => void goto(resolve('/'))}>Back to collections</Button>
</ErrorPanel>
