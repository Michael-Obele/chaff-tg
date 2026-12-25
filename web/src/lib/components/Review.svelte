<script lang="ts">
	import type { ChatRecord } from '@core/types';
	import { Button } from '#lib/components/ui/button';
	import { Input } from '#lib/components/ui/input';
	import { Label } from '#lib/components/ui/label';

	let {
		chats,
		onBack,
		onLeave
	}: {
		chats: ChatRecord[];
		onBack: () => void;
		onLeave: () => void;
	} = $props();

	let confirmWord = $state('');
	const ARMED = 'leave';
	const armed = $derived(confirmWord.trim().toLowerCase() === ARMED);
</script>

<div class="flex flex-col gap-4">
	<header>
		<h2 class="text-lg font-semibold">About to leave {chats.length} chats</h2>
		<p class="text-sm text-muted-foreground">
			This is the last look. Read the list, then type <code class="font-mono">{ARMED}</code> to
			authorise it.
		</p>
	</header>

	<ul class="max-h-[50vh] overflow-y-auto rounded-md border border-border bg-card text-sm">
		{#each chats as chat (chat.id)}
			<li class="flex min-h-11 items-center justify-between gap-3 border-b border-border px-3 py-2 last:border-0">
				<span class="min-w-0">
					<span class="block truncate font-medium">{chat.title}</span>
					<span class="text-xs text-muted-foreground">
						{chat.type}{chat.members ? ` · ${chat.members.toLocaleString()} members` : ''}
					</span>
				</span>
				<span class="shrink-0 text-xs tabular-nums text-muted-foreground">
					{chat.id}
				</span>
			</li>
		{/each}
	</ul>

	<div class="flex flex-col gap-2">
		<Label for="confirm">Type "{ARMED}"</Label>
		<Input
			id="confirm"
			bind:value={confirmWord}
			autocomplete="off"
			class="h-11 font-mono"
		/>
	</div>

	<div class="flex flex-wrap gap-3">
		<Button variant="outline" size="lg" class="h-11" onclick={onBack}>Back</Button>
		<Button variant="destructive" size="lg" class="h-11" disabled={!armed} onclick={onLeave}>
			Leave {chats.length} chats
		</Button>
	</div>
</div>
