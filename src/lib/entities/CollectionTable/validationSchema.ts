import z from 'zod';

import { ColumnLimits, RatingRange } from '$lib/constants';
import { maxChars } from '$lib/utils';

const RATING_MESSAGE = `Rating: ${RatingRange.min} to ${RatingRange.max}, one decimal`;

export const validationSchema = z.object({
	id: z.uuid(),
	collection_id: z.uuid(),
	name: maxChars(ColumnLimits.lyubo.name),
	rating: z
		.number({ error: RATING_MESSAGE })
		.min(RatingRange.min, RATING_MESSAGE)
		.max(RatingRange.max, RATING_MESSAGE)
		.multipleOf(0.1, RATING_MESSAGE)
		.default(0),
	review: maxChars(ColumnLimits.lyubo.review),
	tags: z.array(z.string()),
	favorite: z.boolean().default(false),
	created_at: z.string(),
	rated_on: z.iso.date()
});
