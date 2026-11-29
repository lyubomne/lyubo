<script lang="ts">
	import { getLocalTimeZone, today } from '@internationalized/date';
	import { Dialog } from 'bits-ui';
	import { tick } from 'svelte';
	import { ColumnLimits, DATE_ORDERS } from '$lib/constants';
	import { Button, Input, Select, UploadSimpleIcon, getNotices } from '$lib/components/ui';
	import { getDB, reportWriteError } from '$lib/db';
	import type { TDateOrder } from '$lib/types';
	import { importCollection } from './importCollection';
	import { IMPORT_FILE_TYPES, ImportFileError, readSheets } from './readSheets';
	import type {
		ICollectionImportProps,
		IImportField,
		IImportMapping,
		IImportSheet,
		IImportTable
	} from './types';
	import {
		DATE_ORDER_LABELS,
		IMPORT_FIELDS,
		IMPORT_FIELD_LABELS,
		buildImportPlan,
		describeIssues,
		getSampleValue,
		guessDateOrder,
		guessHasHeader,
		guessMapping,
		hasTextDates,
		toImportTable
	} from './utils';

	let { open = $bindable(), onImported }: ICollectionImportProps = $props();

	const id = $props.id();
	const dbStore = getDB();
	const notices = getNotices();

	// A Select item value is never empty: bits-ui reads '' as nothing chosen
	const NOT_IMPORTED = 'none';

	let fileName = $state('');
	let sheets = $state.raw<IImportSheet[]>([]);
	let sheetIndex = $state('0');
	let hasHeader = $state(true);
	let mapping = $state.raw<IImportMapping>({
		name: null,
		rating: null,
		review: null,
		favorite: null,
		rated_on: null,
		tags: null
	});
	let dateOrder = $state<TDateOrder>('dmy');
	let name = $state('');
	let error = $state('');
	let isReading = $state(false);
	let isDragging = $state(false);
	let progress = $state<{ imported: number; total: number } | null>(null);
	let titleElement = $state<HTMLElement | null>(null);
	// A read that ends after the dialog closed or another file was chosen is dropped
	let readId = 0;

	const sheet = $derived(sheets[Number(sheetIndex)]);
	const table = $derived<IImportTable | null>(sheet ? toImportTable(sheet.rows, hasHeader) : null);
	const plan = $derived(
		table
			? buildImportPlan({ table, mapping, dateOrder, today: today(getLocalTimeZone()).toString() })
			: null
	);
	const issueLines = $derived(plan ? describeIssues(plan) : []);
	const isImporting = $derived(progress !== null);
	const canImport = $derived(Boolean(plan?.records.length) && !isImporting);

	const sheetItems = $derived(
		sheets.map((item, index) => ({ value: String(index), label: item.name }))
	);
	const columnItems = $derived([
		{ value: NOT_IMPORTED, label: 'Don’t import' },
		...(table?.columns.map((column) => ({ value: String(column.index), label: column.label })) ??
			[])
	]);
	const dateOrderItems = DATE_ORDERS.map((order) => ({
		value: order,
		label: DATE_ORDER_LABELS[order]
	}));

	const summary = $derived.by(() => {
		if (progress) {
			return `Importing ${progress.imported} of ${progress.total} records…`;
		}

		if (!plan?.records.length) {
			return 'Nothing to import yet: choose the columns to take.';
		}

		const records = plan.records.length === 1 ? '1 record' : `${plan.records.length} records`;
		const tags = plan.tags.length === 1 ? '1 tag' : `${plan.tags.length} tags`;

		return plan.tags.length
			? `${records} and ${tags} go into a new collection.`
			: `${records} go into a new collection.`;
	});

	// The mapping follows the columns: guessed again for every sheet and header choice
	const guess = () => {
		if (!sheet) {
			return;
		}

		const guessed = toImportTable(sheet.rows, hasHeader);

		mapping = guessMapping(guessed, hasHeader);
		dateOrder = guessDateOrder(guessed, mapping.rated_on);
	};

	const selectSheet = (index: string) => {
		sheetIndex = index;
		hasHeader = guessHasHeader(sheets[Number(index)]?.rows ?? []);
		name = Array.from(sheets[Number(index)]?.name ?? '')
			.slice(0, ColumnLimits.collections.name)
			.join('');
		guess();
	};

	const toggleHeader = () => {
		hasHeader = !hasHeader;
		guess();
	};

	const selectColumn = (field: IImportField, value: string) => {
		mapping = { ...mapping, [field]: value === NOT_IMPORTED ? null : Number(value) };

		if (field === 'rated_on' && table) {
			dateOrder = guessDateOrder(table, mapping.rated_on);
		}
	};

	const readFile = async (file: File | undefined) => {
		if (!file || isReading) {
			return;
		}

		const id = ++readId;

		isReading = true;
		error = '';

		try {
			const result = await readSheets(file);

			if (id !== readId) {
				return;
			}

			if (!result.length) {
				error = 'This file has no rows to import.';

				return;
			}

			fileName = file.name;
			sheets = result;
			selectSheet('0');
			// The file field is gone: focus would land on the first field and, on a phone, open the
			// keyboard. The title starts the new step instead
			await tick();
			titleElement?.focus();
		} catch (err) {
			if (id !== readId) {
				return;
			}

			if (err instanceof ImportFileError) {
				error = err.message;
			} else {
				console.error(err);
				error = 'Could not read this file. Save it as CSV or .xlsx and try again.';
			}
		} finally {
			if (id === readId) {
				isReading = false;
			}
		}
	};

	const handleFileChange = (e: Event & { currentTarget: HTMLInputElement }) => {
		void readFile(e.currentTarget.files?.[0]);
		// The same file again is a change too
		e.currentTarget.value = '';
	};

	const handleDragOver = (e: DragEvent) => {
		e.preventDefault();
		isDragging = true;
	};

	const handleDrop = (e: DragEvent) => {
		e.preventDefault();
		isDragging = false;
		void readFile(e.dataTransfer?.files[0]);
	};

	const reset = () => {
		readId++;
		isReading = false;
		fileName = '';
		sheets = [];
		sheetIndex = '0';
		error = '';
		progress = null;
	};

	// A file dropped next to the field would open in the tab instead of the app
	const handleWindowDrag = (e: DragEvent) => {
		if (open && e.dataTransfer?.types.includes('Files')) {
			e.preventDefault();
		}
	};

	// Leaving now would cut the collection off; the next start deletes what was written
	const handleBeforeUnload = (e: BeforeUnloadEvent) => {
		if (isImporting) {
			e.preventDefault();
		}
	};

	const handleOpenChangeComplete = (isOpen: boolean) => {
		if (!isOpen) {
			reset();
		}
	};

	const runImport = async () => {
		if (!plan || !canImport) {
			return;
		}

		progress = { imported: 0, total: plan.records.length };

		try {
			const id = await importCollection({
				db: dbStore.db,
				name: name.trim(),
				plan,
				onProgress: (imported, total) => (progress = { imported, total })
			});

			open = false;

			if (id) {
				onImported(id);
			}
		} catch (err) {
			progress = null;
			notices.add(reportWriteError(err, 'the collection'));
		}
	};
