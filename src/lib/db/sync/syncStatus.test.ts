import { describe, expect, it } from 'vitest';

import { ObservableValue } from '$lib/utils';
import { SyncStatus } from './syncStatus';

describe('SyncStatus', () => {
	it.each([
		{ hasPendingChanges: false, isLive: true, expected: 'synced' },
		{ hasPendingChanges: true, isLive: true, expected: 'pending' },
		{ hasPendingChanges: true, isLive: false, expected: 'pending' },
		{ hasPendingChanges: false, isLive: false, expected: 'offline' }
	])(
		'is $expected with pending changes $hasPendingChanges and live $isLive',
		({ hasPendingChanges, isLive, expected }) => {
			const status = new SyncStatus({
				hasPendingChanges: new ObservableValue(hasPendingChanges),
				isLive: new ObservableValue(isLive)
			});

			expect(status.current).toBe(expected);
		}
	);
});
