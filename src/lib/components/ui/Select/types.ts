export interface ISelectItem {
	value: string;
	label: string;
}

export interface ISelectProps {
	items: ISelectItem[];
	value: string;
	// The name of the field for screen readers: the visible label stands next to it
	label: string;
	id?: string;
	disabled?: boolean;
	onValueChange?: (value: string) => void;
}
