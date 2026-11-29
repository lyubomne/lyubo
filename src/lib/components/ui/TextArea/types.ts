import type { WithElementRef } from '$lib/types';
import type { HTMLTextareaAttributes } from 'svelte/elements';
import type { IFieldWithErrorProps } from '$lib/components/ui';

export type ITextAreaProps = WithElementRef<
	HTMLTextareaAttributes & IFieldWithErrorProps,
	HTMLTextAreaElement
>;
