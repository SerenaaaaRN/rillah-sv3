<script lang="ts">
	import type { HTMLFieldsetAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '#lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLFieldsetAttributes> = $props();
</script>

<fieldset
	bind:this={ref}
	data-part="field-set"
	class={cn(
		'flex flex-col gap-6 has-[>[data-part=checkbox-group]]:gap-3 has-[>[data-part=radio-group]]:gap-3',
		className
	)}
	{...restProps}
>
	{@render children?.()}
</fieldset>
