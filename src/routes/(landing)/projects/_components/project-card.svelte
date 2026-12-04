<script lang="ts">
	import GitBranch from 'phosphor-svelte/lib/GitBranch';
	import Globe from 'phosphor-svelte/lib/Globe';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { ProjectCard } from '#lib/schema/projects.js';

	let { project, index = 0 }: { project: ProjectCard; index?: number } = $props();
	const isLead = $derived(index === 0);

	const video = $derived(project.video);
	const isValidUrl = (url: string) => url !== '' && (url.startsWith('/') || url.startsWith('http'));

	const hasVideo = $derived(isValidUrl(video));
	const thumbnail = $derived(project.images[0] ?? project.image ?? '');
	const hasImage = $derived(isValidUrl(thumbnail) && thumbnail !== '/no-image.jpg');

	const visibleTags = $derived(project.tags.slice(0, 3));
	const hiddenTagCount = $derived(Math.max(0, project.tags.length - 3));
</script>

<Card.Root
	class="group flex h-full flex-col overflow-hidden transition-colors hover:border-foreground/20"
>
	<a
		href="/projects/{project.slug || project.id}"
		data-sveltekit-preload-code="viewport"
		data-sveltekit-preload-data="hover"
		class="block overflow-hidden"
	>
		<div class="relative h-44 w-full overflow-hidden bg-muted">
			{#if hasVideo}
				<video
					src={video}
					autoplay
					muted
					loop
					playsinline
					preload="metadata"
					poster={hasImage ? thumbnail : undefined}
					class="h-full w-full object-cover"
				></video>
			{:else if hasImage}
				<img
					src={thumbnail}
					alt={project.title}
					loading={isLead ? 'eager' : 'lazy'}
					decoding="async"
					fetchpriority={isLead ? 'high' : 'auto'}
					class="h-full w-full object-cover"
				/>
			{/if}
		</div>

		<Card.Header class="space-y-1.5 p-4 pb-2">
			<Card.Title
				class="line-clamp-2 font-display text-base font-bold tracking-tight transition-colors group-hover:text-primary sm:text-lg"
			>
				{project.title || 'Untitled'}
			</Card.Title>
			<p
				class="line-clamp-2 font-sans text-xs leading-snug text-pretty text-muted-foreground sm:text-sm"
			>
				{project.description}
			</p>
		</Card.Header>

		{#if project.category || project.tags.length > 0}
			<Card.Content class="px-4 pt-0 pb-2">
				<ul class="flex flex-wrap gap-1.5">
					{#if project.category}
						<li>
							<Badge variant="secondary" class="rounded-none">{project.category}</Badge>
						</li>
					{/if}
					{#each visibleTags as tag, idx (tag + idx)}
						<li>
							<Badge variant="outline">{tag}</Badge>
						</li>
					{/each}
					{#if hiddenTagCount > 0}
						<li>
							<Badge variant="outline">+{hiddenTagCount}</Badge>
						</li>
					{/if}
				</ul>
			</Card.Content>
		{/if}
	</a>

	<Card.Footer class="gap-2">
		{#if project.url}
			<Button
				href={project.url}
				target="_blank"
				size="sm"
				variant="secondary"
				class="h-8 gap-1.5 rounded-none hover:bg-primary hover:text-primary-foreground"
			>
				<Globe class="size-3.5" />
				<span class="font-mono text-[11px] font-medium tracking-wider uppercase">Website</span>
			</Button>
		{/if}
		{#if project.source_code}
			<Button
				href={project.source_code}
				target="_blank"
				size="sm"
				variant="outline"
				class="h-8 gap-1.5 rounded-none hover:bg-primary/10"
			>
				<GitBranch class="size-3.5" />
				<span class="font-mono text-[11px] font-medium tracking-wider uppercase">Source</span>
			</Button>
		{/if}
	</Card.Footer>
</Card.Root>
