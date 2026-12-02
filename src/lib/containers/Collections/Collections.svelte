<script lang="ts">
	import { query } from '@electric-sql/pglite/template';
	import { tick, untrack } from 'svelte';
	import type { TNillable } from '$lib/types';
	import { waitForElement } from '$lib/browser';
	import { Button, PlusIcon, SyncIndicator, ThemeMenu, UploadSimpleIcon } from '$lib/components/ui';
	import { LiveDB, getDB } from '$lib/db';
	import {
		CollectionPanel,
		UNTITLED_COLLECTION,
		addCollection,
		collectionPanelSelector,
		moveCollection,
		type ICollectionMoveOffset,
		type ICollectionSummary
	} from '$lib/entities/CollectionPanel';
	import { CollectionImport } from '$lib/entities/CollectionImport';
	import { NewCollectionSlot } from '$lib/entities/NewCollectionSlot';
	import { getRovingIndex } from '$lib/utils';
	import { getVisiblePanels } from './utils';

	let collectionsDBLive: TNillable<LiveDB<ICollectionSummary>> = $state();
	const dbStore = getDB();

	// db Listener is not ready yet on this microtask loop. So we need to run live on the next one.
	tick().then(() => {
		if (dbStore.db) {
			collectionsDBLive = new LiveDB<ICollectionSummary>(
				dbStore.db,
				query`
					SELECT
						c.id,
						c.name,
						c.position,
						c.sort_column,
						c.sort_direction,
						(SELECT count(*)::integer FROM lyubo l WHERE l.collection_id = c.id) AS record_count
					FROM collections c
					-- An import shows its collection once all its records are written
					WHERE NOT EXISTS (SELECT 1 FROM collection_imports i WHERE i.collection_id = c.id)
					ORDER BY c.position, c.created_at, c.id
				`
			);
		}
	});

	const collections = $derived(collectionsDBLive?.data ?? []);

	let rackElement = $state<HTMLElement | null>(null);
	let tabsElement = $state<HTMLElement | null>(null);
	let rackWidth = $state(0);
	let visiblePanels = $state.raw<number[]>([]);

	const getPanels = () =>
		Array.from(rackElement?.querySelectorAll<HTMLElement>(':scope > [data-collection-id]') ?? []);

	const updateVisiblePanels = () => {
		if (!rackElement) {
			return;
		}

		visiblePanels = getVisiblePanels({
			panels: getPanels(),
			scrollLeft: rackElement.scrollLeft,
			clientWidth: rackElement.clientWidth,
			// The effect that calls this must not depend on what it writes
			previous: untrack(() => visiblePanels)
		});
	};

	// A moved panel may leave the view: it is shown again once the new order is rendered
	let pendingMove: { id: string; index: number } | null = null;

	// Visibility also changes with layout, not only with scrolling
	$effect(() => {
		void collections;
		void rackWidth;

		if (pendingMove && collections[pendingMove.index]?.id === pendingMove.id) {
			showPanel(pendingMove.index);
			pendingMove = null;
		}

		updateVisiblePanels();
	});

	// The tabs scroll (sideways on a phone, after two rows on a desktop): keep the pressed one in view
	$effect(() => {
		void visiblePanels;
		tabsElement
			?.querySelector('[aria-current="true"]')
			?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	});

	// The preset keys are one Tab stop: it lands on the first key in view, ←/→ move from there
	let focusedTab = $state<number | null>(null);
	const tabStop = $derived(Math.min(focusedTab ?? visiblePanels[0] ?? 0, collections.length - 1));

	const handleTabKeyDown = (e: KeyboardEvent, index: number) => {
		const nextIndex = getRovingIndex({ key: e.key, index, count: collections.length });

		if (nextIndex === undefined) {
			return;
		}

		e.preventDefault();
		tabsElement?.querySelectorAll('button')[nextIndex]?.focus();
	};

	const handleTabsFocusOut = (e: FocusEvent) => {
		if (!tabsElement?.contains(e.relatedTarget as Node | null)) {
			focusedTab = null;
		}
	};

	const showPanel = (index: number) => {
		getPanels()[index]?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
	};

	const move = (id: string, offset: ICollectionMoveOffset) => {
		pendingMove = {
			id,
			index: collections.findIndex((collection) => collection.id === id) + offset
		};
		void moveCollection({ db: dbStore.db, collections, id, offset });
	};

	let isImportOpen = $state(false);

	// The new collection is the last panel: the rack moves to it once it is rendered
	const showImported = async (id: string) => {
		const panel = await waitForElement(document, collectionPanelSelector(id));

		panel?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
	};
</script>

