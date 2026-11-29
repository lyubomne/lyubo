import { PGlite } from '@electric-sql/pglite';
import { type PGliteWithLive, live } from '@electric-sql/pglite/live';

import { PGLITE_PARSERS } from './parsers';
import { applyLocalSchema } from './schemas';
import { getContext, setContext } from 'svelte';
import type { TNillable } from '$lib/types';
import { ChangeLogSynchronizer, RealtimeSync, SYNCED_TABLES, SyncStatus } from './sync';

// PGlite 0.5 runs Postgres 18 and cannot open the Postgres 17 data of 'idb://lyubo'.
// The new database fills itself from Neon Realtime; unsent local changes in the old one are lost
const DATA_DIR = 'idb://lyubo-pg18';

interface IDBStoreOptions {
	// The server refused a change and every unsent local write was undone
	onRollback?: () => void;
}

class DBStore {
	db: TNillable<PGliteWithLive> = $state();
	syncStatus: TNillable<SyncStatus> = $state.raw();

	#changeLogSynchronizer?: ChangeLogSynchronizer;
	#realtimeSync?: RealtimeSync;
	#onRollback?: () => void;

	constructor({ onRollback }: IDBStoreOptions = {}) {
		this.#onRollback = onRollback;
	}

	async loadPGlite() {
		const pglite: PGliteWithLive = await PGlite.create(DATA_DIR, {
			extensions: {
				live
			},
			parsers: PGLITE_PARSERS,
			// IndexedDB stores changed files whole (a write flushes a 16 MB WAL segment, ~100 ms):
			// answer first, flush after. A write in the moment before the tab closes can be lost
			relaxedDurability: true
		});

		await applyLocalSchema(pglite);

		const changeLogSynchronizer = new ChangeLogSynchronizer(pglite);
		const realtimeSync = new RealtimeSync(pglite, SYNCED_TABLES);

		if (this.#onRollback) {
			changeLogSynchronizer.onRollback(this.#onRollback);
		}

		this.#changeLogSynchronizer = changeLogSynchronizer;
		this.#realtimeSync = realtimeSync;
		this.syncStatus = new SyncStatus({
			hasPendingChanges: changeLogSynchronizer.hasPendingChanges,
			isLive: realtimeSync.isLive
		});

		void realtimeSync.start();
		void changeLogSynchronizer.start();

		this.db = pglite;
	}

	async stop() {
		this.#realtimeSync?.stop();
		await this.#changeLogSynchronizer?.stop();
	}
}

const DB_KEY = Symbol('db');

export const setDB = (options?: IDBStoreOptions) => setContext(DB_KEY, new DBStore(options));
export const getDB = () => getContext<ReturnType<typeof setDB>>(DB_KEY);
