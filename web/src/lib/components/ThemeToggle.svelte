<script lang="ts">
	import { onMount } from 'svelte';
	import { applyTheme, storedTheme, watchSystemTheme, type Theme } from '#lib/theme';
	import { Button } from '#lib/components/ui/button';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import Monitor from '@lucide/svelte/icons/monitor';

	let theme = $state<Theme>(storedTheme());

	const order: Theme[] = ['light', 'dark', 'system'];
	const label = $derived({ light: 'Light', dark: 'Dark', system: 'System' }[theme]);

	function cycle() {
		theme = order[(order.indexOf(theme) + 1) % order.length];
		applyTheme(theme);
	}

	onMount(() => watchSystemTheme());
</script>

<Button
	variant="ghost"
	size="sm"
	class="h-11 gap-1.5 px-2 sm:h-9"
	onclick={cycle}
	title="Theme: {label}"
	aria-label="Theme: {label}"
>
	{#if theme === 'light'}
		<Sun class="size-4" />
	{:else if theme === 'dark'}
		<Moon class="size-4" />
	{:else}
		<Monitor class="size-4" />
	{/if}
	<span class="hidden sm:inline">{label}</span>
</Button>
