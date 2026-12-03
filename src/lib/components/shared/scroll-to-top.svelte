<script lang="ts">
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { lenisRef } from '#lib/ruler/ruler-engine.js';
	import { cn } from '#lib/utils.js';

	let visible = $state(false);

	const toggle = () => {
		const top = window.scrollY || document.documentElement.scrollTop;
		visible = top > 300;
	};

	onMount(toggle);

	const scrollToTop = () => {
		if (lenisRef.current) {
			lenisRef.current.scrollTo(0);
			return;
		}
		window.scrollTo({ top: 0, behavior: 'smooth' });
	};
</script>

<svelte:window onscroll={toggle} onresize={toggle} />

<Button
	variant="default"
	size="icon"
	onclick={scrollToTop}
	class={cn(
		'fixed right-[76px] bottom-20 z-9999 size-12 rounded-full shadow-lg transition-all duration-300 ease-in-out hover:scale-110',
		visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
	)}
	aria-label="Scroll to top"
>
	<ArrowUp class="size-5" />
</Button>
