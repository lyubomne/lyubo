import type {
	Breakpoints,
	DATE_ORDERS,
	FullWidthBreakpoint,
	SORT_DIRECTIONS
} from '$lib/constants';

export type TNillable<T> = T | null | undefined;

export type TNestedKeys<TObject extends object> = {
	[K in keyof TObject]: K extends string
		? TObject[K] extends readonly unknown[]
			? K
			: TObject[K] extends object
				? `${K}.${TNestedKeys<TObject[K]>}` | K
				: K
		: never;
}[keyof TObject];

type TSplit<S extends string> = S extends `${infer Head}.${infer Tail}`
	? [Head, ...TSplit<Tail>]
	: [S];

type TNestedValueByKeys<T, K extends readonly string[]> = K extends [
	infer First extends keyof T,
	...infer Rest extends string[]
]
	? Rest['length'] extends 0
		? T[First]
		: TNestedValueByKeys<T[First], Rest>
	: never;

export type TNestedValue<T, K extends string> = TNestedValueByKeys<T, TSplit<K>>;

export type NonNullableRequired<T, K extends keyof T> = T & { [P in K]-?: NonNullable<T[P]> };

export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };

export type Breakpoint = keyof typeof Breakpoints | typeof FullWidthBreakpoint;

export type TSortDirection = (typeof SORT_DIRECTIONS)[number];

export type TDateOrder = (typeof DATE_ORDERS)[number];

export type TSyncStatus = 'synced' | 'pending' | 'offline';

// A value that can be read and watched, but not set, by its holder
export interface IObservable<T> {
	readonly value: T;
	subscribe(listener: (value: T) => void): () => void;
}
