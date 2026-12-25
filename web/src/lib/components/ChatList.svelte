<script lang="ts">
	import { filterRecords } from '@core/filters';
	import type { ChatRecord } from '@core/types';
	import {
		FLAG_CHOICES,
		PAIR_DEFS,
		TYPE_CHOICES,
		buildFilters,
		buildFiltersFrom,
		canLeave,
		emptyWebFilters,
		type PairKey,
		type WebFilterState
	} from '#lib/filters';
	import { persisted } from '#lib/persisted';
	import { Button } from '#lib/components/ui/button';
	import { Checkbox } from '#lib/components/ui/checkbox';
	import { Switch } from '#lib/components/ui/switch';
	import { Separator } from '#lib/components/ui/separator';
	import { Badge } from '#lib/components/ui/badge';
	import { Input } from '#lib/components/ui/input';
	import { Label } from '#lib/components/ui/label';
	import { ScrollArea } from '#lib/components/ui/scroll-area';
	import * as Table from '#lib/components/ui/table';
	import * as Select from '#lib/components/ui/select';
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import SearchXIcon from '@lucide/svelte/icons/search-x';
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';
	import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';

	type SortKey = 'title' | 'type' | 'members' | 'last';
	type SortDir = 'asc' | 'desc';
	interface SortState {
		key: SortKey;
		dir: SortDir;
	}

	const SORT_KEYS: SortKey[] = ['title', 'type', 'members', 'last'];

	function isSortState(v: unknown): v is SortState {
		if (typeof v !== 'object' || v === null) return false;
		const o = v as Record<string, unknown>;
		return (
			typeof o.key === 'string' &&
			(SORT_KEYS as string[]).includes(o.key) &&
			(o.dir === 'asc' || o.dir === 'desc')
		);
	}

	// Legacy stored filters predate sort; defaulting it preserves every other filter.
	function normalizeSavedFilters(v: SavedFilters): SavedFilters {
		if (v.sort !== null && !isSortState(v.sort)) v.sort = null;
		return v;
	}

	interface SavedFilters extends WebFilterState {
		appliedKeyword: string;
		onlyMatches: boolean;
		sort: SortState | null;
	}

	function defaultFilters(): SavedFilters {
		return { ...emptyWebFilters(), appliedKeyword: '', onlyMatches: true, sort: null };
	}

	function isSavedFilters(v: unknown): v is SavedFilters {
		if (typeof v !== 'object' || v === null) return false;
		const o = v as Record<string, unknown>;
		const str = (k: string) => typeof o[k] === 'string';
		const strList = (k: string) =>
			Array.isArray(o[k]) && (o[k] as unknown[]).every((x) => typeof x === 'string');
		const pairs = o.pairs;
		return (
			strList('types') &&
			str('keyword') &&
			str('appliedKeyword') &&
			str('any') &&
			str('not') &&
			str('regex') &&
			str('inactiveDays') &&
			str('membersMin') &&
			str('membersMax') &&
			str('limit') &&
			typeof o.onlyMatches === 'boolean' &&
			strList('flags') &&
			typeof pairs === 'object' &&
			pairs !== null &&
			PAIR_DEFS.every((d) => {
				const p = (pairs as Record<string, unknown>)[d.key];
				return p === null || typeof p === 'boolean';
			})
		);
	}

	let {
		dialogs,
		selection = $bindable(),
		onReview
	}: {
		dialogs: ChatRecord[];
		selection: Set<number>;
		onReview: () => void;
	} = $props();

	// ponytail: counts recomputed per render; fine until dialog lists get huge.
	const saved = persisted<SavedFilters>('chaff.filters.v1', defaultFilters(), isSavedFilters, normalizeSavedFilters);
	const filters = $derived(saved.current);

	function applySearch() {
		filters.appliedKeyword = filters.keyword.trim();
	}
	function clearSearch() {
		filters.keyword = '';
		filters.appliedKeyword = '';
	}

	const regexError = $derived.by(() => {
		if (!filters.regex.trim()) return false;
		try {
			new RegExp(filters.regex, 'i');
			return false;
		} catch {
			return true;
		}
	});

	const rows = $derived.by(() => {
		if (!filters.onlyMatches) return dialogs.map((chat) => ({ chat, ok: true, why: [] }));
		// `filterRecords` returns every row with an `ok` flag; accept on `ok`.
		return filterRecords(dialogs, buildFiltersFrom({ ...filters, keyword: filters.appliedKeyword }), new Date());
	});

	function toggleSort(key: SortKey) {
		filters.sort =
			filters.sort?.key === key
				? { key, dir: filters.sort.dir === 'asc' ? 'desc' : 'asc' }
				: { key, dir: 'asc' };
	}

	function sortAria(key: SortKey): 'ascending' | 'descending' | undefined {
		if (filters.sort?.key !== key) return undefined;
		return filters.sort.dir === 'asc' ? 'ascending' : 'descending';
	}

	const SORT_OPTIONS: { value: string; label: string }[] = [
		{ value: 'default', label: 'Default order' },
		{ value: 'title:asc', label: 'Title A–Z' },
		{ value: 'title:desc', label: 'Title Z–A' },
		{ value: 'members:asc', label: 'Members ↑' },
		{ value: 'members:desc', label: 'Members ↓' },
		{ value: 'last:desc', label: 'Newest first' },
		{ value: 'last:asc', label: 'Oldest first' },
		{ value: 'type:asc', label: 'Type A–Z' },
		{ value: 'type:desc', label: 'Type Z–A' }
	];

	const sortSelectValue = $derived(
		filters.sort && isSortState(filters.sort) ? `${filters.sort.key}:${filters.sort.dir}` : 'default'
	);

	function setSortFromSelect(value: string) {
		if (value === 'default') {
			filters.sort = null;
			return;
		}
		const [key, dir] = value.split(':');
		if (key && (SORT_KEYS as string[]).includes(key) && (dir === 'asc' || dir === 'desc')) {
			filters.sort = { key: key as SortKey, dir };
		}
	}

	const shown = $derived.by(() => {
		const filtered = rows.filter((r) => r.ok);
		const sort = filters.sort;
		if (!sort || !isSortState(sort)) return filtered;
		const dir = sort.dir === 'desc' ? -1 : 1;
		// Null members/lastMessageAt always sort last, either direction: missing is not zero/epoch.
		// Array.prototype.sort is stable, so ties keep Telegram order.
		filtered.sort((ra, rb) => {
			const a = ra.chat;
			const b = rb.chat;
			switch (sort.key) {
				case 'title':
					return dir * a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
				case 'type':
					return dir * a.type.localeCompare(b.type, undefined, { sensitivity: 'base' });
				case 'members': {
					if (a.members === null && b.members === null) return 0;
					if (a.members === null) return 1;
					if (b.members === null) return -1;
					return dir * (a.members - b.members);
				}
				case 'last': {
					const ta = a.lastMessageAt ? Date.parse(a.lastMessageAt) : Number.NaN;
					const tb = b.lastMessageAt ? Date.parse(b.lastMessageAt) : Number.NaN;
					const aNull = Number.isNaN(ta);
					const bNull = Number.isNaN(tb);
					if (aNull && bNull) return 0;
					if (aNull) return 1;
					if (bNull) return -1;
					return dir * (ta - tb);
				}
			}
		});
		return filtered;
	});
	const leaveable = $derived(shown.filter((r) => canLeave(r.chat)));

	function countFor(build: () => ReturnType<typeof buildFiltersFrom>): number | null {
		try {
			return filterRecords(dialogs, build(), new Date()).filter((r) => r.ok).length;
		} catch {
			return null;
		}
	}

	const counts = $derived.by(() => {
		const map: Record<string, number> = {};
		const put = (k: string, v: number | null) => { if (v !== null) map[k] = v; };
		for (const c of TYPE_CHOICES)
			put(`type:${c.key}`, countFor(() => buildFilters([c.key], '', [])));
		for (const d of PAIR_DEFS) {
			put(`${d.key}:true`, countFor(() => buildFilters([d.key], '', [])));
			const offKey = { muted: 'unmuted', archived: 'unarchived', unread: 'read', pinned: 'unpinned' }[d.key];
			put(`${d.key}:false`, countFor(() => buildFilters([offKey], '', [])));
		}
		for (const c of FLAG_CHOICES) put(`flag:${c.key}`, countFor(() => buildFilters([c.key], '', [])));
		return map;
	});

	function toggleIn(list: string[], key: string): string[] {
		return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
	}
	function setPair(key: PairKey, value: boolean | null) {
		filters.pairs[key] = filters.pairs[key] === value ? null : value;
	}

	function toggleChat(id: number) {
		selection = selection.has(id)
			? new Set([...selection].filter((x) => x !== id))
			: new Set([...selection, id]);
	}

	function selectAllMatches() {
		selection = new Set(leaveable.map((r) => r.chat.id));
	}

	function clearSelection() {
		selection = new Set<number>();
	}

	function clearFilters() {
		saved.current = defaultFilters();
	}

	function when(iso: string | null): string {
		if (!iso) return 'never';
		const days = Math.round((Date.now() - Date.parse(iso)) / 86_400_000);
		if (days < 1) return 'today';
		if (days < 30) return `${days}d`;
		if (days < 365) return `${Math.round(days / 30)}mo`;
		return `${(days / 365).toFixed(1)}y`;
	}
