import type { IObservable } from '$lib/types';

/*
 * Tells its subscribers when the value changes. Setting the same value again tells no one.
 */
export class ObservableValue<T> implements IObservable<T> {
	#value: T;
	#listeners = new Set<(value: T) => void>();

	constructor(value: T) {
		this.#value = value;
	}

	get value(): T {
		return this.#value;
	}

	set(value: T): void {
		if (Object.is(value, this.#value)) {
			return;
		}

		this.#value = value;

		for (const listener of this.#listeners) {
			listener(value);
		}
	}

	subscribe(listener: (value: T) => void): () => void {
		this.#listeners.add(listener);

		return () => {
			this.#listeners.delete(listener);
		};
	}
}
