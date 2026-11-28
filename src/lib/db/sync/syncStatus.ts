import { createSubscriber } from 'svelte/reactivity';

import type { IObservable, TSyncStatus } from '$lib/types';

/*
 * The state of both sync directions for the sync LED, read from the synchronizers while something
 * in an effect or the template reads `current`.
 */
export class SyncStatus {
	#hasPendingChanges: IObservable<boolean>;
	#isLive: IObservable<boolean>;
	#subscribe: () => void;

	constructor({
		hasPendingChanges,
		isLive
	}: {
		hasPendingChanges: IObservable<boolean>;
		isLive: IObservable<boolean>;
	}) {
		this.#hasPendingChanges = hasPendingChanges;
		this.#isLive = isLive;
		this.#subscribe = createSubscriber((update) => {
			const stopPending = hasPendingChanges.subscribe(update);
			const stopLive = isLive.subscribe(update);

			return () => {
				stopPending();
				stopLive();
			};
		});
	}

	// Unsent changes win over offline: until the server accepts them they exist only on this device
	get current(): TSyncStatus {
		this.#subscribe();

		if (this.#hasPendingChanges.value) {
			return 'pending';
		}

		return this.#isLive.value ? 'synced' : 'offline';
	}
}
