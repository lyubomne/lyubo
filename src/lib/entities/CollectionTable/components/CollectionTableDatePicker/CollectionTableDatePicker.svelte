<script lang="ts">
	import type { ICollectionTableDatePickerProps } from './types';
	import { getDB, reportWriteError, updateFieldById } from '$lib/db';
	import { DatePicker, getNotices } from '$lib/components/ui';
	import { OptimisticValue } from '$lib/state';

	const { value, name, rowId }: ICollectionTableDatePickerProps = $props();

	const dbStore = getDB();
	const notices = getNotices();

	// The draft holds the digits while they are typed: a live query result does not reset them
	const date = new OptimisticValue(() => value);

	const commit = async () => {
		try {
			await date.save((newValue) =>
				// TODO: Do not hardcode tableName, take it from context
				updateFieldById({ db: dbStore.db, name, value: newValue, rowId, tableName: 'lyubo' })
			);
		} catch (err) {
			notices.add(reportWriteError(err, 'the date'));
		}
	};
</script>

<DatePicker
	value={date.value}
	label="Rated on"
	onValueChange={(newValue) => (date.value = newValue)}
	onCommit={commit}
/>
