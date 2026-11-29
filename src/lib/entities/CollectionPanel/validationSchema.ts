import z from 'zod';

import { COLLECTION_SORT_COLUMNS, ColumnLimits, SORT_DIRECTIONS } from '$lib/constants';
import { maxChars } from '$lib/utils';

export const validationSchema = z.object({
	id: z.uuid(),
	name: maxChars(ColumnLimits.collections.name),
	position: z.number().int(),
	sort_column: z.enum(COLLECTION_SORT_COLUMNS).nullable(),
	sort_direction: z.enum(SORT_DIRECTIONS).nullable(),
	created_at: z.string()
});
