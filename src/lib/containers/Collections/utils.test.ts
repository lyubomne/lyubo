import { describe, expect, it } from 'vitest';
import { getVisiblePanels } from './utils';

// Three panels of 100 px with 10 px between them
const PANELS = [0, 110, 220].map((offsetLeft) => ({ offsetLeft, offsetWidth: 100 }));

describe('getVisiblePanels', () => {
	it.each([
		{ scrollLeft: 0, clientWidth: 210, result: [0, 1] },
		{ scrollLeft: 110, clientWidth: 100, result: [1] },
		{ scrollLeft: 50, clientWidth: 210, result: [1] },
		{ scrollLeft: 109.5, clientWidth: 210.5, result: [1, 2] }
	])(
		'returns the whole panels in a view of $clientWidth px at $scrollLeft',
		({ scrollLeft, clientWidth, result }) => {
			expect(getVisiblePanels({ panels: PANELS, scrollLeft, clientWidth, previous: [] })).toEqual(
				result
			);
		}
	);

	it('returns the previous array itself while the same panels are in view', () => {
		// Arrange
		const previous = [0, 1];

		// Act
		const visible = getVisiblePanels({ panels: PANELS, scrollLeft: 0, clientWidth: 210, previous });

		// Assert
		expect(visible).toBe(previous);
	});

	it('returns a new array when other panels come into view', () => {
		// Arrange
		const previous = [0, 1];

		// Act
		const visible = getVisiblePanels({
			panels: PANELS,
			scrollLeft: 110,
			clientWidth: 210,
			previous
		});

		// Assert
		expect(visible).toEqual([1, 2]);
		expect(visible).not.toBe(previous);
	});
});
