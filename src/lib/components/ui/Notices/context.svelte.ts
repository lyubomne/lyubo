import { getContext, setContext } from 'svelte';
import type { INotice } from './types';

export class NoticesStore {
	items: INotice[] = $state([]);
	#nextId = 0;

	// The same message twice shows once: a repeated failure is still one thing to read
	add(message: string) {
		if (this.items.some((notice) => notice.message === message)) {
			return;
		}

		this.items.push({ id: this.#nextId++, message });
	}

	dismiss(id: number) {
		this.items = this.items.filter((notice) => notice.id !== id);
	}
}

const NOTICES_KEY = Symbol('notices');

export const setNotices = () => setContext(NOTICES_KEY, new NoticesStore());
export const getNotices = () => getContext<ReturnType<typeof setNotices>>(NOTICES_KEY);
