<script lang="ts">
	import Lenis from 'lenis';
	import { onMount } from 'svelte';
	import HeadingFlow from '#lib/components/layout/heading-flow.svelte';
	import { IsMobile } from '#lib/hooks/is-mobile.svelte.js';
	import { ReducedMotion } from '#lib/hooks/reduced-motion.svelte.js';
	import { HERO_SECTION_ID, RULER_SECTIONS } from '#lib/ruler/landing-data.js';
	import { lenisRef, subscribeFrame } from '#lib/ruler/ruler-engine.js';
	import {
		clamp01,
		easeOutExpo,
		frostMask,
		NAV_H,
		railOccupancy,
		rulerMap,
		rulerZoom,
		type MeasuredSection,
		type RulerMode
	} from '#lib/ruler/ruler-shared.js';
	import { rulerLayout, rulerLook, rulerMotion } from '#lib/ruler/ruler-tunables.js';

	const isMobile = new IsMobile(1024);
	const reducedMotion = new ReducedMotion();
	const smoothScroll = $derived(!reducedMotion.current);
	let finePointerHover = $state(false);
	let mobileUa = $state(false);

	const mode = $derived.by((): RulerMode | null => {
		if (mobileUa || isMobile.current || !finePointerHover) return null;
		return reducedMotion.current ? 'static' : 'full';
	});

	let geom = $state({ docH: 0, vh: 0, vw: 0 });
	let sections = $state<MeasuredSection[]>([]);

	let railEl = $state<HTMLDivElement | undefined>(undefined);
	let trackEl = $state<HTMLDivElement | undefined>(undefined);
	let needleEl = $state<HTMLDivElement | undefined>(undefined);
	let readoutEl = $state<HTMLSpanElement | undefined>(undefined);
	let ghostEl = $state<HTMLDivElement | undefined>(undefined);
	let bracketEl = $state<HTMLDivElement | undefined>(undefined);
	let lineEls: HTMLSpanElement[] = [];
	let tickRowEls: HTMLDivElement[] = [];
	let labelEls: HTMLSpanElement[] = [];
	let digitEls: HTMLSpanElement[] = [];

	const fs = {
		vel: 0,
		lastY: 0,
		prevDigits: [-1, -1, -1],
		prevPct: -1,
		readoutAbove: false,
		zoomIntent: false,
		zoomTimer: 0,
		zoomWrote: false,
		ghostActive: false,
		ghostY: 0,
		dragStartY: 0,
		dragMoved: 0
	};

	const ticks = $derived.by(() => {
		if (!geom.docH) return [];
		const out: { pct: number; docY: number; major: boolean; alpha: number }[] = [];
		for (let p = 0; p <= 100 + 1e-6; p += rulerLayout.minorPct) {
			const pct = Math.round(p * 100) / 100;
			const major = Math.abs(pct % rulerLayout.labelPct) < 1e-6;
			out.push({
				pct,
				docY: (pct / 100) * geom.docH,
				major,
				alpha: major ? rulerLook.majorAlpha : rulerLook.minorAlpha
			});
		}
		lineEls.length = out.length;
		tickRowEls.length = out.length;
		labelEls.length = out.length;
		return out;
	});

	const measure = () => {
		const next = {
			docH: document.documentElement.scrollHeight,
			vh: window.innerHeight,
			vw: window.innerWidth
		};
		if (next.docH !== geom.docH || next.vh !== geom.vh || next.vw !== geom.vw) geom = next;
		if (!mode || !next.docH) return;
		sections = RULER_SECTIONS.map((s, index) => {
			const el = document.getElementById(s.id);
			if (!el) return null;
			const rect = el.getBoundingClientRect();
			return {
				id: s.id,
				label: s.label,
				index,
				anchor: rect.top + window.scrollY,
				bottom: rect.bottom + window.scrollY,
				isHero: s.id === HERO_SECTION_ID
			};
		}).filter((s): s is MeasuredSection => s !== null);
	};

	const scheduleZoom = (on: boolean) => {
		window.clearTimeout(fs.zoomTimer);
		fs.zoomTimer = window.setTimeout(
			() => (fs.zoomIntent = on),
			on ? rulerMotion.zoomInDelay : rulerMotion.zoomOutDelay
		);
	};

	const jumpTo = (clientY: number) => {
		const map = rulerMap(geom.vh, rulerLayout.edgePad);
		const p = clamp01((clientY - map.base) / map.span);
		const target = p * Math.max(1, geom.docH - geom.vh);
		const lenis = lenisRef.current;
		if (lenis) {
			const dist = Math.abs(target - window.scrollY);
			lenis.scrollTo(target, {
				duration: rulerMotion.jumpDur * (0.4 + 0.6 * Math.min(1, dist / (geom.vh * 2.5))),
				easing: easeOutExpo
			});
		} else {
			window.scrollTo({ top: target });
		}
	};

	const railClick = (event: MouseEvent) => {
		if (fs.dragMoved > 4) return;
		jumpTo(event.clientY);
	};

	const railPointerEnter = () => scheduleZoom(true);
	const railPointerLeave = () => {
		fs.ghostActive = false;
		if (!rulerZoom.dragging) scheduleZoom(false);
	};

	const railPointerMove = (event: PointerEvent) => {
		const map = rulerMap(geom.vh, rulerLayout.edgePad);
		const y = Math.max(map.base, Math.min(map.base + map.span, event.clientY));
		const p = clamp01((y - map.base) / map.span);
		fs.ghostActive = true;
		fs.ghostY = y;
		if (rulerZoom.dragging) {
			fs.dragMoved = Math.max(fs.dragMoved, Math.abs(event.clientY - fs.dragStartY));
			lenisRef.current?.scrollTo(p * Math.max(1, geom.docH - geom.vh), {
				lerp: rulerMotion.dragLerp
			});
		}
	};

	const railPointerDown = (event: PointerEvent) => {
		event.preventDefault();
		fs.dragStartY = event.clientY;
		fs.dragMoved = 0;
		rulerZoom.dragging = true;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	};

	const railPointerUp = (event: PointerEvent) => {
		if (!rulerZoom.dragging) return;
		rulerZoom.dragging = false;
		const rect = railEl?.getBoundingClientRect();
		const inside =
			!!rect &&
			event.clientX >= rect.left &&
			event.clientX <= rect.right &&
			event.clientY >= rect.top &&
			event.clientY <= rect.bottom;
		if (!inside) {
			fs.ghostActive = false;
			scheduleZoom(false);
		}
	};

	const railKeydown = (event: KeyboardEvent) => {
		const maxScroll = Math.max(1, geom.docH - geom.vh);
		const keys: Record<string, number> = {
			ArrowDown: window.scrollY + 80,
			ArrowUp: window.scrollY - 80,
			PageDown: window.scrollY + geom.vh * 0.9,
			PageUp: window.scrollY - geom.vh * 0.9,
			Home: 0,
			End: maxScroll
		};
		if (!(event.key in keys)) return;
		event.preventDefault();
		window.scrollTo({ top: Math.max(0, Math.min(maxScroll, keys[event.key])) });
	};

	const tick = (_time: number, dt: number) => {
		if (!mode || !geom.docH || !geom.vh) return;
		const full = mode === 'full';
		const scrollY = window.scrollY;
		const maxScroll = Math.max(1, geom.docH - geom.vh);
		const progress = clamp01(scrollY / maxScroll);

		const raw = (scrollY - fs.lastY) / dt;
		fs.lastY = scrollY;
		fs.vel += (raw - fs.vel) * (1 - Math.exp(-6 * dt));

		const map = rulerMap(geom.vh, rulerLayout.edgePad);
		const drift = map.drift(progress);
		if (trackEl) trackEl.style.transform = `translate3d(0, ${-scrollY + drift}px, 0)`;

		const ny = map.base + progress * map.span;
		if (needleEl) {
			needleEl.style.transform = `translate3d(0, ${ny}px, 0)`;
			needleEl.style.opacity = String(
				clamp01(progress / Math.max(0.001, rulerLook.needleFadePct / 100))
			);
		}
		const above = ny > geom.vh - 26;
		if (readoutEl && above !== fs.readoutAbove) {
			fs.readoutAbove = above;
			readoutEl.style.top = above ? '-14px' : '4px';
		}

		const pct = Math.round(progress * 100);
		if (pct !== fs.prevPct) {
			fs.prevPct = pct;
			railEl?.setAttribute('aria-valuenow', String(pct));
			const str = String(pct).padStart(3, '0');
			for (let c = 0; c < 3; c++) {
				const d = str.charCodeAt(c) - 48;
				if (d !== fs.prevDigits[c]) {
					fs.prevDigits[c] = d;
					if (digitEls[c]) digitEls[c].style.transform = `translateY(${-d}em)`;
				}
			}
		}

		if (full) {
			rulerZoom.target = fs.zoomIntent || rulerZoom.dragging ? 1 : 0;
			rulerZoom.p += (rulerZoom.target - rulerZoom.p) * (1 - Math.exp(-rulerMotion.zoomLerp * dt));
			if (rulerZoom.target === 0 && rulerZoom.p < 0.0005) rulerZoom.p = 0;
			if (rulerZoom.target === 1 && rulerZoom.p > 0.9995) rulerZoom.p = 1;
		}
		const z = full ? rulerZoom.p : 0;

		if (bracketEl) {
			bracketEl.style.transform = `translate3d(0, ${
				map.base + (scrollY / geom.docH) * map.span
			}px, 0)`;
			bracketEl.style.height = `${(geom.vh / geom.docH) * map.span}px`;
			bracketEl.style.opacity = String(z);
		}

		if (ghostEl) {
			ghostEl.style.transform = `translate3d(0, ${fs.ghostY}px, 0)`;
			ghostEl.style.opacity = fs.ghostActive ? String(rulerLook.ghostAlpha * (0.2 + 0.8 * z)) : '0';
		}

		if (full && ticks.length) {
			const needleDocY = progress * geom.docH;
			const velNorm = clamp01(Math.abs(fs.vel) / 3000);
			const writeZoom = z > 0 || fs.zoomWrote;
			const spans = railOccupancy.spans;
			for (let i = 0; i < ticks.length; i++) {
				const liveY = ticks[i].docY - scrollY + drift;
				const compactY = map.base + (ticks[i].pct / 100) * map.span;
				const row = tickRowEls[i];
				if (writeZoom && row) {
					row.style.transform = z > 0 ? `translate3d(0, ${z * (compactY - liveY)}px, 0)` : '';
				}

				const lab = labelEls[i];
				if (lab) {
					const y = liveY + z * (compactY - liveY);
					let fade = 1;
					if (rulerLook.yieldPad > 0 && z < 1) {
						for (const spn of spans) {
							const d = y < spn.top ? spn.top - y : y > spn.bottom ? y - spn.bottom : 0;
							if (d < rulerLook.yieldPad) {
								const f = 1 - spn.k * (1 - d / rulerLook.yieldPad);
								if (f < fade) fade = f;
							}
						}
					}
					lab.style.opacity = String(rulerLook.labelAlpha * (1 - (1 - fade) * (1 - z)));
				}

				const el = lineEls[i];
				if (!el) continue;
				const dist = Math.abs(ticks[i].docY - needleDocY);
				if (dist < rulerMotion.velRadius && rulerMotion.velRadius > 0) {
					const t = 1 - dist / rulerMotion.velRadius;
					const boost = velNorm * t * t;
					el.style.transform = `scaleX(${1 + rulerMotion.velMax * boost})`;
					el.style.opacity = String(Math.min(1, ticks[i].alpha + 0.6 * boost));
				} else {
					el.style.transform = 'scaleX(1)';
					el.style.opacity = String(ticks[i].alpha);
				}
			}
			fs.zoomWrote = z > 0;
		}
	};

	onMount(() => {
		mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
		const fineMq = window.matchMedia('(pointer: fine) and (hover: hover)');
		const applyFinePointer = () => {
			finePointerHover = fineMq.matches;
		};
		applyFinePointer();
		fineMq.addEventListener('change', applyFinePointer);

		const ro = new ResizeObserver(measure);
		ro.observe(document.body);
		window.addEventListener('resize', measure);
		document.fonts?.ready.then(measure);

		const unsubscribe = subscribeFrame(tick);

		return () => {
			fineMq.removeEventListener('change', applyFinePointer);
			ro.disconnect();
			window.removeEventListener('resize', measure);
			unsubscribe();
			window.clearTimeout(fs.zoomTimer);
			rulerZoom.target = 0;
			rulerZoom.p = 0;
			rulerZoom.dragging = false;
		};
	});

	$effect(() => {
		mode;
		measure();
	});

	$effect(() => {
		if (!mode) return;
		const root = document.documentElement;
		root.dataset.ruler = mode === 'full' ? 'on' : 'static';
		root.style.setProperty('--ruler-rail', `${rulerLayout.railW}px`);
		return () => {
			delete root.dataset.ruler;
			root.style.removeProperty('--ruler-rail');
		};
	});

	$effect(() => {
		if (!smoothScroll) return;

		const lenis = new Lenis({
			autoRaf: false,
			lerp: 0.12,
			anchors: true,
			smoothWheel: true
		});
		lenisRef.current = lenis;

		return () => {
			lenis.destroy();
			lenisRef.current = null;
		};
	});
