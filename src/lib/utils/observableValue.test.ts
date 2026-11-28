import { describe, expect, it } from 'vitest';

import { ObservableValue } from './observableValue';

describe('ObservableValue', () => {
	it('tells every subscriber the new value', () => {
		const observable = new ObservableValue(false);
		const first: boolean[] = [];
		const second: boolean[] = [];
		observable.subscribe((value) => first.push(value));
		observable.subscribe((value) => second.push(value));

		observable.set(true);

		expect(observable.value).toBe(true);
		expect(first).toEqual([true]);
		expect(second).toEqual([true]);
	});

	it('tells no one when the value stays the same', () => {
		const observable = new ObservableValue(false);
		const reports: boolean[] = [];
		observable.subscribe((value) => reports.push(value));

		observable.set(false);

		expect(reports).toEqual([]);
	});

	it('stops telling a subscriber that unsubscribed', () => {
		const observable = new ObservableValue(0);
		const reports: number[] = [];
		const unsubscribe = observable.subscribe((value) => reports.push(value));

		observable.set(1);
		unsubscribe();
		observable.set(2);

		expect(reports).toEqual([1]);
	});
});
