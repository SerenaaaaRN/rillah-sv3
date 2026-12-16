<script lang="ts">
	import type { SimpleIcon } from 'simple-icons';
	import { cn } from '#lib/utils.js';

	let {
		name,
		icon
	}: {
		name: string;
		icon: SimpleIcon;
	} = $props();

	const isBlack = $derived(icon.hex.toLowerCase() === '000000');
</script>

<span class="inline-flex shrink-0 items-center gap-2 text-sm text-foreground">
	<svg
		viewBox="0 0 24 24"
		class={cn('size-4 shrink-0 md:size-6', isBlack && 'dark:invert')}
		aria-hidden="true"
		focusable="false"
	>
		<path d={icon.path} fill={'#' + icon.hex} />
	</svg>
	<span>{name}</span>
</span>
