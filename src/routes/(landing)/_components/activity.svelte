<script lang="ts">
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { GithubCalendar } from '#lib/data/github.js';
	import Contribution from './contribution/contribution.svelte';

	let { github }: { github: Promise<GithubCalendar | null> } = $props();
</script>

<section id="activity" class="scroll-section">
	{#await github}
		<div class="mt-10 space-y-3">
			<Skeleton class="h-6 w-40" />
			<Skeleton class="h-32 w-full" />
		</div>
	{:then result}
		{#if result}
			<Contribution github={result} />
		{:else}
			<div class="mt-10 rounded-none border border-dashed p-6 text-sm text-muted-foreground">
				<p>GitHub contributions unavailable — showing portfolio without activity graph.</p>
			</div>
		{/if}
	{:catch}
		<div class="mt-10 rounded-none border border-dashed p-6 text-sm text-muted-foreground">
			GitHub contributions unavailable.
		</div>
	{/await}
</section>
