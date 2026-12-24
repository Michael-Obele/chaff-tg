<script lang="ts">
	import { filterRecords } from '@core/filters';
	import { SvelteSet } from 'svelte/reactivity';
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
	import { Button } from '#lib/components/ui/button';
	import { Checkbox } from '#lib/components/ui/checkbox';
	import { Switch } from '#lib/components/ui/switch';
	import { Separator } from '#lib/components/ui/separator';
	import { Badge } from '#lib/components/ui/badge';
	import { Input } from '#lib/components/ui/input';
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import SearchXIcon from '@lucide/svelte/icons/search-x';

	let {
		dialogs,
		selection,
		onReview
	}: {
		dialogs: ChatRecord[];
		selection: Set<number>;
		onReview: () => void;
	} = $props();

	// ponytail: counts recomputed per render; fine until dialog lists get huge.
	let filters = $state<WebFilterState>(emptyWebFilters());
	let onlyMatches = $state(true);
	// Keyword applies only on Search/Enter — typing alone must not change results.
	let keyword = $state('');
	let appliedKeyword = $state('');

	function applySearch() {
		appliedKeyword = keyword.trim();
	}
	function clearSearch() {
		keyword = '';
		appliedKeyword = '';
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
		if (!onlyMatches) return dialogs.map((chat) => ({ chat, ok: true, why: [] }));
		// `filterRecords` returns every row with an `ok` flag; accept on `ok`.
		return filterRecords(dialogs, buildFiltersFrom({ ...filters, keyword: appliedKeyword }), new Date());
	});

	const shown = $derived(rows.filter((r) => r.ok));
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
		if (selection.has(id)) selection.delete(id);
		else selection.add(id);
		selection = new SvelteSet(selection);
	}

	function selectAllMatches() {
		selection = new SvelteSet(leaveable.map((r) => r.chat.id));
	}

	function clearSelection() {
		selection = new SvelteSet<number>();
	}

	function clearFilters() {
		filters = emptyWebFilters();
		keyword = '';
		appliedKeyword = '';
		onlyMatches = true;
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

<div class="flex flex-col gap-3">
{#snippet chip(on: boolean, label: string, onclick: () => void, pressedLabel?: string)}
		<button
			type="button"
			aria-pressed={on}
			aria-label={pressedLabel ?? label}
			class="inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none sm:min-h-9 {on
				? 'border-primary bg-primary text-primary-foreground'
				: 'border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground'}"
			{onclick}
		>
			{label}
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
				<label class="sr-only" for="chat-search">Search by title or @username</label>
				<SearchIcon class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
				<input
					id="chat-search"
					type="search"
					autocomplete="off"
					placeholder="Title or @username (comma-separated for OR)"
					bind:value={keyword}
					class="h-11 w-full rounded-md border border-input bg-transparent pr-10 pl-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 md:text-sm [&::-webkit-search-cancel-button]:hidden"
					onkeydown={(e) => { if (e.key === 'Escape') keyword = ''; }}
				/>
				{#if keyword || appliedKeyword}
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
			<label for="matched-only" class="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
				<Switch id="matched-only" bind:checked={onlyMatches} aria-label="Matched only" />
				matched only
			</label>
			{#if keyword.trim() !== appliedKeyword}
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
				<label for="inactive-days" class="text-xs font-medium text-muted-foreground">Inactive at least (days)</label>
				<Input id="inactive-days" type="number" min="0" inputmode="numeric" placeholder="365" class="h-11 w-36 sm:h-9" bind:value={filters.inactiveDays} />
			</div>
			{@render chip(filters.inactiveDays === '365', 'Inactive 1y', () => (filters.inactiveDays = filters.inactiveDays === '365' ? '' : '365'))}
		</div>

		<details>
			<summary class="min-h-11 cursor-pointer text-sm font-medium focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none sm:min-h-9">More filters</summary>
			<div class="mt-3 flex flex-col gap-3">
				<div class="grid gap-2 sm:grid-cols-2">
					<div class="flex flex-col gap-1">
						<label for="any-words" class="text-xs font-medium text-muted-foreground">Any of these words (comma-separated)</label>
						<Input id="any-words" class="h-11 sm:h-9" placeholder="vip, trade" bind:value={filters.any} />
					</div>
					<div class="flex flex-col gap-1">
						<label for="not-words" class="text-xs font-medium text-muted-foreground">None of these words (comma-separated)</label>
						<Input id="not-words" class="h-11 sm:h-9" placeholder="airdrop, promo" bind:value={filters.not} />
					</div>
					<div class="flex flex-col gap-1">
						<label for="title-regex" class="text-xs font-medium text-muted-foreground">Title regex</label>
						<Input id="title-regex" class="h-11 font-mono sm:h-9" placeholder="^Rust" bind:value={filters.regex} aria-invalid={regexError} aria-describedby={regexError ? 'regex-error' : undefined} />
						{#if regexError}
							<p id="regex-error" class="text-xs text-destructive">Invalid regex</p>
						{/if}
					</div>
					<div class="flex flex-col gap-1">
						<label for="limit-results" class="text-xs font-medium text-muted-foreground">Limit results</label>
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
						<label for="members-min" class="text-xs font-medium text-muted-foreground">Members min</label>
						<Input id="members-min" type="number" min="0" inputmode="numeric" class="h-11 w-32 sm:h-9" bind:value={filters.membersMin} />
					</div>
					<div class="flex flex-col gap-1">
						<label for="members-max" class="text-xs font-medium text-muted-foreground">Members max</label>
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

	<div class="max-h-[60vh] overflow-x-hidden overflow-y-auto rounded-md border border-border bg-card">
		<table class="w-full text-left text-sm">
			<thead class="sticky top-0 bg-card text-xs text-muted-foreground">
				<tr>
					<th class="w-10 p-2"><span class="sr-only">Select</span></th>
					<th class="p-2 font-medium">Chat</th>
					<th class="hidden p-2 font-medium sm:table-cell">Type</th>
					<th class="hidden p-2 text-right font-medium sm:table-cell">Members</th>
					<th class="px-2 py-3 text-right font-medium">Last</th>
					<th class="p-2 font-medium">Why</th>
				</tr>
			</thead>
			<tbody>
				{#each shown as row (row.chat.id)}
					{@const chat = row.chat}
					{@const sel = selection.has(chat.id)}
					<tr class="border-t border-border {sel ? 'bg-accent' : 'hover:bg-muted/50'}">
						<td class="px-2 py-3 align-top">
							<Checkbox
								aria-label="Select {chat.title}"
								checked={sel}
								disabled={!canLeave(chat)}
								onCheckedChange={(v) => { if (v !== sel) toggleChat(chat.id); }}
							/>
						</td>
						<td class="min-w-0 px-2 py-3 align-top">
							<div class="font-medium break-words">{chat.title}</div>
							{#if chat.username}
								<div class="text-xs text-muted-foreground">@{chat.username}</div>
							{/if}
						</td>
						<td class="hidden px-2 py-3 align-top text-xs text-muted-foreground sm:table-cell">{chat.type}</td>
						<td class="hidden px-2 py-3 align-top text-right text-xs tabular-nums sm:table-cell">
							{chat.members?.toLocaleString() ?? '—'}
						</td>
						<td class="p-2 align-top text-right text-xs tabular-nums">{when(chat.lastMessageAt)}</td>
						<td class="px-2 py-3 align-top">
							<div class="flex flex-wrap gap-1">
								{#each row.why as reason (reason)}
									<Badge variant="secondary">{reason}</Badge>
								{/each}
							</div>
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="6" class="p-8">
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
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#if selection.size}
		<div class="sticky bottom-0 -mx-2 border-t border-border bg-card p-2 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
			<Button class="h-11 w-full sm:w-auto" onclick={onReview}>
				Review {selection.size} chats
			</Button>
		</div>
	{/if}
</div>
