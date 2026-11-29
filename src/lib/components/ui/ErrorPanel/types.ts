import type { Snippet } from 'svelte';

export interface IErrorPanelProps {
	// The HTTP status, printed small above the title; none for a failure without one
	status?: number;
	title: string;
	message: string;
	// The key that leads on (back to the collections, reload)
	children: Snippet;
}
