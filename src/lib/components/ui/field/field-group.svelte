<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '#lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
	bind:this={ref}
	data-part="field-group"
	class={cn(
		'group/field-group @container/field-group flex w-full flex-col gap-7 data-[part=checkbox-group]:gap-3 *:data-[part=field-group]:gap-4',
		className
	)}
	{...restProps}
>
	{@render children?.()}
</div>