</script>

<div class="flex min-w-0 flex-col gap-3">
{#snippet chip(on: boolean, label: string, onclick: () => void, pressedLabel?: string)}
		<button
			type="button"
			aria-pressed={on}
			aria-label={pressedLabel ?? label}
			class="inline-flex min-h-11 items-center rounded-md border px-3 py-1.5 text-xs transition-colors focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none sm:min-h-9 {on
				? 'border-primary bg-primary text-primary-foreground'
				: 'border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground'}"
			{onclick}
		>
			{label}
		</button>
	{/snippet}

{#snippet sortButton(key: SortKey, label: string, align: 'left' | 'right' = 'left')}
		{@const active = filters.sort?.key === key}
		<button
			type="button"
			onclick={() => toggleSort(key)}
			class="inline-flex min-h-11 items-center gap-1 rounded-md px-1.5 py-1 transition-colors focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none hover:text-foreground sm:min-h-9 {align ===
			'right'
				? 'w-full justify-end'
				: ''} {active ? 'text-foreground' : ''}"
		>
			{label}
			{#if active}
				{#if filters.sort?.dir === 'asc'}
					<ArrowUpIcon class="size-3.5 shrink-0" aria-hidden="true" />
				{:else}
					<ArrowDownIcon class="size-3.5 shrink-0" aria-hidden="true" />
				{/if}
			{:else}
				<ArrowUpDownIcon class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
			{/if}
		</button>
	{/snippet}

	<section aria-label="Filters" class="flex flex-col gap-3 rounded-md border border-border bg-card p-3">
		<form
			role="search"
			class="flex flex-wrap items-center gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				applySearch();
			}}
		>
			<div class="relative min-w-48 flex-1">
				<Label for="chat-search" class="sr-only">Search by title or @username</Label>
				<SearchIcon class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					id="chat-search"
					type="search"
					autocomplete="off"
					placeholder="Title or @username (comma-separated for OR)"
					bind:value={filters.keyword}
					class="h-11 pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
					onkeydown={(e) => { if (e.key === 'Escape') filters.keyword = ''; }}
				/>
				{#if filters.keyword || filters.appliedKeyword}
					<Button
						variant="ghost"
						size="icon"
						class="absolute top-1/2 right-1 size-9 -translate-y-1/2"
						aria-label="Clear search"
						onclick={clearSearch}
					>
						<XIcon />
					</Button>
				{/if}
			</div>
			<Button type="submit" size="lg" class="h-11 sm:h-9" aria-label="Search">
				<SearchIcon />
				<span class="hidden sm:inline">Search</span>
			</Button>
			<Label for="matched-only" class="min-h-11 cursor-pointer gap-2 text-xs text-muted-foreground">
				<Switch id="matched-only" bind:checked={filters.onlyMatches} aria-label="Matched only" />
				matched only
			</Label>
			<div class="min-w-0 basis-40 sm:basis-44">
				<Label for="chat-sort" class="sr-only">Sort chats</Label>
				<Select.Root type="single" items={SORT_OPTIONS} value={sortSelectValue} onValueChange={setSortFromSelect}>
					<Select.Trigger id="chat-sort" type="button" aria-label="Sort chats" class="h-11 w-full min-w-0 rounded-md sm:h-9">
						<Select.Value placeholder="Sort chats" />
					</Select.Trigger>
					<Select.Content class="rounded-md">
						<Select.Group>
							{#each SORT_OPTIONS as opt (opt.value)}
								<Select.Item value={opt.value} label={opt.label}>{opt.label}</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>
			{#if filters.keyword.trim() !== filters.appliedKeyword}
				<p class="basis-full text-xs text-muted-foreground">Press Search to apply</p>
			{/if}
		</form>

		<Separator />

		<fieldset class="flex flex-wrap items-center gap-1.5">
			<legend class="mr-1 text-xs font-medium text-muted-foreground">Type</legend>
			{#each TYPE_CHOICES as c (c.key)}
				{@render chip(filters.types.includes(c.key), `${c.label}${Object.prototype.hasOwnProperty.call(counts, `type:${c.key}`) ? ` · ${counts[`type:${c.key}`]}` : ''}`, () => (filters.types = toggleIn(filters.types, c.key)))}
			{/each}
		</fieldset>

		<fieldset class="flex flex-wrap items-center gap-1.5">
			<legend class="mr-1 text-xs font-medium text-muted-foreground">Muted</legend>
			{@render chip(filters.pairs.muted === true, `Muted${Object.prototype.hasOwnProperty.call(counts, 'muted:true') ? ` · ${counts['muted:true']}` : ''}`, () => setPair('muted', true))}
			{@render chip(filters.pairs.muted === false, `Not muted${Object.prototype.hasOwnProperty.call(counts, 'muted:false') ? ` · ${counts['muted:false']}` : ''}`, () => setPair('muted', false))}
		</fieldset>

		<div class="flex flex-wrap items-end gap-2">
			<div class="flex flex-col gap-1">
				<Label for="inactive-days" class="text-xs font-medium text-muted-foreground">Inactive at least (days)</Label>
				<Input id="inactive-days" type="number" min="0" inputmode="numeric" placeholder="365" class="h-11 w-36 sm:h-9" bind:value={filters.inactiveDays} />
			</div>
			{@render chip(filters.inactiveDays === '365', 'Inactive 1y', () => (filters.inactiveDays = filters.inactiveDays === '365' ? '' : '365'))}
		</div>

		<details>
			<summary class="min-h-11 cursor-pointer text-sm font-medium focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none sm:min-h-9">More filters</summary>
			<div class="mt-3 flex flex-col gap-3">
				<div class="grid gap-2 sm:grid-cols-2">
					<div class="flex flex-col gap-1">
						<Label for="any-words" class="text-xs font-medium text-muted-foreground">Any of these words (comma-separated)</Label>
						<Input id="any-words" class="h-11 sm:h-9" placeholder="vip, trade" bind:value={filters.any} />
					</div>
					<div class="flex flex-col gap-1">
						<Label for="not-words" class="text-xs font-medium text-muted-foreground">None of these words (comma-separated)</Label>
						<Input id="not-words" class="h-11 sm:h-9" placeholder="airdrop, promo" bind:value={filters.not} />
					</div>
					<div class="flex flex-col gap-1">
						<Label for="title-regex" class="text-xs font-medium text-muted-foreground">Title regex</Label>
						<Input id="title-regex" class="h-11 font-mono sm:h-9" placeholder="^Rust" bind:value={filters.regex} aria-invalid={regexError} aria-describedby={regexError ? 'regex-error' : undefined} />
						{#if regexError}
							<p id="regex-error" class="text-xs text-destructive">Invalid regex</p>
						{/if}
					</div>
					<div class="flex flex-col gap-1">
						<Label for="limit-results" class="text-xs font-medium text-muted-foreground">Limit results</Label>
						<Input id="limit-results" type="number" min="1" inputmode="numeric" class="h-11 sm:h-9" placeholder="No limit" bind:value={filters.limit} />
					</div>
				</div>

				{#each PAIR_DEFS.filter((d) => d.key !== 'muted') as def (def.key)}
					<fieldset class="flex flex-wrap items-center gap-1.5">
						<legend class="mr-1 text-xs font-medium text-muted-foreground">{def.label}</legend>
						{@render chip(filters.pairs[def.key] === true, `${def.on}${Object.prototype.hasOwnProperty.call(counts, `${def.key}:true`) ? ` · ${counts[`${def.key}:true`]}` : ''}`, () => setPair(def.key, true))}
						{@render chip(filters.pairs[def.key] === false, `${def.off}${Object.prototype.hasOwnProperty.call(counts, `${def.key}:false`) ? ` · ${counts[`${def.key}:false`]}` : ''}`, () => setPair(def.key, false))}
					</fieldset>
				{/each}

				<fieldset class="flex flex-wrap items-center gap-1.5">
					<legend class="mr-1 text-xs font-medium text-muted-foreground">Flags</legend>
					{#each FLAG_CHOICES as c (c.key)}
						{@render chip(filters.flags.includes(c.key), `${c.label}${Object.prototype.hasOwnProperty.call(counts, `flag:${c.key}`) ? ` · ${counts[`flag:${c.key}`]}` : ''}`, () => (filters.flags = toggleIn(filters.flags, c.key)))}
					{/each}
				</fieldset>

				<div class="flex flex-wrap items-end gap-2">
					<div class="flex flex-col gap-1">
						<Label for="members-min" class="text-xs font-medium text-muted-foreground">Members min</Label>
						<Input id="members-min" type="number" min="0" inputmode="numeric" class="h-11 w-32 sm:h-9" bind:value={filters.membersMin} />
					</div>
					<div class="flex flex-col gap-1">
						<Label for="members-max" class="text-xs font-medium text-muted-foreground">Members max</Label>
						<Input id="members-max" type="number" min="0" inputmode="numeric" class="h-11 w-32 sm:h-9" bind:value={filters.membersMax} />
					</div>
				</div>
			</div>
		</details>
	</section>

	<div class="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
		<span>
			{shown.length} of {dialogs.length} chats · {selection.size} selected · {leaveable.length} leaveable
		</span>
		<span class="flex gap-2">
			<Button variant="ghost" size="lg" class="h-11 sm:h-9" disabled={leaveable.length === 0} onclick={selectAllMatches}>
				Select all leaveable ({leaveable.length})
			</Button>
			<Button variant="outline" size="lg" class="h-11 sm:h-9" disabled={selection.size === 0} onclick={clearSelection}>
				Clear
			</Button>
		</span>
	</div>

	<!-- Viewport needs the max-h, not just the root: height:100% against an auto-height root resolves to content height, so nothing scrolls internally. overflow-x-clip (unlike visible/auto): clips any spill without becoming a scroll box, so the sticky thead pins to the bits viewport. -->
	<ScrollArea
		class="w-full min-w-0 max-h-[60vh] rounded-md border border-border bg-card [&_[data-slot=scroll-area-viewport]]:max-h-[60vh] [&_[data-slot=scroll-area-viewport]]:min-w-0 [&_[data-slot=scroll-area-viewport]]:overscroll-contain [&_[data-scroll-area-content]]:min-w-0 [&_[data-slot=table-container]]:min-w-0 [&_[data-slot=table-container]]:overflow-x-clip"
	>
		<Table.Root class="w-full table-fixed text-left text-sm">
			<!-- Fixed layout: columns cannot grow past the card; the title truncates instead. -->
			<colgroup>
				<col class="w-10" />
				<col class="w-[36%] sm:w-[30%]" />
				<col class="hidden w-[12%] sm:table-column" />
				<col class="hidden w-[11%] sm:table-column" />
				<col class="w-14 sm:w-[8%]" />
				<col />
			</colgroup>
			<Table.Header class="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
				<Table.Row class="hover:bg-transparent">
					<Table.Head class="h-auto w-10 p-2"><span class="sr-only">Select</span></Table.Head>
					<!-- Hidden columns are display:none, so their sort buttons leave the tab order on small screens. -->
					<Table.Head class="h-auto p-2 font-medium" aria-sort={sortAria('title')}>{@render sortButton('title', 'Chat')}</Table.Head>
					<Table.Head class="hidden h-auto p-2 font-medium sm:table-cell" aria-sort={sortAria('type')}>{@render sortButton('type', 'Type')}</Table.Head>
					<Table.Head class="hidden h-auto p-2 text-right font-medium sm:table-cell" aria-sort={sortAria('members')}>{@render sortButton('members', 'Members', 'right')}</Table.Head>
					<Table.Head class="h-auto px-2 py-3 text-right font-medium" aria-sort={sortAria('last')}>{@render sortButton('last', 'Last', 'right')}</Table.Head>
					<Table.Head class="h-auto p-2 font-medium">Why</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each shown as row (row.chat.id)}
					{@const chat = row.chat}
					{@const sel = selection.has(chat.id)}
					<Table.Row class="border-t border-border {sel ? 'bg-accent hover:bg-accent' : ''}">
						<Table.Cell class="px-2 py-3 align-top">
							<Checkbox
								aria-label="Select {chat.title}"
								checked={sel}
								disabled={!canLeave(chat)}
								onCheckedChange={(v) => { if (v !== sel) toggleChat(chat.id); }}
							/>
						</Table.Cell>
						<Table.Cell class="min-w-0 whitespace-normal px-2 py-3 align-top">
							<div class="truncate font-medium" title={chat.title}>{chat.title}</div>
							{#if chat.username}
								<div class="truncate text-xs text-muted-foreground" title={`@${chat.username}`}>@{chat.username}</div>
							{/if}
						</Table.Cell>
						<Table.Cell class="hidden whitespace-normal px-2 py-3 align-top text-xs text-muted-foreground sm:table-cell">{chat.type}</Table.Cell>
						<Table.Cell class="hidden whitespace-normal px-2 py-3 align-top text-right text-xs tabular-nums sm:table-cell">
							{chat.members?.toLocaleString() ?? '—'}
						</Table.Cell>
						<Table.Cell class="whitespace-normal p-2 align-top text-right text-xs tabular-nums">{when(chat.lastMessageAt)}</Table.Cell>
						<Table.Cell class="min-w-0 whitespace-normal px-2 py-3 align-top">
							<div class="flex flex-wrap gap-1">
								{#each row.why as reason (reason)}
									<Badge variant="secondary" class="h-auto max-w-full shrink whitespace-normal break-all">{reason}</Badge>
								{/each}
							</div>
						</Table.Cell>
					</Table.Row>
				{:else}
					<Table.Row class="hover:bg-transparent">
						<Table.Cell colspan={6} class="whitespace-normal p-8">
							{#if dialogs.length > 0}
								<div class="flex flex-col items-center gap-2 text-center">
									<SearchXIcon class="size-8 text-muted-foreground" />
									<p class="text-sm font-medium">Nothing matches these filters.</p>
									<p class="text-xs text-muted-foreground">Try clearing the search or the filter choices.</p>
									<Button variant="outline" class="mt-1 h-11 sm:h-9" onclick={clearFilters}>Clear filters</Button>
								</div>
							{:else}
								<p class="text-center text-sm text-muted-foreground">No chats returned.</p>
							{/if}
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</ScrollArea>

	{#if selection.size}
		<div class="sticky bottom-0 -mx-2 border-t border-border bg-card p-2 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
			<Button class="h-11 w-full sm:w-auto" onclick={onReview}>
				Review {selection.size} chats
			</Button>
		</div>
	{/if}
</div>
