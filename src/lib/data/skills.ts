import Brain from 'phosphor-svelte/lib/Brain';
import Code from 'phosphor-svelte/lib/Code';
import Database from 'phosphor-svelte/lib/Database';
import Monitor from 'phosphor-svelte/lib/Monitor';
import Robot from 'phosphor-svelte/lib/Robot';
import {
	siBun,
	siClaudecode,
	siCloudflareworkers,
	siCursor,
	siDrizzle,
	siFastapi,
	siGradio,
	siKeras,
	siMysql,
	siNextdotjs,
	siOpencode,
	siPandas,
	siPostgresql,
	siPython,
	siPytorch,
	siReact,
	siRust,
	siScikitlearn,
	siSupabase,
	siSvelte,
	siTailwindcss,
	siTensorflow,
	siTypescript,
	type SimpleIcon
} from 'simple-icons';
import type { Component } from 'svelte';

export interface SkillCategory {
	name: string;
	skills: string[];
	icon: Component;
}

export const skills_data: SkillCategory[] = [
	{
		name: 'Programming Languages',
		skills: ['Python', 'TypeScript', 'Java', 'Rust'],
		icon: Code
	},
	{
		name: 'Data Science',
		skills: ['Pandas', 'Scikit-learn', 'Seaborn', 'PyTorch', 'Keras', 'Gradio'],
		icon: Brain
	},
	{
		name: 'Web Development',
		skills: ['ReactJS', 'NextJS', 'SvelteKit', 'Tailwind CSS', 'ElysiaJS', 'FastAPI'],
		icon: Monitor
	},
	{
		name: 'Databases',
		skills: ['PostgreSQL', 'MySQL', 'Supabase', 'Drizzle ORM', 'SQLAlchemy'],
		icon: Database
	},

	{
		name: 'AI Tools',
		skills: ['OpenCode', 'Antigravity', 'Claude Code', 'Cursor'],
		icon: Robot
	}
];

export interface SkillLogo {
	name: string;
	icon: SimpleIcon;
}

export const skills_data_top: SkillLogo[] = [
	{ name: 'Python', icon: siPython },
	{ name: 'TypeScript', icon: siTypescript },
	{ name: 'Rust', icon: siRust },
	{ name: 'ReactJS', icon: siReact },
	{ name: 'NextJS', icon: siNextdotjs },
	{ name: 'SvelteKit', icon: siSvelte },
	{ name: 'Tailwind CSS', icon: siTailwindcss },
	{ name: 'FastAPI', icon: siFastapi },
	{ name: 'Cloudflare', icon: siCloudflareworkers },
	{ name: 'Bun', icon: siBun },
	{ name: 'ClaudeCode', icon: siClaudecode },
	{ name: 'Cursor', icon: siCursor }
];

export const skills_data_bottom: SkillLogo[] = [
	{ name: 'PostgreSQL', icon: siPostgresql },
	{ name: 'MySQL', icon: siMysql },
	{ name: 'Supabase', icon: siSupabase },
	{ name: 'Drizzle ORM', icon: siDrizzle },
	{ name: 'Tensorflow', icon: siTensorflow },
	{ name: 'Pandas', icon: siPandas },
	{ name: 'PyTorch', icon: siPytorch },
	{ name: 'Scikit-learn', icon: siScikitlearn },
	{ name: 'Keras', icon: siKeras },
	{ name: 'Gradio', icon: siGradio },
	{ name: 'OpenCode', icon: siOpencode }
];

export const getAllSkills = (): string[] => {
	return skills_data.reduce((acc, category) => {
		return [...acc, ...category.skills];
	}, [] as string[]);
};

export const getSkillsByCategory = (categoryName: string): string[] => {
	const category = skills_data.find((cat) => cat.name === categoryName);
	return category ? category.skills : [];
};

export const searchSkills = (query: string): string[] => {
	const allSkills = getAllSkills();
	return allSkills.filter((skill) => skill.toLowerCase().includes(query.toLowerCase()));
};

export const getRandomSkills = (count: number): string[] => {
	const allSkills = getAllSkills();
	const shuffled = [...allSkills].sort(() => 0.5 - Math.random());
	return shuffled.slice(0, count);
};

export const skillsStats = {
	totalSkills: getAllSkills().length,
	totalCategories: skills_data.length,
	averageSkillsPerCategory: Math.round(getAllSkills().length / skills_data.length),
	categoryWithMostSkills: skills_data.reduce((prev, current) =>
		prev.skills.length > current.skills.length ? prev : current
	).name,
	categoryWithLeastSkills: skills_data.reduce((prev, current) =>
		prev.skills.length < current.skills.length ? prev : current
	).name
};
