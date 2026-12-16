<script lang="ts">
	import CaretDown from 'phosphor-svelte/lib/CaretDown';
	import CaretUp from 'phosphor-svelte/lib/CaretUp';
	import BlurFade from '#lib/components/shared/blur-fade.svelte';
	import * as SectionHeading from '#lib/components/shared/section-heading/index.js';
	import SkillLogo from '#lib/components/shared/skill-logo.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import {
		skills_data,
		skills_data_bottom,
		skills_data_top,
		skillsStats
	} from '#lib/data/skills.js';
	import Marquee from './marquee.svelte';

	let showDetail = $state(false);
</script>

<section id="skills" class="scroll-section">
	<BlurFade delay={0.25} inView>
		<div class="mt-10">
			<div class="mb-6 flex items-start justify-between gap-4">
				<SectionHeading.Root>
					<SectionHeading.Eyebrow>Toolkit</SectionHeading.Eyebrow>
					<SectionHeading.Title>
						Skills<SectionHeading.Accent>& stack</SectionHeading.Accent>
					</SectionHeading.Title>
					<SectionHeading.Description>
						{skillsStats.totalSkills} skills across {skillsStats.totalCategories} categories.
					</SectionHeading.Description>
				</SectionHeading.Root>
				<Button
					variant="outline"
					size="sm"
					onclick={() => (showDetail = !showDetail)}
					class="flex shrink-0 items-center gap-2"
				>
					{#if showDetail}
						<CaretUp class="h-4 w-4" />
						Show Less
					{:else}
						<CaretDown class="h-4 w-4" />
						Show All
					{/if}
				</Button>
			</div>

			<div class="relative mb-8 w-full flex-col">
				<Marquee duration="25s" class="[--gap:2rem] md:[--gap:4rem]">
					{#each skills_data_top as skill (skill.name)}
						<SkillLogo name={skill.name} icon={skill.icon} />
					{/each}
				</Marquee>
				<Marquee reverse duration="25s" class="[--gap:2rem] md:[--gap:4rem]">
					{#each skills_data_bottom as skill (skill.name)}
						<SkillLogo name={skill.name} icon={skill.icon} />
					{/each}
				</Marquee>
			</div>

			{#if showDetail}
				<div
					class="grid animate-fade-in-up grid-cols-1 gap-px border border-border bg-border md:grid-cols-2 lg:grid-cols-3"
				>
					{#each skills_data as category (category.name)}
						<Card class="hover:bg-raised h-full rounded-none border-0 bg-background shadow-none">
							<CardHeader class="p-4 pb-3">
								<CardTitle
									class="flex items-center justify-between gap-2 font-display text-sm font-bold tracking-tight"
								>
									<div class="flex items-center gap-2">
										<category.icon size={20} weight="bold" class="text-foreground/80" />
										{category.name}
									</div>

									<Badge variant="secondary" size="md">{category.skills.length}</Badge>
								</CardTitle>
							</CardHeader>
							<CardContent class="p-4 pt-0">
								<div class="flex flex-wrap gap-1.5">
									{#each category.skills as skill (skill)}
										<Badge variant="secondary" size="md">{skill}</Badge>
									{/each}
								</div>
							</CardContent>
						</Card>
					{/each}
				</div>
			{/if}
		</div>
	</BlurFade>
</section>
