import z from 'zod';

import { ColumnLimits } from '$lib/constants';
import { maxChars } from '$lib/utils';

export const validationSchema = z.object({
	id: z.uuid(),
	name: maxChars(ColumnLimits.tags.name),
	created_at: z.string()
});
