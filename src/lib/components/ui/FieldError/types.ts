export interface IFieldErrorProps {
	id: string;
	message: string;
	// The side of the field the label lines up with: `end` for a narrow field at the right of a row
	align?: 'start' | 'end';
}

// A field that shows its own error (Input, TextArea). Its parent is the positioned box
export interface IFieldWithErrorProps {
	// Invalid while set: a dark rim and this message under the field
	error?: string;
	errorAlign?: IFieldErrorProps['align'];
}
