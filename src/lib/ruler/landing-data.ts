// Section roster for the landing page's scroll ruler. IDs match <section id>.

export const HERO_SECTION_ID = 'intro';

export const RULER_SECTIONS = [
	{ id: 'intro', label: 'INTRO' },
	{ id: 'story', label: 'STORY' },
	{ id: 'about', label: 'ABOUT' },
	{ id: 'skills', label: 'SKILLS' },
	{ id: 'career', label: 'CAREER' },
	{ id: 'education', label: 'EDUCATION' },
	{ id: 'activity', label: 'ACTIVITY' },
	{ id: 'credentials', label: 'CREDENTIALS' },
	{ id: 'comments', label: 'GUESTBOOK' }
] as const;
