<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { heroWordmark } from '#lib/ruler/ruler-shared.js';
	import { cn } from '#lib/utils.js';

	let { text, class: className = '' }: { text: string; class?: string } = $props();

	let rootEl = $state<HTMLElement | undefined>(undefined);
	let letters = $state<HTMLSpanElement[]>([]);

	const chars = $derived(text.split(''));

	const originals = new SvelteMap<HTMLSpanElement, string>();

	const measure = () => {
		if (!rootEl) return;

		const spans = letters.filter((el): el is HTMLSpanElement => el != null);
		if (spans.length === 0) return;

		for (const el of spans) {
			if (!originals.has(el)) originals.set(el, el.style.cssText);
			el.style.transform = '';
			el.style.fontWeight = '';
			el.style.fontStretch = '';
			el.style.width = '';
			el.style.opacity = '';
			el.style.color = '';
		}

		const rects = spans.map((el) => el.getBoundingClientRect());
		const fontPx = parseFloat(getComputedStyle(spans[0]).fontSize) || 0;

		const adv: number[] = [];
		const cum: number[] = [];
		const baseX: number[] = [];
		const baseDocY: number[] = [];
		let total = 0;

		for (let i = 0; i < spans.length; i++) {
			const r = rects[i];
			const a = fontPx > 0 ? r.width / fontPx : 0;
			cum.push(total);
			total += a;
			adv.push(a);
			baseX.push(r.left + r.width / 2);
			baseDocY.push(r.top + r.height / 2 + window.scrollY);
		}

		for (let i = 0; i < spans.length; i++) {
			spans[i].style.width = `${rects[i].width}px`;
		}

		heroWordmark.els = spans;
		heroWordmark.baseX = baseX;
		heroWordmark.baseDocY = baseDocY;
		heroWordmark.metrics = { adv, cum, total };
		heroWordmark.fontPx = fontPx;
		heroWordmark.fontWeight = 750;
		heroWordmark.forming = false;
		heroWordmark.ready = true;
	};

	onMount(() => {
		heroWordmark.ready = false;
		heroWordmark.forming = false;
		heroWordmark.els = [];
		heroWordmark.baseX = [];
		heroWordmark.baseDocY = [];
		heroWordmark.fontPx = 0;
		heroWordmark.fontWeight = 750;
		heroWordmark.metrics = { adv: [], cum: [], total: 0 };

		measure();

		document.fonts?.ready.then(measure).catch(measure);

		const ro = new ResizeObserver(measure);
		if (rootEl) ro.observe(rootEl);

		window.addEventListener('resize', measure);

		return () => {
			heroWordmark.ready = false;
			heroWordmark.forming = false;
			heroWordmark.els = [];
			heroWordmark.baseX = [];
			heroWordmark.baseDocY = [];
			heroWordmark.fontPx = 0;
			heroWordmark.fontWeight = 750;
			heroWordmark.metrics = { adv: [], cum: [], total: 0 };

			for (const el of letters) {
				if (!el) continue;
				el.style.transform = '';
				el.style.fontWeight = '';
				el.style.fontStretch = '';
				el.style.width = '';
				el.style.opacity = '';
				el.style.color = '';
				const original = originals.get(el);
				if (original !== undefined) el.style.cssText = original;
			}
			originals.clear();

			ro.disconnect();
			window.removeEventListener('resize', measure);
		};
	});

	$effect(() => {
		if (!text) return;
		const frame = requestAnimationFrame(measure);
		return () => cancelAnimationFrame(frame);
	});
</script>

<h1
	role="img"
	aria-label={text}
	class={cn('font-display whitespace-pre', className)}
	style="line-height: 1; font-weight: 750; will-change: transform; text-shadow: 0 0 4px var(--background), 0 0 10px var(--background);"
	bind:this={rootEl}
>
	{#each chars as ch, i (i)}
		<span aria-hidden="true" class="inline-block text-center" bind:this={letters[i]}>{ch}</span>
	{/each}
</h1>