</script>

<svelte:window
	ondragover={handleWindowDrag}
	ondrop={handleWindowDrag}
	onbeforeunload={handleBeforeUnload}
/>

<Dialog.Root bind:open onOpenChangeComplete={handleOpenChangeComplete}>
	<Dialog.Portal>
		<div class="collection-import">
			<Dialog.Overlay />
			<Dialog.Content
				escapeKeydownBehavior={isImporting ? 'ignore' : 'close'}
				interactOutsideBehavior={isImporting ? 'ignore' : 'close'}
			>
				{#if !table}
					<Dialog.Title>Import a collection</Dialog.Title>
					<Dialog.Description>
						From a CSV or Excel (.xlsx) file. You choose which columns go where before anything is
						saved.
					</Dialog.Description>
					<label
						class={['collection-import-drop', isDragging && 'dragging']}
						ondragover={handleDragOver}
						ondragleave={() => (isDragging = false)}
						ondrop={handleDrop}
					>
						<UploadSimpleIcon />
						<span class="collection-import-drop-label">
							{isReading ? 'Reading the file…' : 'Choose a file'}
						</span>
						<span class="collection-import-hint">or drop it here: CSV, TSV or .xlsx</span>
						<input
							class="visually-hidden"
							type="file"
							accept={IMPORT_FILE_TYPES}
							disabled={isReading}
							aria-describedby={error ? `${id}-error` : undefined}
							onchange={handleFileChange}
						/>
					</label>
					{#if error}
						<p id={`${id}-error`} class="collection-import-error" role="alert">{error}</p>
					{/if}
					<div class="collection-import-actions">
						<Dialog.Close>
							{#snippet child({ props })}
								<Button {...props}>Cancel</Button>
							{/snippet}
						</Dialog.Close>
					</div>
				{:else}
					<Dialog.Title bind:ref={titleElement} tabindex={-1}>Import “{fileName}”</Dialog.Title>
					<Dialog.Description class="visually-hidden">
						Choose the column each field of the records takes its values from.
					</Dialog.Description>
					<div class="collection-import-body">
						<div class="collection-import-grid">
							{#if sheets.length > 1}
								<label class="collection-import-label" for={`${id}-sheet`}>Sheet</label>
								<div class="collection-import-control">
									<Select
										id={`${id}-sheet`}
										label="Sheet"
										items={sheetItems}
										value={sheetIndex}
										disabled={isImporting}
										onValueChange={selectSheet}
									/>
								</div>
							{/if}
							<label class="collection-import-label" for={`${id}-name`}>Collection</label>
							<div class="collection-import-control collection-import-name">
								<Input
									id={`${id}-name`}
									bind:value={name}
									placeholder="Untitled collection"
									maxlength={ColumnLimits.collections.name}
									autocomplete="off"
									disabled={isImporting}
								/>
							</div>
							<div class="collection-import-control">
								<Button aria-pressed={hasHeader} disabled={isImporting} onclick={toggleHeader}>
									First row: column names
								</Button>
							</div>
						</div>

						<h3 class="collection-import-heading">Columns</h3>
						<div class="collection-import-grid">
							{#each IMPORT_FIELDS as field (field)}
								{@const sample = getSampleValue({
									table,
									field,
									index: mapping[field],
									dateOrder
								})}
								<label class="collection-import-label" for={`${id}-${field}`}>
									{IMPORT_FIELD_LABELS[field]}
								</label>
								<div class="collection-import-control">
									<Select
										id={`${id}-${field}`}
										label={IMPORT_FIELD_LABELS[field]}
										items={columnItems}
										value={mapping[field] === null ? NOT_IMPORTED : String(mapping[field])}
										disabled={isImporting}
										onValueChange={(value) => selectColumn(field, value)}
									/>
								</div>
								<span class="collection-import-sample" title={sample}>{sample}</span>
								{#if field === 'rated_on' && hasTextDates(table, mapping.rated_on)}
									<label class="collection-import-label" for={`${id}-date-order`}>Date order</label>
									<div class="collection-import-control">
										<Select
											id={`${id}-date-order`}
											label="Date order"
											items={dateOrderItems}
											value={dateOrder}
											disabled={isImporting}
											onValueChange={(value) => (dateOrder = value as TDateOrder)}
										/>
									</div>
								{/if}
							{/each}
						</div>

						<div class="collection-import-summary" aria-live="polite">
							<p>{summary}</p>
							{#each issueLines as line (line)}
								<p class="collection-import-issue">{line}</p>
							{/each}
						</div>
					</div>
					<div class="collection-import-actions">
						<Button class="collection-import-back" disabled={isImporting} onclick={reset}>
							Other file
						</Button>
						<Dialog.Close disabled={isImporting}>
							{#snippet child({ props })}
								<Button {...props}>Cancel</Button>
							{/snippet}
						</Dialog.Close>
						<Button variant="accent" disabled={!canImport} onclick={() => void runImport()}>
							Import
						</Button>
					</div>
				{/if}
			</Dialog.Content>
		</div>
	</Dialog.Portal>
</Dialog.Root>

<style>
	.collection-import {
		display: contents;

		:global {
			[data-dialog-overlay] {
				position: fixed;
				inset: 0;
				z-index: 40;
				background: oklch(from var(--color-dark) l c h / 0.2);
			}

			[data-dialog-content] {
				position: fixed;
				top: 50%;
				left: 50%;
				z-index: 40;
				translate: -50% -50%;
				display: flex;
				flex-direction: column;
				box-sizing: border-box;
				width: min(var(--size-672), calc(100% - 2 * var(--space-16)));
				max-height: calc(100dvh - 2 * var(--space-16));
				padding: var(--space-16);
				background: var(--color-surface);
				border: var(--border-2) solid var(--color-white);
				border-radius: var(--radius-24);
				box-shadow: var(--shadow-panel);
			}

			[data-dialog-title] {
				margin: 0 0 var(--space-8);
				font-size: var(--font-16);
				font-weight: 600;
				overflow-wrap: anywhere;
			}

			[data-dialog-description] {
				margin: 0 0 var(--space-16);
				font-size: var(--font-14);
				color: var(--color-unaccent-1);
			}

			@media (pointer: coarse) {
				button {
					min-height: var(--size-44);
				}
			}
		}
	}

	.collection-import-drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-8);
		padding: var(--space-32) var(--space-16);
		border: var(--border-2) dashed var(--color-unaccent-2);
		border-radius: var(--radius-8);
		color: var(--color-unaccent-1);
		cursor: pointer;
		transition:
			border-color var(--duration-fast),
			color var(--duration-fast);

		:global(svg) {
			width: var(--size-32);
			height: var(--size-32);
			fill: currentColor;
		}

		&.dragging,
		&:focus-within {
			border-color: var(--color-unaccent-1);
			color: var(--color-dark);
		}

		&:has(input:focus-visible) {
			outline: var(--border-2) solid var(--color-accent-1);
			outline-offset: var(--border-2);
		}
	}

	@media (hover: hover) {
		.collection-import-drop:hover {
			border-color: var(--color-unaccent-1);
			color: var(--color-dark);
		}
	}

	.collection-import-drop-label {
		font-size: var(--font-16);
	}

	.collection-import-hint {
		font-size: var(--font-14);
	}

	.collection-import-error {
		margin: var(--space-8) 0 0;
		font-size: var(--font-14);
	}

	.collection-import-body {
		flex: 1;
		min-height: 0;
		/* Room for the focus outline of the keys at the edge */
		margin: calc(-1 * var(--space-4));
		padding: var(--space-4);
		overflow-y: auto;
	}

	.collection-import-grid {
		display: grid;
		grid-template-columns: var(--size-100) minmax(0, var(--size-200)) minmax(0, 1fr);
		align-items: center;
		gap: var(--space-8);
	}

	.collection-import-label {
		grid-column: 1;
		font-size: var(--font-14);
		color: var(--color-unaccent-1);
	}

	.collection-import-control {
		grid-column: 2;
		display: flex;
		min-width: 0;
	}

	.collection-import-name {
		grid-column: 2 / -1;

		:global(input) {
			--field-rim: inset 1px 1px 0 0 var(--color-shadow-1);
			--field-edge: var(--border-2) solid var(--color-white);

			box-sizing: border-box;
			width: 100%;
			height: var(--size-32);
			padding-inline: var(--space-8);
			border-radius: var(--radius-8);
			font-size: var(--font-14);
		}
	}

	.collection-import-sample {
		grid-column: 3;
		min-width: 0;
		overflow: hidden;
		font-size: var(--font-14);
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--color-unaccent-1);
	}

	.collection-import-heading {
		margin: var(--space-16) 0 var(--space-8);
		font-size: var(--font-14);
		font-weight: 600;
	}

	.collection-import-summary {
		margin-top: var(--space-16);
		font-size: var(--font-14);
		font-variant-numeric: tabular-nums;

		p {
			margin: 0;
		}
	}

	.collection-import-issue {
		color: var(--color-unaccent-1);
	}

	.collection-import-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-8);
		margin-top: var(--space-16);

		:global(.collection-import-back) {
			margin-inline-end: auto;
		}
	}

	/* Breakpoints.sm: the sample goes under its field */
	@media (width < 40rem) {
		.collection-import-grid {
			grid-template-columns: var(--size-80) minmax(0, 1fr);
		}

		.collection-import-sample {
			grid-column: 2;
			margin-top: calc(-1 * var(--space-4));
		}

		.collection-import-sample:empty {
			display: none;
		}

		.collection-import-name :global(input) {
			font-size: var(--font-16);
		}
	}

	@media (pointer: coarse) {
		.collection-import-name :global(input) {
			height: var(--size-44);
			font-size: var(--font-16);
		}
	}
</style>
