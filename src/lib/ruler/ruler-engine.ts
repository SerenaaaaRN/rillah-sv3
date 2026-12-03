import Lenis from 'lenis';

export const lenisRef: { current: Lenis | null } = { current: null };

type FrameFn = (time: number, dt: number) => void;

const subscribers = new Set<FrameFn>();
let raf = 0;
let last = 0;

function loop(time: number) {
	const dt = last ? Math.min((time - last) / 1000, 0.1) : 0.016;
	last = time;
	lenisRef.current?.raf(time);
	for (const fn of subscribers) fn(time, dt);
	raf = requestAnimationFrame(loop);
}

export function subscribeFrame(fn: FrameFn): () => void {
	subscribers.add(fn);
	if (!raf) {
		last = 0;
		raf = requestAnimationFrame(loop);
	}
	return () => {
		subscribers.delete(fn);
		if (subscribers.size === 0 && raf) {
			cancelAnimationFrame(raf);
			raf = 0;
		}
	};
}
