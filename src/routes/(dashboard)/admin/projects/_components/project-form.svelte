<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import FileUpload from '#lib/components/shared/file-upload.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { slugField } from '#lib/hooks/slug-field.svelte.js';
	import { PROJECT_CATEGORIES, type Project } from '#lib/schema/projects.js';
	import { PROJECT_IMAGE_BUCKET, UNSORTED_ORDER } from '#lib/supabase/types.js';
	import { errorMessage } from '#lib/utils/error.js';
	import ProjectImagesManager from './project-images-manager.svelte';

	let { project, mode = 'create' }: { project?: Project; mode: 'create' | 'edit' } = $props();

	// Read once: form remounts on navigation, props never change during its lifetime.
	const source = untrack(() => ({ project, mode }));
	const field = slugField({
		initialTitle: source.project?.title ?? '',
		initialSlug: source.project?.slug ?? '',
		locked: source.mode !== 'create'
	});
	let isUploading = $state(false);
	let error = $state('');
	let category = $state<string>(source.project?.category ?? '');
</script>

<div class="mx-auto flex max-w-6xl flex-col gap-8 py-4">
	<div class="flex items-center justify-between">
		<div>
			<h2 class="text-2xl font-bold tracking-tight">
				{mode === 'create' ? 'Create Project' : `Edit ${project?.title ?? ''}`}
			</h2>
			<p class="text-sm text-muted-foreground">
				{mode === 'create' ? 'Add a new portfolio project' : 'Update project details'}
			</p>
		</div>
		<Button variant="outline" href="/admin/projects" class="rounded-none">Back</Button>
	</div>

	<form
		method="POST"
		action={mode === 'edit' ? '?/update' : '?/create'}
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'failure')
					error = errorMessage((result.data as Record<string, unknown>)?.error, 'Failed');
				await update();
			}}
		class="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-3"
	>
		{#if mode === 'edit' && project?.id}
			<input type="hidden" name="id" value={project.id} />
		{/if}

		<div class="flex flex-col gap-6 lg:col-span-2">
			<Card class="rounded-none">
				<CardHeader class="border-b border-border pb-3">
					<CardTitle class="text-base font-semibold">Core Details</CardTitle>
				</CardHeader>
				<CardContent class="flex flex-col gap-6 pt-6">
					<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
						<Field.Field>
							<Field.Label>Title *</Field.Label>
							<Input
								name="title"
								value={field.title}
								oninput={field.handleTitleInput}
								placeholder="My Awesome Project"
								required
								class="rounded-none"
							/>
						</Field.Field>
						<Field.Field>
							<Field.Label class="flex items-center gap-2">
								Slug *
								{#if mode === 'create'}
									<button
										type="button"
										onclick={field.toggleSlugMode}
										class="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
									>
										{field.slugLocked ? 'manual' : 'auto'}
									</button>
								{/if}
							</Field.Label>
							<Input
								name="slug"
								bind:value={field.slug}
								oninput={field.handleSlugInput}
								placeholder="my-awesome-project"
								required
								class="rounded-none font-mono"
							/>
						</Field.Field>
					</div>
					<Field.Field>
						<Field.Label>Description *</Field.Label>
						<Textarea
							name="description"
							value={project?.description ?? ''}
							placeholder="Short description..."
							required
							rows={3}
							class="rounded-none"
						/>
					</Field.Field>
				</CardContent>
			</Card>

			<Card class="rounded-none">
				<CardHeader class="border-b border-border pb-3">
					<CardTitle class="text-base font-semibold">Features & Taxonomy</CardTitle>
				</CardHeader>
				<CardContent class="flex flex-col gap-6 pt-6">
					<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
						<Field.Field>
							<Field.Label>Tags</Field.Label>
							<Input
								name="tags"
								value={project?.tags?.join(', ') ?? ''}
								placeholder="ReactJS, TailwindCSS, Python"
								class="rounded-none"
							/>
							<Field.Description>Separate with commas</Field.Description>
						</Field.Field>
						<Field.Field>
							<Field.Label>Category *</Field.Label>
							<input type="hidden" name="category" value={category} />
							<Select.Root type="single" bind:value={category}>
								<Select.Trigger class="w-full rounded-none" aria-label="Project category">
									<Select.Value placeholder="Select category" />
								</Select.Trigger>
								<Select.Content class="rounded-none">
									<Select.Group>
										{#each PROJECT_CATEGORIES as option (option)}
											<Select.Item value={option} label={option}>{option}</Select.Item>
										{/each}
									</Select.Group>
								</Select.Content>
							</Select.Root>
						</Field.Field>
					</div>
					<Field.Field>
						<Field.Label>Key Features</Field.Label>
						<Textarea
							name="features"
							value={project?.features?.join(', ') ?? ''}
							placeholder="Step-by-step solutions, Interactive UI"
							rows={3}
							class="rounded-none"
						/>
						<Field.Description>Separate with commas</Field.Description>
					</Field.Field>
				</CardContent>
			</Card>
		</div>

		<!-- ui: media + settings -->
		<aside class="flex flex-col gap-6">
			<Card class="rounded-none">
				<CardHeader class="border-b border-border pb-3">
					<CardTitle class="text-base font-semibold">Project Video</CardTitle>
				</CardHeader>
				<CardContent class="pt-4">
					<FileUpload
						kind="video"
						bucket={PROJECT_IMAGE_BUCKET}
						currentUrl={project?.video ?? ''}
						slug={field.slug}
						hiddenName="video"
						accept="video/mp4, video/webm"
						hint="MP4, WebM up to 50MB"
						onUploadStateChange={(v) => (isUploading = v)}
					/>
				</CardContent>
			</Card>
			<Card class="rounded-none">
				<CardHeader class="border-b border-border pb-3">
					<CardTitle class="text-base font-semibold">Project Images</CardTitle>
				</CardHeader>
				<CardContent class="pt-4">
					<ProjectImagesManager
						currentImages={project?.image ?? []}
						slug={field.slug}
						onUploadStateChange={(v) => (isUploading = v)}
					/>
				</CardContent>
			</Card>
			<Card class="rounded-none">
				<CardHeader class="border-b border-border pb-3">
					<CardTitle class="text-base font-semibold">External Resources</CardTitle>
				</CardHeader>
				<CardContent class="flex flex-col gap-6 pt-6">
					<Field.Field>
						<Field.Label>GitHub URL</Field.Label>
						<Input
							name="github"
							type="url"
							value={project?.github ?? ''}
							placeholder="https://github.com/..."
							class="rounded-none"
						/>
						<Field.Description>
							Jika tanpa upload foto, thumbnail GitHub dipakai otomatis.
						</Field.Description>
					</Field.Field>
					<Field.Field>
						<Field.Label>Demo URL</Field.Label>
						<Input
							name="demo"
							type="url"
							value={project?.demo ?? ''}
							placeholder="https://..."
							class="rounded-none"
						/>
					</Field.Field>
				</CardContent>
			</Card>
			<Card class="rounded-none">
				<CardHeader class="border-b border-border pb-3">
					<CardTitle class="text-base font-semibold">Settings</CardTitle>
				</CardHeader>
				<CardContent class="pt-4">
					<Field.Field>
						<Field.Label>Display Order</Field.Label>
						<Input
							name="display_order"
							type="number"
							value={String(project?.display_order ?? UNSORTED_ORDER)}
							class="rounded-none"
						/>
					</Field.Field>
				</CardContent>
			</Card>
		</aside>

		<div class="flex items-center justify-between gap-4 lg:col-span-3">
			{#if error}<p class="text-sm text-danger">{error}</p>{:else}<span></span>{/if}
			<div class="flex gap-2">
				<Button type="button" variant="outline" href="/admin/projects" class="rounded-none">
					Cancel
				</Button>
				<Button type="submit" disabled={isUploading} class="rounded-none">
					{mode === 'create' ? 'Create Project' : 'Save Changes'}
				</Button>
			</div>
		</div>
	</form>
</div>
