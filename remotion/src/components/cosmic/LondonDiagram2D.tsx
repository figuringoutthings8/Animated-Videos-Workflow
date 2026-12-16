import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FONT_FAMILY, FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {clamp, mulberry32, smoothstep} from './textures';

export type LondonDiagramMode = 'waste_flow' | 'concrete_micro';

export interface LondonDiagram2DProps {
	diagramMode?: LondonDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	description?: string;
	narration?: string;
}

/**
 * EP07 diagrams.
 *
 * `waste_flow`: Victorian cross-section — homes and factories pour waste into
 * underground pipes that follow the interceptor sewer into the Thames; flow
 * dashes and waste blobs travel with the narration.
 *
 * `concrete_micro`: macro zoom into Roman concrete — aggregate stones in a lime
 * matrix with pozzolan reaction crystals growing, brick inset fading away.
 */
export const LondonDiagram2D: React.FC<LondonDiagram2DProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);
	const mode: LondonDiagramMode = props.diagramMode ?? 'waste_flow';

	// ---- waste_flow derived values ----
	const houses = useMemo(() => {
		const rand = mulberry32(1858);
		return Array.from({length: 6}, (_, i) => ({
			id: i,
			x: 70 + i * 148,
			w: 104 + rand() * 24,
			h: 130 + rand() * 60,
			lit: rand() > 0.3,
		}));
	}, []);
	const wasteBlobs = useMemo(
		() =>
			Array.from({length: 9}, (_, i) => ({
				id: i,
				ph: i / 9,
				sp: 0.14 + (i % 3) * 0.03,
				s: 13 + (i % 4) * 5,
			})),
		[]
	);
	// pipe polyline: houses -> interceptor -> outfall -> river (in SVG coords)
	const pipePath = 'M 150 640 L 150 900 L 540 1170 L 900 1460';
	const branchXs = [150, 298, 446, 594, 742, 890];
	const labelOn = smoothstep(0.34, 0.5, p) * (1 - smoothstep(0.86, 0.97, p) * 0.35);
	const riverPhase = smoothstep(0.06, 0.3, p);

	// ---- concrete_micro derived values ----
	const agg = useMemo(() => {
		const rand = mulberry32(753);
		return Array.from({length: 26}, (_, i) => {
			const a = rand() * Math.PI * 2;
			const r = Math.sqrt(rand()) * 360;
			return {
				id: i,
				cx: 540 + Math.cos(a) * r,
				cy: 880 + Math.sin(a) * r * 0.92,
				rx: 34 + rand() * 66,
				ry: 26 + rand() * 48,
				rot: rand() * 180,
				tone: rand(),
			};
		});
	}, []);
	const crystals = useMemo(() => {
		const rand = mulberry32(2026);
		return Array.from({length: 16}, (_, i) => ({
			id: i,
			cx: 540 + (rand() - 0.5) * 640,
			cy: 880 + (rand() - 0.5) * 620,
			a: rand() * Math.PI * 2,
			len: 46 + rand() * 84,
			sp: 0.7 + rand() * 0.9,
			ph: rand(),
		}));
	}, []);
	const brickFade = 1 - smoothstep(0.18, 0.6, p);
	const microLabel = smoothstep(0.68, 0.84, p);

	const soilSpecks = useMemo(() => {
		const rand = mulberry32(64);
		return Array.from({length: 60}, (_, i) => ({
			id: i,
			x: rand() * 1080,
			y: 600 + rand() * 820,
			r: 3 + rand() * 7,
		}));
	}, []);
	const flowMotes = useMemo(() => {
		const rand = mulberry32(77);
		return Array.from({length: 22}, (_, i) => ({
			id: i,
			x: rand() * 1080,
			y: rand() * 1920,
			r: 4 + rand() * 9,
		}));
	}, []);
	const mortarMotes = useMemo(() => {
		const rand = mulberry32(44);
		return Array.from({length: 70}, (_, i) => ({
			id: i,
			x: 540 + (rand() - 0.5) * 820,
			y: 880 + (rand() - 0.5) * 820,
			r: 6 + rand() * 18,
			o: 0.1 + rand() * 0.2,
		}));
	}, []);
	const microMotes = useMemo(() => {
		const rand = mulberry32(99);
		return Array.from({length: 18}, (_, i) => ({
			id: i,
			x: rand() * 1080,
			y: rand() * 1920,
			r: 4 + rand() * 8,
		}));
	}, []);

	return (
		<AbsoluteFill style={{backgroundColor: mode === 'waste_flow' ? '#8A7554' : '#26241F'}}>
			<FontLoader />
			{mode === 'waste_flow' ? (
				<svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#C9AE83" />
							<stop offset="100%" stopColor="#9C8460" />
						</linearGradient>
						<linearGradient id="soilGrad" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#6B5638" />
							<stop offset="55%" stopColor="#54432B" />
							<stop offset="100%" stopColor="#3E3220" />
						</linearGradient>
						<linearGradient id="riverGrad" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#41502C" />
							<stop offset="100%" stopColor="#232B16" />
						</linearGradient>
					</defs>

					{/* sky */}
					<rect x={0} y={0} width={1080} height={560} fill="url(#skyGrad)" />
					<circle cx={860} cy={150} r={72} fill="#F2E0B8" opacity={0.85} />
					<circle cx={860} cy={150} r={110} fill="#F2E0B8" opacity={0.28} />
					{/* haze band */}
					<rect x={0} y={430} width={1080} height={130} fill="#B49B72" opacity={0.5} />

					{/* factory */}
					<g opacity={clamp(p / 0.1, 0, 1)}>
						<rect x={620} y={330} width={250} height={230} fill="#4A3B2C" />
						<rect x={800} y={140} width={64} height={420} fill="#3A2E22" />
						<rect x={808} y={120} width={48} height={30} fill="#2E241A" />
						{/* smoke puffs */}
						{[0, 1, 2].map((i) => {
							const rise = ((t * 0.5 + i * 0.9) % 3) / 3;
							return (
								<circle
									key={i}
									cx={832 + Math.sin(t * 0.7 + i * 2) * 26}
									cy={130 - rise * 120}
									r={26 + rise * 34}
									fill="#8A7E68"
									opacity={0.4 * (1 - rise)}
								/>
							);
						})}
						{/* windows */}
						{[0, 1, 2, 3].map((i) => (
							<rect key={i} x={648 + i * 56} y={376} width={34} height={44} fill="#FFD9A0" opacity={0.9} />
						))}
					</g>

					{/* terraced houses */}
					{houses.map((h) => {
						const on = clamp((p - h.id * 0.045) / 0.12, 0, 1);
						return (
							<g key={h.id} opacity={on}>
								<rect x={h.x} y={560 - h.h} width={h.w} height={h.h} fill={h.id % 2 ? '#4E3E2E' : '#453729'} />
								<polygon
									points={`${h.x - 8},${560 - h.h} ${h.x + h.w / 2},${560 - h.h - 56} ${h.x + h.w + 8},${560 - h.h}`}
									fill="#33291E"
								/>
								<rect x={h.x + h.w - 34} y={560 - h.h - 84} width={22} height={54} fill="#2E241A" />
								{h.lit ? (
									<>
										<rect x={h.x + 16} y={560 - h.h + 40} width={30} height={40} fill="#FFD9A0" />
										<rect x={h.x + h.w - 48} y={560 - h.h + 40} width={30} height={40} fill="#FFCE8A" />
									</>
								) : (
									<>
										<rect x={h.x + 16} y={560 - h.h + 40} width={30} height={40} fill="#241C14" />
										<rect x={h.x + h.w - 48} y={560 - h.h + 40} width={30} height={40} fill="#241C14" />
									</>
								)}
								{/* chimney smoke */}
								<circle
									cx={h.x + h.w - 23 + Math.sin(t * 0.8 + h.id) * 8}
									cy={560 - h.h - 96 - ((t * 14 + h.id * 30) % 60)}
									r={14}
									fill="#9A8E78"
									opacity={0.32}
								/>
							</g>
						);
					})}

					{/* ground / soil cross-section */}
					<rect x={0} y={560} width={1080} height={900} fill="url(#soilGrad)" />
					<rect x={0} y={556} width={1080} height={12} fill="#57503F" />
					{/* soil speckle */}
					{soilSpecks.map((sp) => (
						<circle key={sp.id} cx={sp.x} cy={sp.y} r={sp.r} fill="#7A6644" opacity={0.35} />
					))}

					{/* vertical house stacks down to the interceptor */}
					{branchXs.map((x, i) => {
						const on = clamp((p - 0.1 - i * 0.05) / 0.14, 0, 1);
						return (
							<g key={i} opacity={on}>
								<path
									d={`M ${x} 560 L ${x} ${640 + i * 96 + 260}`}
									stroke="#2E2418"
									strokeWidth={26}
									fill="none"
									strokeLinecap="round"
								/>
								<path
									d={`M ${x} 560 L ${x} ${640 + i * 96 + 260}`}
									stroke="#4A3B28"
									strokeWidth={14}
									fill="none"
									strokeLinecap="round"
								/>
								{/* animated flow dashes down each stack */}
								<path
									d={`M ${x} 560 L ${x} ${640 + i * 96 + 260}`}
									stroke="#8FAE50"
									strokeWidth={7}
									fill="none"
									strokeDasharray="18 34"
									strokeDashoffset={-frame * 6}
									opacity={0.9}
								/>
								<circle cx={x} cy={640 + i * 96 + 268} r={17} fill="#241C14" />
							</g>
						);
					})}

					{/* main interceptor sewer — bold, flows to the river */}
					<path
						d={pipePath}
						stroke="#241C12"
						strokeWidth={64}
						fill="none"
						strokeLinecap="round"
						opacity={smoothstep(0.16, 0.4, p)}
					/>
					<path
						d={pipePath}
						stroke="#5A4630"
						strokeWidth={46}
						fill="none"
						strokeLinecap="round"
						opacity={smoothstep(0.16, 0.4, p)}
					/>
					<path
						d={pipePath}
						stroke="#8FAE50"
						strokeWidth={16}
						fill="none"
						strokeDasharray="30 46"
						strokeDashoffset={-frame * 7}
						opacity={smoothstep(0.24, 0.46, p) * 0.95}
					/>

					{/* waste blobs travelling the interceptor toward the outfall */}
					{wasteBlobs.map((b) => {
						const prog = ((t * b.sp + b.ph) % 1) * smoothstep(0.2, 0.42, p);
						if (prog <= 0.01) return null;
						// approximate position along the polyline segments
						const pts: [number, number][] = [
							[150, 640],
							[150, 900],
							[540, 1170],
							[900, 1460],
						];
						const segLens: number[] = [];
						let total = 0;
						for (let i = 0; i < pts.length - 1; i++) {
							const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
							segLens.push(l);
							total += l;
						}
						let target = prog * total;
						let px = pts[0][0];
						let py = pts[0][1];
						for (let i = 0; i < segLens.length; i++) {
							if (target <= segLens[i]) {
								const f = target / segLens[i];
								px = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f;
								py = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
								break;
							}
							target -= segLens[i];
							px = pts[i + 1][0];
							py = pts[i + 1][1];
						}
						return <circle key={b.id} cx={px} cy={py} r={b.s} fill="#7C9A50" opacity={0.75} />;
					})}

					{/* outfall discharge into the river */}
					<g opacity={smoothstep(0.5, 0.7, p)}>
						<path d="M 930 1470 L 1010 1540" stroke="#2E2418" strokeWidth={54} fill="none" strokeLinecap="round" />
						<path d="M 930 1470 L 1010 1540" stroke="#5A4630" strokeWidth={38} fill="none" strokeLinecap="round" />
						<circle cx={1014} cy={1548} r={44} fill="#7C9A50" opacity={0.7 + 0.2 * Math.sin(t * 3)} />
						<circle cx={1036} cy={1576} r={30} fill="#6E8C46" opacity={0.55 + 0.2 * Math.sin(t * 3 + 1)} />
					</g>

					{/* the Thames */}
					<rect x={0} y={1500} width={1080} height={420} fill="url(#riverGrad)" opacity={riverPhase} />
					{[0, 1, 2, 3, 4].map((i) => (
						<path
							key={i}
							d={`M ${-60 + ((t * 34 + i * 260) % 1300)} ${1560 + i * 74} q 60 -18 130 0 t 140 0`}
							stroke="#5C6B3A"
							strokeWidth={7}
							fill="none"
							opacity={0.5 * riverPhase}
						/>
					))}
					{/* boat silhouette */}
					<g opacity={riverPhase * 0.95} transform={`translate(${180 + Math.sin(t * 0.35) * 60} 1640)`}>
						<path d="M -70 0 L 70 0 L 52 34 L -52 34 Z" fill="#1E1A12" />
						<rect x={-20} y={-40} width={44} height={42} fill="#241F16" />
						<circle cx={6} cy={-52} r={9} fill="#FFD9A0" opacity={0.9} />
					</g>

					{/* SEWAGE label — the single brief text element */}
					<g opacity={labelOn}>
						<rect x={330} y={742} width={330} height={70} rx={16} fill="rgba(20,16,10,0.85)" stroke="rgba(143,174,80,0.6)" strokeWidth={2} />
						<text x={495} y={790} fill="#A8C86A" fontFamily={FONT_FAMILY} fontSize={38} fontWeight={700} letterSpacing={4} textAnchor="middle">
							SEWAGE
						</text>
						<path d="M 495 822 L 495 880" stroke="#A8C86A" strokeWidth={6} opacity={0.9} />
						<polygon points="495,896 478,862 512,862" fill="#A8C86A" />
					</g>

					{/* depth motes */}
					{flowMotes.map((m) => (
						<circle
							key={m.id}
							cx={m.x + Math.sin(t * 0.5 + m.id) * 8}
							cy={((m.y - t * 10) % 1920 + 1920) % 1920}
							r={m.r}
							fill="#E4D5AE"
							opacity={0.14}
						/>
					))}
				</svg>
			) : (
				<svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<radialGradient id="lensGrad" cx="0.5" cy="0.46" r="0.62">
							<stop offset="0%" stopColor="#A8A292" />
							<stop offset="70%" stopColor="#8D8878" />
							<stop offset="100%" stopColor="#6E6A5C" />
						</radialGradient>
						<radialGradient id="vigGrad" cx="0.5" cy="0.5" r="0.75">
							<stop offset="55%" stopColor="rgba(0,0,0,0)" />
							<stop offset="100%" stopColor="rgba(0,0,0,0.6)" />
						</radialGradient>
					</defs>

					<rect x={0} y={0} width={1080} height={1920} fill="#26241F" />
					{/* faint brick backdrop (where we came from) */}
					<g opacity={brickFade * 0.5}>
						{Array.from({length: 10}, (_, r) =>
							Array.from({length: 6}, (_, c) => (
								<rect
									key={`${r}-${c}`}
									x={-40 + c * 200 + (r % 2 ? 100 : 0)}
									y={r * 210}
									width={188}
									height={196}
									fill={r % 2 ? '#5E3E2A' : '#6A4630'}
									stroke="#241812"
									strokeWidth={10}
								/>
							))
						)}
					</g>

					{/* macro lens field */}
					<circle cx={540} cy={880} r={430} fill="url(#lensGrad)" />
					<circle cx={540} cy={880} r={430} fill="none" stroke="#C9C4B4" strokeWidth={6} opacity={0.7} />
					<circle cx={540} cy={880} r={452} fill="none" stroke="#57544A" strokeWidth={3} opacity={0.8} />

					{/* aggregate stones */}
					{agg.map((a) => (
						<g key={a.id}>
							<ellipse
								cx={a.cx}
								cy={a.cy}
								rx={a.rx}
								ry={a.ry}
								transform={`rotate(${a.rot} ${a.cx} ${a.cy})`}
								fill={a.tone > 0.5 ? '#B0A488' : '#8A8272'}
								stroke="#57524A"
								strokeWidth={5}
							/>
							<ellipse
								cx={a.cx - a.rx * 0.24}
								cy={a.cy - a.ry * 0.3}
								rx={a.rx * 0.4}
								ry={a.ry * 0.3}
								fill="#D8D2C0"
								opacity={0.4}
							/>
						</g>
					))}

					{/* lime mortar mottling */}
					{mortarMotes.map((mm) => (
						<circle key={mm.id} cx={mm.x} cy={mm.y} r={mm.r} fill="#6E6A5C" opacity={mm.o} />
					))}

					{/* pozzolanic reaction crystals growing with the narration */}
					{crystals.map((c) => {
						const grow = smoothstep(0.2 + c.ph * 0.24, 0.6 + c.ph * 0.2, p);
						const len = c.len * grow * (0.92 + 0.08 * Math.sin(t * c.sp * 4 + c.ph * 6));
						if (grow < 0.03) return null;
						const x2 = c.cx + Math.cos(c.a) * len;
						const y2 = c.cy + Math.sin(c.a) * len;
						return (
							<g key={c.id} opacity={0.85}>
								<line x1={c.cx} y1={c.cy} x2={x2} y2={y2} stroke="#E8E2D2" strokeWidth={5} strokeLinecap="round" />
								<line
									x1={c.cx}
									y1={c.cy}
									x2={c.cx + Math.cos(c.a + 0.5) * len * 0.6}
									y2={c.cy + Math.sin(c.a + 0.5) * len * 0.6}
									stroke="#DCD6C4"
									strokeWidth={4}
									strokeLinecap="round"
								/>
								<line
									x1={c.cx}
									y1={c.cy}
									x2={c.cx + Math.cos(c.a - 0.55) * len * 0.55}
									y2={c.cy + Math.sin(c.a - 0.55) * len * 0.55}
									stroke="#DCD6C4"
									strokeWidth={4}
									strokeLinecap="round"
								/>
								<circle cx={c.cx} cy={c.cy} r={9} fill="#57524A" />
							</g>
						);
					})}

					{/* water channels — thin veins */}
					{[
						'M 240 700 q 90 60 40 160 t 70 150',
						'M 830 640 q -80 90 -20 170 t -60 160',
					].map((d, i) => (
						<path
							key={i}
							d={d}
							stroke="#9FB8C0"
							strokeWidth={7}
							fill="none"
							opacity={0.5 * smoothstep(0.3 + i * 0.1, 0.7, p)}
							strokeDasharray="26 20"
							strokeDashoffset={-frame * 4}
						/>
					))}

					{/* lens vignette */}
					<circle cx={540} cy={880} r={432} fill="url(#vigGrad)" />

					{/* brick inset corner — the wall we came from, fading */}
					<g opacity={brickFade}>
						<rect x={64} y={96} width={330} height={220} rx={14} fill="#1C1610" stroke="#D8A15A" strokeWidth={4} />
						{Array.from({length: 3}, (_, r) =>
							Array.from({length: 4}, (_, c) => (
								<rect
									key={`${r}-${c}`}
									x={80 + c * 78 + (r % 2 ? 36 : 0)}
									y={112 + r * 66}
									width={70}
									height={56}
									fill="#6A4630"
									stroke="#241812"
									strokeWidth={5}
								/>
							))
						)}
					</g>

					{/* ROMAN CONCRETE label — one brief text element */}
					<g opacity={microLabel}>
						<rect x={268} y={1560} width={544} height={76} rx={18} fill="rgba(18,16,12,0.88)" stroke="rgba(216,161,90,0.55)" strokeWidth={2} />
						<text x={540} y={1612} fill="#D8A15A" fontFamily={FONT_FAMILY} fontSize={40} fontWeight={700} letterSpacing={5} textAnchor="middle">
							ROMAN CONCRETE
						</text>
					</g>

					{/* floating motes */}
					{microMotes.map((m) => (
						<circle
							key={m.id}
							cx={m.x + Math.sin(t * 0.4 + m.id) * 10}
							cy={((m.y - t * 8) % 1920 + 1920) % 1920}
							r={m.r}
							fill="#E8E2D2"
							opacity={0.13}
						/>
					))}
				</svg>
			)}

			<AbsoluteFill
				style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.44) 100%)', pointerEvents: 'none'}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#D8A15A" />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};
