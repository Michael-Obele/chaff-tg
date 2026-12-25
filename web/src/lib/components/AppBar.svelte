<script lang="ts">
	import type { Snippet } from 'svelte';
	import Brush from '@lucide/svelte/icons/brush';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';

	let { account }: { account?: Snippet } = $props();
</script>

<div class="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
	<div class="mx-auto flex h-14 max-w-4xl items-center justify-between gap-2 px-4 sm:px-6">
		<div class="flex min-w-0 items-center gap-2.5">
			<span class="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
				<Brush class="size-4" />
			</span>
			<h1 class="text-base font-semibold tracking-tight">chaff</h1>
		</div>
		<div class="flex min-w-0 items-center gap-1 sm:gap-2">
			{#if account}
				{@render account()}
			{/if}
			<ThemeToggle />
		</div>
	</div>
</div>
