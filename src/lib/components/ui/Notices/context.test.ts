import { describe, expect, it } from 'vitest';

import { NoticesStore } from './context.svelte';

describe('NoticesStore', () => {
	it('shows a message once while it is open', () => {
		const notices = new NoticesStore();

		notices.add('Refused');
		notices.add('Refused');

		expect(notices.items.map((notice) => notice.message)).toEqual(['Refused']);
	});

	it('shows a message again after it was dismissed', () => {
		const notices = new NoticesStore();
		notices.add('Refused');

		notices.dismiss(notices.items[0].id);
		notices.add('Refused');

		expect(notices.items.map((notice) => notice.message)).toEqual(['Refused']);
	});

	it('dismisses only the notice it is given', () => {
		const notices = new NoticesStore();
		notices.add('Refused');
		notices.add('Not saved');

		notices.dismiss(notices.items[0].id);

		expect(notices.items.map((notice) => notice.message)).toEqual(['Not saved']);
	});
});
