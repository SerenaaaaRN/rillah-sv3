<script lang="ts">
	import SeoHead from '#lib/components/shared/seo-head.svelte';
	import { careers } from '#lib/data/career.js';
	import { educations } from '#lib/data/education.js';
	import { canonicalUrl, personSchema, webSiteSchema } from '#lib/seo/site.js';
	import About from './_components/about.svelte';
	import Activity from './_components/activity.svelte';
	import Career from './_components/career.svelte';
	import Certification from './_components/certificates/certificates-landing.svelte';
	import Education from './_components/education.svelte';
	import Guestbook from './_components/guestbook/guestbook.svelte';
	import Intro from './_components/intro.svelte';
	import Scrolltelling from './_components/scrolltelling.svelte';
	import Skills from './_components/skills.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<SeoHead
	title="Duhairillah | Software Engineer"
	description="Duhairillah (Rillah) is a software engineer crafting scalable, production-ready systems."
	canonical={canonicalUrl('/')}
	jsonLd={[personSchema(), webSiteSchema()]}
/>

<main>
	<Intro />
	<Scrolltelling />
	<About />
	<Skills />
	<Career {careers} />
	<Education {educations} />
	<Activity github={data.github} />
	<Certification certifications={data.certifications} />
	<Guestbook entries={data.guestbook} />
</main>
