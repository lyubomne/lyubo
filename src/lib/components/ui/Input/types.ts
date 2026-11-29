import type { HTMLInputAttributes } from 'svelte/elements';
import type { WithElementRef } from '$lib/types';
import type { IFieldWithErrorProps } from '$lib/components/ui';

export type IInputProps = WithElementRef<
	HTMLInputAttributes &
		IFieldWithErrorProps & {
			handleKeyDown?: (e: KeyboardEvent) => void;
		}
>;
