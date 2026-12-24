<script lang="ts">
	import type { LeaveResult } from '#lib/session.svelte';
	import { Button } from '#lib/components/ui/button';
	import { Badge } from '#lib/components/ui/badge';

	let { results, onDone }: { results: LeaveResult[]; onDone: () => void } = $props();

	const left = $derived(results.filter((r) => r.ok).length);
	const failed = $derived(results.filter((r) => !r.ok));
</script>

<div class="flex flex-col gap-4">
	<header>
		<h2 class="text-lg font-semibold">
			Left {left} of {results.length}
		</h2>
		{#if failed.length}
			<p class="text-sm text-destructive">
				{failed.length} failed. The first error is usually the reason for the rest — a flood wait
				stops the run.
			</p>
		{:else}
			<p class="text-sm text-muted-foreground">Everything in the plan was left.</p>
		{/if}
	</header>

	<ul class="max-h-[50vh] overflow-y-auto rounded-md border border-border bg-card text-sm">
		{#each results as r (r.chat.id)}
			<li class="flex min-h-11 items-start justify-between gap-3 border-b border-border px-3 py-2 last:border-0">
				<span class="min-w-0">
					<span class="block truncate font-medium">{r.chat.title}</span>
					{#if r.error}
						<span class="text-xs text-destructive">{r.error}</span>
					{/if}
				</span>
				<Badge variant={r.ok ? 'secondary' : 'destructive'} class="shrink-0">
					{r.ok ? 'left' : 'failed'}
				</Badge>
			</li>
		{/each}
	</ul>

	<Button class="h-11 self-start" onclick={onDone}>
		Back to the list
	</Button>
</div>