{#snippet ImportButton()}
	<Button icon={UploadSimpleIcon} iconPosition="start" onclick={() => (isImportOpen = true)}>
		Import
	</Button>
{/snippet}

<CollectionImport bind:open={isImportOpen} onImported={(id) => void showImported(id)} />

<!-- Rendered once the collections are known, so the empty rack does not flash on every start -->
{#if collectionsDBLive?.hasResult}
	{#if collections.length === 0}
		<div class="collections-empty">
			<div class="collections-empty-start">
				<NewCollectionSlot />
				{@render ImportButton()}
			</div>
			<!-- Without collections there is no bar: the key keeps its corner -->
			<div class="collections-empty-theme">
				<ThemeMenu />
			</div>
		</div>
	{:else}
		<div class="collections">
			<div class="collections-bar">
				<div
					class="collections-tabs"
					role="toolbar"
					aria-label="Collections"
					bind:this={tabsElement}
					onfocusout={handleTabsFocusOut}
				>
					{#each collections as collection, index (collection.id)}
						<Button
							aria-current={visiblePanels.includes(index) ? 'true' : undefined}
							tabindex={index === tabStop ? 0 : -1}
							onclick={() => showPanel(index)}
							onfocus={() => (focusedTab = index)}
							onkeydown={(e) => handleTabKeyDown(e, index)}
						>
							<span class="collections-tab-label">{collection.name || UNTITLED_COLLECTION}</span>
						</Button>
					{/each}
				</div>
				<div class="collections-actions">
					<Button
						icon={PlusIcon}
						iconPosition="start"
						onclick={() => void addCollection({ db: dbStore.db })}
					>
						New collection
					</Button>
					{@render ImportButton()}
					<ThemeMenu />
					{#if dbStore.syncStatus}
						<SyncIndicator status={dbStore.syncStatus.current} />
					{/if}
				</div>
			</div>

			<div
				class="collections-rack"
				bind:this={rackElement}
				bind:clientWidth={rackWidth}
				onscroll={updateVisiblePanels}
				onscrollend={updateVisiblePanels}
			>
				{#each collections as collection, index (collection.id)}
					<CollectionPanel
						{collection}
						canMoveLeft={index > 0}
						canMoveRight={index < collections.length - 1}
						onMove={(offset) => move(collection.id, offset)}
					/>
				{/each}
			</div>
		</div>
	{/if}
{/if}

<style>
	/* Only whole panels: none is cut off at the edge */
	.collections {
		--rack-gap: var(--space-16);

		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		width: max(
			min(100%, var(--size-672)),
			calc(round(down, 100% + var(--rack-gap), var(--size-672) + var(--rack-gap)) - var(--rack-gap))
		);
		height: 100%;
		min-height: 0;
	}

	.collections-bar {
		display: flex;
		align-items: flex-start;
		gap: var(--space-8);
		padding: var(--space-8);
		background: var(--color-body);
		border: var(--border-2) solid var(--color-white);
		border-radius: var(--radius-16);
		box-shadow: var(--shadow-panel);
		/* Keys scrolled out of the tabs pass under the rim, round corners included */
		overflow: clip;
	}

	/*
	 * The scroll box takes in the bar's padding, so key shadows, focus rings and the 44 px touch
	 * areas are not cut, and a key scrolled out ends at the rim, not in the air
	 */
	.collections-tabs {
		display: flex;
		flex: 1;
		flex-wrap: wrap;
		gap: var(--space-8);
		min-width: 0;
		/* Two rows and half a third: the cut row says there are more */
		max-height: calc(2 * var(--size-32) + var(--space-8) + var(--size-16));
		margin: calc(-1 * var(--space-8));
		padding: var(--space-8);
		scroll-padding: var(--space-8);
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
	}

	.collections-actions {
		display: flex;
		flex: none;
		align-items: flex-start;
		gap: var(--space-8);
	}

	.collections-tab-label {
		max-width: var(--size-150);
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.collections-rack {
		/* Offset parent of the panels, for offsetLeft */
		position: relative;
		display: flex;
		flex: 1;
		gap: var(--rack-gap);
		min-height: 0;
		/* Room for the panel shadows; the negative margin keeps panels in line with the bar */
		margin: calc(-1 * var(--space-8));
		padding: var(--space-8);
		scroll-padding-inline: var(--space-8);
		/* Moved by the tabs and focus only. No smooth scroll: it lags on long jumps */
		overflow: hidden;
		scroll-snap-type: x mandatory;
	}

	.collections-empty {
		position: relative;
		display: flex;
		justify-content: center;
		width: 100%;
		height: 100%;
	}

	.collections-empty-start {
		display: flex;
		flex: 0 0 min(100%, var(--size-448));
		flex-direction: column;
		align-items: center;
		gap: var(--space-8);
	}

	.collections-empty-theme {
		position: absolute;
		top: 0;
		right: 0;
	}

	/* Breakpoints.sm */
	@media (width < 40rem) {
		.collections {
			width: 100%;
		}

		.collections-bar {
			flex-direction: column;
			align-items: stretch;
		}

		.collections-tabs {
			flex-wrap: nowrap;
			max-height: none;
			overflow: auto hidden;
		}

		/* Under 336 px (the narrowest phones) the last keys wrap instead of being cut */
		.collections-actions {
			flex-wrap: wrap;
			justify-content: flex-end;
		}

		.collections-rack {
			overflow-x: auto;
			overflow-y: hidden;
			scrollbar-width: none;
		}
	}

	/* The 44 px touch areas of the two rows must not overlap */
	@media (width < 40rem) and (pointer: coarse) {
		.collections-bar {
			gap: calc(var(--size-44) - var(--size-32));
		}
	}
</style>
