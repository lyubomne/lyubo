import type { TNillable } from '$lib/types';
import type { ZodObject } from 'zod';

export interface IDataInputBaseProps {
	rowId: string;
	name: string;
	value: TNillable<string | number>;
}

export interface IDataInputSnippetRendererProps {
	tableName: string;
	// The accessible name: a field in a table cell has no label element
	label: string;
	validationSchema?: ZodObject;
	type?: 'text' | 'number';
	placeholder?: string;
	// The same number as the column's CHECK on the server (`ColumnLimits`)
	maxlength?: number;
	// A number field: ↑/↓ add `step`, Shift+↑/↓ add `shiftStep`, within `min`..`max`
	arrowSteps?: { step: number; shiftStep: number; min: number; max: number };
	// A `numeric` column's scale: the field writes '8.0' for 8, the text the DB returns, or the
	// written value never matches the DB value and hides later changes from the server
	decimals?: number;
}

// TODO: Improve dependency on validationSchema type passed to rendererProps
export type IDataInputSnippetProps = IDataInputBaseProps & IDataInputSnippetRendererProps;
