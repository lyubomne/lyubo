import z from 'zod';

// A text column with a length limit (`ColumnLimits`), with the message a field shows
export const maxChars = (limit: number) => z.string().max(limit, `Up to ${limit} characters`);
