<script lang="ts">
	import { onMount } from 'svelte';
	import { lenisRef, subscribeFrame } from '#lib/ruler/ruler-engine.js';
	import {
		clamp01,
		easeInOutCubic,
		easeOutExpo,
		heroWordmark,
		measureLabels,
		NAV_H,
		railOccupancy,
		rulerMap,
		rulerZoom,
		type MeasuredSection,
		type Pose,
		type RulerMode,
		type RulerSide,
		type WordMetrics
	} from '#lib/ruler/ruler-shared.js';
	import { rulerLayout, rulerLook, rulerMotion } from '#lib/ruler/ruler-tunables.js';

	type Props = {
		mode: RulerMode | null;
		side: RulerSide;
		sections: MeasuredSection[];
		geom: { docH: number; vh: number; vw: number };
	};

	let { mode, side, sections, geom }: Props = $props();

	type WordRefs = { letters: HTMLSpanElement[]; hit: HTMLAnchorElement | null };
	const wordRefs: WordRefs[] = [];

	const DISPLAY_WEIGHT = 620;

	let metrics = $state<Record<string, WordMetrics> | null>(null);
	let topPoolEl = $state<HTMLDivElement | undefined>(undefined);
	let bottomPoolEl = $state<HTMLDivElement | undefined>(undefined);

	let hoverWi = -1;
	let hoverK = new Float32Array(0);
	let pressUntil = new Float32Array(0);
	const fs = {
		lastY: 0,
		vel: 0,
		snapSince: null as number | null,
		snapping: false,
		armed: true,
		jumping: false
	};

	const labelsKey = $derived(sections.map((s) => s.label).join('|'));

	$effect(() => {
		hoverK = new Float32Array(sections.length);
		pressUntil = new Float32Array(sections.length);
	});

	$effect(() => {
		if (mode !== 'full' || !labelsKey) return;
		let cancelled = false;
		const run = () => {
			if (cancelled) return;
			metrics = measureLabels(sections.map((s) => s.label));
		};
		const ready = document.fonts?.ready;
		if (ready) ready.then(run).catch(run);
		else run();
		return () => {
			cancelled = true;
		};
	});

	$effect(() => () => {
		for (const el of heroWordmark.els) {
			el.style.transform = '';
			el.style.fontWeight = '';
			el.style.opacity = '1';
			el.style.color = '';
		}
	});

	const tick = (_time: number, dt: number) => {
		if (mode !== 'full' || !metrics || !sections.length || !geom.docH) return;
		const lay = rulerLayout;
		const mt = rulerMotion;
		const lk = rulerLook;
		const { docH, vh, vw } = geom;

		const scrollY = window.scrollY;
		const maxScroll = Math.max(1, docH - vh);
		const progress = clamp01(scrollY / maxScroll);
		const map = rulerMap(vh, lay.edgePad);
		const drift = map.drift(progress);

		const raw = (scrollY - fs.lastY) / dt;
		fs.lastY = scrollY;
		fs.vel += (raw - fs.vel) * (1 - Math.exp(-6 * dt));

		const T = (lay.thresholdPct / 100) * vh;
		const yTopLine = NAV_H + lay.topPad;
		const yQueueLine = vh - lay.queuePad;
		const hp = lay.headingPx;
		const rs = lay.ridingPx / hp;
		const qs = lay.queuePx / hp;
		const inwardSign = side === 'right' ? -1 : 1;
		const railCenterX = side === 'right' ? vw - lay.railW / 2 : lay.railW / 2;
		const zoomE = easeInOutCubic(rulerZoom.p);

		const phases = sections.map((s, wi) => {
			const m = s.isHero && heroWordmark.ready ? heroWordmark.metrics : metrics?.[s.label];
			const rideLen = (m?.total ?? 0) * hp * rs;
			const v = s.anchor - scrollY + drift;
			let flipP: number;
			let detachP = 0;
			let scrollFlip: { start: number; end: number } | null = null;
			if (wi === 0 && !s.isHero) {
				flipP = 1;
				detachP = 1;
			} else if (s.isHero) {
				detachP = 1;
				const wordTop = heroWordmark.ready
					? Math.min(...heroWordmark.baseDocY) - heroWordmark.fontPx * 0.5
					: 0;
				const start = Math.max(0, wordTop - NAV_H - mt.heroLead);
				const zone = Math.max(1, mt.heroZone);
				flipP = clamp01((scrollY - start) / zone);
				scrollFlip = { start, end: start + zone };
			} else {
				flipP = clamp01((T + mt.flipZone - v) / mt.flipZone);
				if (s.anchor - maxScroll > T) {
					const endStart = Math.min(s.bottom - vh, maxScroll - 24);
					const zone = Math.max(24, maxScroll - endStart);
					flipP = Math.max(flipP, clamp01((scrollY - endStart) / zone));
					scrollFlip = { start: endStart, end: maxScroll };
				}
			}
			return { v, rideLen, flipP, scrollFlip, detachP, yq: yQueueLine };
		});

		{
			let below = 0;
			for (let wi = sections.length - 1; wi >= 0; wi--) {
				if (sections[wi].isHero || wi === 0) continue;
				const ph = phases[wi];
				ph.yq = yQueueLine - lay.queueSlot * below;
				ph.detachP = clamp01((ph.yq + mt.detachZone - (ph.v + ph.rideLen)) / mt.detachZone);
				below += 1 - ph.detachP;
			}
		}

		railOccupancy.spans.length = 0;
		let stackedCount = 0;
		let flipShift = 0;
		for (const p of phases) {
			if (p.flipP >= 1) stackedCount++;
			else if (p.flipP > 0) flipShift += p.flipP;
		}

		let topK = 0;
		let botK = 0;
		for (let wi = 0; wi < phases.length; wi++) {
			if (phases[wi].flipP > topK) topK = phases[wi].flipP;
			if (!sections[wi].isHero) {
				const q = 1 - phases[wi].detachP;
				if (q > botK) botK = q;
			}
		}
		if (topPoolEl) topPoolEl.style.opacity = String(lk.poolAlpha * topK);
		if (bottomPoolEl) bottomPoolEl.style.opacity = String(lk.poolAlpha * botK);

		const horizPose = (
			m: WordMetrics,
			i: number,
			yLine: number,
			s: number,
			alpha: number
		): Pose => {
			const along = (m.cum[i] + m.adv[i] / 2) * hp * s;
			const inward =
				lay.railW + lay.textPad + (side === 'right' ? m.total * hp * s - along : along);
			return {
				x: side === 'right' ? vw - inward : inward,
				y: yLine,
				rot: 0,
				scale: s,
				alpha
			};
		};

		const ridePose = (m: WordMetrics, i: number, top: number): Pose => ({
			x: railCenterX,
			y: top + (m.total - m.cum[i] - m.adv[i] / 2) * hp * rs,
			rot: -90,
			scale: rs,
			alpha: lk.queueAlpha
		});

		for (let wi = 0; wi < sections.length; wi++) {
			const s = sections[wi];
			const heroDrive = s.isHero && heroWordmark.ready;
			const m = heroDrive ? heroWordmark.metrics : metrics?.[s.label];
			const refs = wordRefs[wi];
			if (!m || !refs || (s.isHero && !heroDrive)) continue;
			if (s.isHero && heroWordmark.forming) continue;
			const { v, rideLen, flipP, detachP, yq } = phases[wi];
			const n = m.adv.length;

			const heroBase = (i: number): Pose => ({
				x: heroWordmark.baseX[i],
				y: heroWordmark.baseDocY[i] - scrollY,
				rot: 0,
				scale: heroWordmark.fontPx / hp,
				alpha: 1
			});

			let p: number;
			let from: (i: number) => Pose;
			let to: (i: number) => Pose;
			let reverseStagger = false;

			if (flipP > 0) {
				p = flipP;
				reverseStagger = true;
				from = heroDrive ? heroBase : (i) => ridePose(m, i, v);
				if (flipP >= 1) {
					const demote = wi === stackedCount - 1 ? flipShift : 1;
					const y = yTopLine + wi * lay.queueSlot + lay.currentGap * (1 - demote);
					const scale = 1 - (1 - qs) * demote;
					const alpha = 1 - (1 - lk.queueAlpha) * demote;
					to = (i) => horizPose(m, i, y, scale, alpha);
				} else {
					to = (i) => horizPose(m, i, yTopLine + wi * lay.queueSlot + lay.currentGap, 1, 1);
				}
			} else if (detachP < 1) {
				p = detachP;
				reverseStagger = true;
				const vForm = yq - rideLen;
				to = (i) => ridePose(m, i, vForm);
				from = (i) => horizPose(m, i, yq, qs, lk.queueAlpha);
			} else {
				p = 1;
				from = to = heroDrive ? heroBase : (i) => ridePose(m, i, v);
			}

			const sf = mt.stagger;
			const span = 1 + (n - 1) * sf;
			const mapY = map.base + ((s.isHero ? 0 : s.anchor) / docH) * map.span;
			const letterEls = heroDrive ? heroWordmark.els : refs.letters;
			const scaleFix = heroDrive ? hp / heroWordmark.fontPx : 1;
			const wz = heroDrive ? zoomE * Math.min(1, flipP) : zoomE;

			const hk = (hoverK[wi] +=
				((hoverWi === wi ? 1 : 0) - hoverK[wi]) * (1 - Math.exp(-dt / 0.08)));
			const pk = clamp01((pressUntil[wi] - performance.now()) / 350);
			let minX = Infinity;
			let maxX = -Infinity;
			let minY = Infinity;
			let maxY = -Infinity;
			let maxAlpha = 0;

			for (let i = 0; i < n; i++) {
				const el = letterEls[i];
				if (!el) continue;
				const si = reverseStagger ? n - 1 - i : i;
				const pi = clamp01(p * span - si * sf);
				const e = easeInOutCubic(pi);
				const a = from(i);
				const b = to(i);
				const cx = (a.x + b.x) / 2 + inwardSign * mt.arc;
				const cy = (a.y + b.y) / 2;
				const u = 1 - e;
				let x = u * u * a.x + 2 * u * e * cx + e * e * b.x;
				let y = u * u * a.y + 2 * u * e * cy + e * e * b.y;
				let rot = a.rot + (b.rot - a.rot) * e;
				let scale = a.scale + (b.scale - a.scale) * e;
				let alpha = a.alpha + (b.alpha - a.alpha) * e;

				if (wz > 0) {
					const mp = horizPose(m, i, mapY, qs, lk.mapAlpha);
					x += (mp.x - x) * wz;
					y += (mp.y - y) * wz;
					rot *= 1 - wz;
					scale += (mp.scale - scale) * wz;
					alpha += (mp.alpha - alpha) * wz;
				}

				if (heroDrive) {
					el.style.transform = `translate3d(${x - heroWordmark.baseX[i]}px, ${
						y - (heroWordmark.baseDocY[i] - scrollY)
					}px, 0) rotate(${rot}deg) scale(${scale * scaleFix})`;
					const wp = flipP > 0 ? e : 0;
					const w0 = heroWordmark.fontWeight;
					el.style.fontWeight = String(Math.round(w0 - (w0 - DISPLAY_WEIGHT) * wp));
				} else {
					el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${rot}deg) scale(${scale})`;
				}

				el.style.opacity = '1';
				const aEff = alpha + (1 - alpha) * hk;
				const baseCol =
					aEff >= 0.995
						? 'var(--foreground)'
						: `color-mix(in srgb, var(--foreground) ${(clamp01(aEff) * 100).toFixed(1)}%, var(--background))`;
				el.style.color =
					pk > 0.01
						? `color-mix(in srgb, var(--brand-ink) ${(pk * 70).toFixed(0)}%, ${baseCol})`
						: baseCol;

				if (alpha > maxAlpha) maxAlpha = alpha;
				const wHalf = (m.adv[i] * hp * scale) / 2 + 2;
				const hHalf = (hp * scale) / 2 + 2;
				const vertical = Math.abs(rot) > 45;
				const xHalf = vertical ? hHalf : wHalf;
				const yHalf = vertical ? wHalf : hHalf;
				if (x - xHalf < minX) minX = x - xHalf;
				if (x + xHalf > maxX) maxX = x + xHalf;
				if (y - yHalf < minY) minY = y - yHalf;
				if (y + yHalf > maxY) maxY = y + yHalf;
			}

			const onRail = s.isHero ? 0 : detachP * (1 - flipP);
			if (onRail > 0.02) {
				railOccupancy.spans.push({ top: v, bottom: v + rideLen, k: onRail });
			}

			if (refs.hit && Number.isFinite(minX)) {
				refs.hit.style.left = `${minX - 2}px`;
				refs.hit.style.top = `${minY - 2}px`;
				refs.hit.style.width = `${maxX - minX + 4}px`;
				refs.hit.style.height = `${maxY - minY + 4}px`;
				refs.hit.style.pointerEvents =
					maxAlpha > 0.05 && (!s.isHero || flipP > 0.05) ? 'auto' : 'none';
			}
		}

		const lenis = lenisRef.current;
		const now = performance.now();
		const midIdx = phases.findIndex((ph) => ph.flipP > 0.04 && ph.flipP < 0.96);
		if (rulerZoom.dragging) fs.armed = true;
		if (fs.snapping) {
			if (midIdx < 0) fs.snapping = false;
		} else if (
			midIdx >= 0 &&
			fs.armed &&
			!fs.jumping &&
			Math.abs(fs.vel) < 30 &&
			lenis &&
			!rulerZoom.dragging &&
			rulerZoom.p < 0.3
		) {
			if (fs.snapSince === null) {
				fs.snapSince = now;
			} else if (now - fs.snapSince > mt.snapDelay) {
				const ph = phases[midIdx];
				const sMid = sections[midIdx];
				let raw: number;
				if (ph.scrollFlip) {
					raw = ph.flipP >= 0.5 ? ph.scrollFlip.end + 4 : ph.scrollFlip.start - 4;
				} else {
					const vTarget = ph.flipP >= 0.5 ? T - 4 : T + mt.flipZone + 4;
					raw = sMid.anchor + drift - vTarget;
				}
				const boundsFor = (sec: MeasuredSection, p: (typeof phases)[number]) => {
					const yFlipTh = sec.anchor + drift - T - 0.04 * mt.flipZone;
					const yUnflipTh = sec.anchor + drift - T - 0.96 * mt.flipZone;
					if (!p.scrollFlip) return { yFlip: yFlipTh, yUnflip: yUnflipTh };
					const size = p.scrollFlip.end - p.scrollFlip.start;
					const yFlipSf = p.scrollFlip.start + 0.96 * size;
					const yUnflipSf = p.scrollFlip.start + 0.04 * size;
					if (sec.isHero) return { yFlip: yFlipSf, yUnflip: yUnflipSf };
					return {
						yFlip: Math.min(yFlipTh, yFlipSf),
						yUnflip: Math.min(yUnflipTh, yUnflipSf)
					};
				};
				let adj = raw;
				for (let wj = 0; wj < phases.length; wj++) {
					if (wj === midIdx) continue;
					const bw = boundsFor(sections[wj], phases[wj]);
					if (phases[wj].flipP >= 0.96) adj = Math.max(adj, bw.yFlip + 2);
					else if (phases[wj].flipP <= 0.04) adj = Math.min(adj, bw.yUnflip - 2);
				}
				const bm = boundsFor(sMid, ph);
				const midOk = ph.flipP >= 0.5 ? adj >= bm.yFlip : adj <= bm.yUnflip;
				const target = Math.max(0, Math.min(maxScroll, midOk ? adj : raw));
				fs.snapping = true;
				fs.armed = false;
				fs.snapSince = null;
				lenis.scrollTo(target, {
					duration: mt.snapDur,
					easing: easeInOutCubic,
					onComplete: () => {
						fs.snapping = false;
					}
				});
			}
		} else {
			fs.snapSince = null;
		}
	};

	const jump = (s: MeasuredSection, wi: number) => (event: MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
		pressUntil[wi] = performance.now() + 350;
		fs.armed = false;
		fs.jumping = true;
		const lenis = lenisRef.current;
		const el = document.getElementById(s.id);
		const target = s.isHero
			? 0
			: el
				? el.getBoundingClientRect().top + window.scrollY - NAV_H
				: s.anchor - NAV_H;
		if (lenis) {
			lenis.scrollTo(target, {
				duration: rulerMotion.jumpDur,
				easing: easeOutExpo,
				onComplete: () => {
					fs.jumping = false;
				}
			});
		} else {
			window.scrollTo({ top: target });
			fs.jumping = false;
		}
	};

	const rearm = () => {
		fs.armed = true;
	};

	const poolMask = (cornerY: string) =>
		`radial-gradient(100% 100% at 100% ${cornerY}, black 38%, rgba(0,0,0,0.82) 56%, rgba(0,0,0,0.48) 72%, rgba(0,0,0,0.2) 86%, rgba(0,0,0,0.05) 94%, transparent 97%)`;

	const getWordRefs = (wi: number): WordRefs => (wordRefs[wi] ??= { letters: [], hit: null });

	onMount(() => {
		window.addEventListener('wheel', rearm, { passive: true });
		window.addEventListener('touchmove', rearm, { passive: true });
		window.addEventListener('keydown', rearm);
		const unsubscribe = subscribeFrame(tick);
		return () => {
			window.removeEventListener('wheel', rearm);
			window.removeEventListener('touchmove', rearm);
			window.removeEventListener('keydown', rearm);
			unsubscribe();
		};
	});
</script>

{#if sections.length}
	{#if mode === 'static'}
		<nav
			aria-label="Section navigation"
			class="pointer-events-auto fixed right-18 bottom-9 z-40 text-right"
		>
			<ul class="flex flex-col gap-1.5">
				{#each sections as s (s.id)}
					<li>
						<a
							href="#{s.id}"
							class="font-display text-foreground hover:text-brand-ink"
							style:font-size="{rulerLayout.queuePx + 2}px"
						>
							{s.label}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	{:else if metrics}
		{@const n = sections.length}
		{@const poolW =
			Math.max(
				260,
				...sections.map((s) => (metrics?.[s.label]?.total ?? 0) * rulerLayout.headingPx)
			) +
			rulerLayout.railW +
			rulerLayout.textPad +
			rulerLook.poolPad}
		{@const topPoolH =
			NAV_H +
			rulerLayout.topPad +
			Math.max(0, n - 1) * rulerLayout.queueSlot +
			rulerLayout.currentGap +
			rulerLayout.headingPx +
			rulerLook.poolPad}
		{@const bottomPoolH = rulerLayout.queuePad + n * rulerLayout.queueSlot + rulerLook.poolPad}
		<div aria-hidden="true" class="pointer-events-none fixed inset-0 z-39">
			<div
				bind:this={topPoolEl}
				class="absolute top-0 right-0"
				style:width="{poolW}px"
				style:height="{topPoolH}px"
				style:opacity="0"
				style:backdrop-filter="blur(9px)"
				style:background-color="color-mix(in srgb, var(--background) 80%, transparent)"
				style:mask-image={poolMask('0%')}
			></div>
			<div
				bind:this={bottomPoolEl}
				class="absolute right-0 bottom-0"
				style:width="{poolW}px"
				style:height="{bottomPoolH}px"
				style:opacity="0"
				style:backdrop-filter="blur(9px)"
				style:background-color="color-mix(in srgb, var(--background) 80%, transparent)"
				style:mask-image={poolMask('100%')}
			></div>
		</div>

		<div class="pointer-events-none fixed inset-0 z-40">
			{#each sections as s, wi (s.id)}
				{@const refs = getWordRefs(wi)}
				<a
					bind:this={refs.hit}
					href="#{s.id}"
					onclick={jump(s, wi)}
					onpointerenter={() => (hoverWi = wi)}
					onpointerleave={() => {
						if (hoverWi === wi) hoverWi = -1;
					}}
					aria-label="Jump to {s.label}"
					class="pointer-events-auto absolute cursor-pointer"
				></a>
				{#if !s.isHero}
					{#each s.label.split('') as ch, li (li)}
						<span
							bind:this={refs.letters[li]}
							aria-hidden="true"
							class="absolute top-0 left-0 font-display whitespace-pre text-foreground"
							style:font-size="{rulerLayout.headingPx}px"
							style:line-height="1"
							style:opacity="0"
							style:will-change="transform, opacity"
							style:text-shadow="0 0 4px var(--background), 0 0 10px var(--background)"
						>
							{ch}
						</span>
					{/each}
				{/if}
			{/each}
		</div>
	{/if}
{/if}