</script>

{#if mode && geom.docH}
	<div
		bind:this={railEl}
		role="scrollbar"
		tabindex="0"
		aria-controls="main"
		aria-orientation="vertical"
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow="0"
		aria-label="Scroll progress"
		class="fixed inset-y-0 right-0 z-40 cursor-crosshair overflow-hidden outline-none"
		style:width="{rulerLayout.railW}px"
		onclick={railClick}
		onkeydown={railKeydown}
		onpointerenter={mode === 'full' ? railPointerEnter : undefined}
		onpointerleave={mode === 'full' ? railPointerLeave : undefined}
		onpointermove={mode === 'full' ? railPointerMove : undefined}
		onpointerdown={mode === 'full' ? railPointerDown : undefined}
		onpointerup={mode === 'full' ? railPointerUp : undefined}
		onpointercancel={mode === 'full' ? railPointerUp : undefined}
	>
		<div
			aria-hidden="true"
			class="absolute inset-0"
			style:backdrop-filter="blur(9px)"
			style:background-color="color-mix(in srgb, var(--background) 55%, transparent)"
			style:mask-image={frostMask('right', rulerLook.frostSolid, rulerLook.frostGamma)}
		></div>

		<div
			bind:this={trackEl}
			aria-hidden="true"
			class="absolute inset-x-0 top-0"
			style:height="{geom.docH}px"
		>
			{#each ticks as t, i (t.pct)}
				<div
					bind:this={tickRowEls[i]}
					class="absolute inset-x-0"
					style:top="{t.docY}px"
					style:height="0px"
				>
					<span
						bind:this={lineEls[i]}
						class="absolute right-0 block h-px origin-right bg-foreground"
						style:width="{t.major ? rulerLook.majorLen : rulerLook.minorLen}px"
						style:opacity={mode === 'full' ? 0 : t.alpha}
					></span>
					{#if t.major}
						<span
							bind:this={labelEls[i]}
							class="absolute right-6 -translate-y-1/2 font-mono text-foreground"
							style:font-size="9px"
							style:letter-spacing="0.08em"
							style:opacity={rulerLook.labelAlpha}
						>
							{t.pct}
						</span>
					{/if}
				</div>
			{/each}
		</div>

		{#if mode === 'full'}
			<div
				bind:this={bracketEl}
				aria-hidden="true"
				class="absolute inset-x-0 top-0"
				style:height="0px"
				style:opacity="0"
			>
				<div class="absolute inset-0 bg-foreground" style:opacity={rulerLook.bracketAlpha}></div>
				<span class="absolute inset-x-0 top-0 block h-px bg-foreground opacity-50"></span>
				<span class="absolute inset-x-0 bottom-0 block h-px bg-foreground opacity-50"></span>
			</div>
		{/if}

		<div
			bind:this={needleEl}
			aria-hidden="true"
			class="absolute inset-x-0 top-0"
			style:height="0px"
		>
			<span class="absolute inset-x-0 top-0 block h-px bg-brand shadow-[0_0_6px_hsl(var(--brand))]"
			></span>
			<span
				bind:this={readoutEl}
				class="absolute top-1 right-0.5 flex items-baseline font-mono text-brand-ink"
				style:font-size="9px"
				style:letter-spacing="0.08em"
			>
				{#each [0, 1, 2] as col (col)}
					<span class="ruler-digits h-[1em] overflow-hidden">
						<span bind:this={digitEls[col]} class="ruler-digit-col flex flex-col">
							{#each [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as n (n)}
								<span class="h-[1em] leading-none">{n}</span>
							{/each}
						</span>
					</span>
				{/each}
				<span class="ml-0.5">%</span>
			</span>
		</div>
	</div>

	{#if mode === 'full'}
		<div
			bind:this={ghostEl}
			aria-hidden="true"
			class="pointer-events-none fixed inset-y-0 right-0 z-40"
			style:width="{rulerLayout.railW}px"
			style:height="0px"
			style:top="0px"
			style:opacity="0"
		>
			<div
				class="absolute right-0 block bg-foreground"
				style:top="-{rulerLook.ghostThick / 2}px"
				style:width="{rulerLayout.railW}px"
				style:height="{rulerLook.ghostThick}px"
				style:opacity={rulerLook.ghostAlpha}
			></div>
		</div>
	{/if}
{/if}

<HeadingFlow {mode} side="right" {sections} {geom} />
