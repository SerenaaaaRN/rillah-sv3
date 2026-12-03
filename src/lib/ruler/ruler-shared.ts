// Shared vocabulary for the scroll ruler instrument.
// Ported from ArtCraft's ruler-shared.ts (storytold/artcraft-services).

/** Height of the sticky nav. The needle travels over [NAV_H, viewport bottom]. */
export const NAV_H = 48;

export type RulerMode = 'full' | 'static';
export type RulerSide = 'left' | 'right';

export type MeasuredSection = {
	id: string;
	label: string;
	index: number;
	anchor: number;
	bottom: number;
	isHero: boolean;
};

export type WordMetrics = {
	adv: number[];
	cum: number[];
	total: number;
};

export type Pose = {
	x: number;
	y: number;
	rot: number;
	scale: number;
	alpha: number;
};

/** Zoom morph state: 0 = 1:1 instrument, 1 = compressed full-page map. */
export const rulerZoom = { target: 0, p: 0, dragging: false };

/** The hero wordmark's letter roster, published by HeroWordmark. */
export const heroWordmark: {
	ready: boolean;
	forming: boolean;
	els: HTMLSpanElement[];
	baseX: number[];
	baseDocY: number[];
	fontPx: number;
	metrics: WordMetrics;
} = {
	ready: false,
	forming: false,
	els: [],
	baseX: [],
	baseDocY: [],
	fontPx: 0,
	metrics: { adv: [], cum: [], total: 0 }
};

/** Screen-space y-spans occupied by settled riding words. */
export const railOccupancy: { spans: { top: number; bottom: number; k: number }[] } = {
	spans: []
};

/** progress p maps onto [NAV_H + pad, vh - pad] in both 1:1 and map states. */
export function rulerMap(vh: number, pad: number) {
	const base = NAV_H + pad;
	return {
		base,
		span: Math.max(1, vh - NAV_H - 2 * pad),
		drift: (p: number) => base - p * (NAV_H + 2 * pad)
	};
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInOutCubic = (t: number) =>
	t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** Frost feather: full strength from the outer edge, power-curve falloff inward. */
export function frostMask(side: RulerSide, solid: number, gamma: number): string {
	const dir = side === 'right' ? 'to left' : 'to right';
	const stops = [`black ${solid.toFixed(0)}%`];
	const steps = 8;
	for (let k = 1; k < steps; k++) {
		const x = k / steps;
		const a = Math.pow(1 - x, gamma);
		const pos = solid + x * (100 - solid);
		stops.push(`rgba(0,0,0,${a.toFixed(3)}) ${pos.toFixed(1)}%`);
	}
	stops.push('transparent 100%');
	return `linear-gradient(${dir}, ${stops.join(', ')})`;
}

/** Measure per-letter advances with a hidden probe in the display face. */
export function measureLabels(labels: string[]): Record<string, WordMetrics> {
	const probe = document.createElement('div');
	probe.className = 'font-display';
	probe.style.cssText =
		'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;font-size:100px;line-height:1;';
	document.body.appendChild(probe);

	const out: Record<string, WordMetrics> = {};
	for (const label of labels) {
		probe.textContent = '';
		const spans = label.split('').map((ch) => {
			const span = document.createElement('span');
			span.textContent = ch;
			probe.appendChild(span);
			return span;
		});
		const adv = spans.map((sp) => sp.getBoundingClientRect().width / 100);
		const cum: number[] = [];
		let total = 0;
		for (const a of adv) {
			cum.push(total);
			total += a;
		}
		out[label] = { adv, cum, total };
	}
	probe.remove();
	return out;
}
