import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {clamp, mulberry32, smoothstep} from './textures';

export type AntikytheraDiagramMode = 'discovery_map' | 'gear_labels' | 'eclipse_diagram' | 'cycle_dial';

export interface AntikytheraDiagram2DProps {
	diagramMode?: AntikytheraDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	description?: string;
	narration?: string;
}

const TWO_PI = Math.PI * 2;

/** SVG gear outline path — teeth as radial trapezoids around a pitch circle. */
function gearPath(cx: number, cy: number, r: number, teeth: number, toothH: number, phase = 0): string {
	const pts: string[] = [];
	const step = TWO_PI / teeth;
	for (let i = 0; i < teeth; i++) {
		const a = phase + i * step;
		const a0 = a - step * 0.24;
		const a1 = a - step * 0.12;
		const a2 = a + step * 0.12;
		const a3 = a + step * 0.24;
		const rIn = r;
		const rOut = r + toothH;
		pts.push(`${cx + Math.cos(a0) * rIn},${cy + Math.sin(a0) * rIn}`);
		pts.push(`${cx + Math.cos(a1) * rOut},${cy + Math.sin(a1) * rOut}`);
		pts.push(`${cx + Math.cos(a2) * rOut},${cy + Math.sin(a2) * rOut}`);
		pts.push(`${cx + Math.cos(a3) * rIn},${cy + Math.sin(a3) * rIn}`);
	}
	return `M ${pts.join(' L ')} Z`;
}

/**
 * EP09 diagrams — archaeological mystery palette:
 * oxidised bronze (#B8894E/#5E8276) + dark blue (#0A1B2E) + gold (#E8B865).
 *
 * `discovery_map`: 1901 dive site map — coastlines, route line, pulsing marker.
 * `gear_labels`:   the mechanism's gear train with leader-line labels building
 *                  with the narration (main wheel → metonic → saros).
 * `eclipse_diagram`: Sun–Moon–Earth alignment with the shadow cone + saros figure.
 * `cycle_dial`:    concentric astronomical dials (metonic / saros / callippic)
 *                  rotating as cycle indicators.
 */
export const AntikytheraDiagram2D: React.FC<AntikytheraDiagram2DProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);
	const mode: AntikytheraDiagramMode = props.diagramMode ?? 'discovery_map';

	// ---- discovery_map derived values ----
	const seaSpecks = useMemo(() => {
		const rand = mulberry32(1901);
		return Array.from({length: 90}, (_, i) => ({id: i, x: rand() * 1080, y: 300 + rand() * 1500, r: 2 + rand() * 5, o: 0.05 + rand() * 0.12}));
	}, []);
	const routeDraw = smoothstep(0.1, 0.55, p);
	const markerOn = smoothstep(0.4, 0.58, p);
	const markerPulse = 1 + 0.14 * Math.sin(t * 3.4);

	// ---- gear_labels derived values ----
	const gears2D = useMemo(
		() => [
			{cx: 540, cy: 700, r: 270, teeth: 30, th: 36, spin: 0.1, phase: 0.1, label: 'MAIN DRIVE WHEEL', sub: '30 TEETH · HAND-POWERED'},
			{cx: 846, cy: 1046, r: 150, teeth: 19, th: 28, spin: -0.17, phase: 0.4, label: 'METONIC DIAL', sub: '19 YEARS · 235 MOONS'},
			{cx: 250, cy: 1110, r: 132, teeth: 16, th: 26, spin: 0.22, phase: 0.2, label: 'SAROS DIAL', sub: 'ECLIPSE CYCLE · 18 Y'},
		],
		[]
	);
	const labelPhase = [
		{on: smoothstep(0.06, 0.2, p), draw: smoothstep(0.06, 0.26, p)},
		{on: smoothstep(0.34, 0.48, p), draw: smoothstep(0.34, 0.54, p)},
		{on: smoothstep(0.6, 0.74, p), draw: smoothstep(0.6, 0.8, p)},
	];

	// ---- eclipse_diagram derived values ----
	const moonF = smoothstep(0.18, 0.62, p);
	const align = smoothstep(0.55, 0.7, p) * (1 - smoothstep(0.9, 1, p) * 0.3);
	const sunX = 200;
	const moonX = 210 + moonF * 330;
	const earthX = 830;

	// ---- cycle_dial derived values ----
	const dials = useMemo(
		() => [
			{r: 330, ticks: 19, label: 'METONIC', sub: '19 YEARS', speed: 0.05, span: 0.78},
			{r: 235, ticks: 16, label: 'SAROS', sub: '18 YEARS 11 DAYS', speed: -0.07, span: 0.66},
			{r: 145, ticks: 22, label: 'CALLIPPIC', sub: '76 YEARS', speed: 0.09, span: 0.55},
		],
		[]
	);

	const bgFor = () => {
		if (mode === 'discovery_map') return '#0A1B2E';
		if (mode === 'gear_labels') return '#0C1621';
		if (mode === 'eclipse_diagram') return '#060A14';
		return '#0A1524';
	};

	return (
		<AbsoluteFill style={{backgroundColor: bgFor()}}>
			<FontLoader />
			{mode === 'discovery_map' ? (
				<svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<linearGradient id="akSea" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#0E2440" />
							<stop offset="55%" stopColor="#0A1B2E" />
							<stop offset="100%" stopColor="#050E19" />
						</linearGradient>
						<radialGradient id="akMarkerGlow" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#F2CE86" stopOpacity="0.95" />
							<stop offset="100%" stopColor="#F2CE86" stopOpacity="0" />
						</radialGradient>
						<linearGradient id="akLand" x1="0" y1="0" x2="1" y2="1">
							<stop offset="0%" stopColor="#3E4A44" />
							<stop offset="100%" stopColor="#2B352F" />
						</linearGradient>
					</defs>
					<rect x={0} y={0} width={1080} height={1920} fill="url(#akSea)" />
					{/* depth bands */}
					{[520, 900, 1300, 1680].map((y, i) => (
						<line key={y} x1={60} y1={y} x2={1020} y2={y} stroke="#1C3A58" strokeWidth={2} opacity={0.55} strokeDasharray="14 18" />
					))}
					{seaSpecks.map((sp) => (
						<circle key={sp.id} cx={sp.x} cy={sp.y} r={sp.r} fill="#9FC6E8" opacity={sp.o} />
					))}
					{/* mainland coast top-left */}
					<path
						d="M -20 260 C 180 300, 320 240, 460 300 C 560 345, 640 320, 720 370 L 720 -20 L -20 -20 Z"
						fill="url(#akLand)"
						stroke="#57675C"
						strokeWidth={5}
					/>
					{/* Peloponnese-ish landmass right */}
					<path
						d="M 1100 420 C 950 470, 880 560, 940 660 C 990 745, 1100 760, 1100 760 L 1100 420 Z"
						fill="url(#akLand)"
						stroke="#57675C"
						strokeWidth={5}
					/>
					{/* Antikythera island — the hero */}
					<path
						d="M 470 1020 C 520 975, 610 975, 655 1030 C 695 1080, 675 1150, 610 1175 C 540 1200, 465 1155, 455 1095 C 450 1062, 456 1040, 470 1020 Z"
						fill="#465249"
						stroke="#71826F"
						strokeWidth={6}
					/>
					{/* island label */}
					<text x={540} y={1268} textAnchor="middle" fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={46} letterSpacing={7} opacity={smoothstep(0.2, 0.36, p)}>
						ANTIKYTHERA
					</text>
					<text x={540} y={1322} textAnchor="middle" fill="#8FB2CE" fontFamily="Georgia, serif" fontSize={30} letterSpacing={4} opacity={smoothstep(0.26, 0.42, p)}>
						AEGEAN SEA · BETWEEN CRETE AND PELOPONNESE
					</text>
					{/* dive route from the island to the wreck site */}
					<path
						d="M 540 1170 C 560 1330, 640 1430, 760 1495"
						stroke="#E8B865"
						strokeWidth={9}
						fill="none"
						strokeLinecap="round"
						pathLength={1}
						strokeDasharray={1}
						strokeDashoffset={1 - routeDraw}
						opacity={0.95}
					/>
					{/* wreck-site marker */}
					<g opacity={markerOn}>
						<circle cx={760} cy={1495} r={92 * markerPulse} fill="url(#akMarkerGlow)" opacity={0.7} />
						<circle cx={760} cy={1495} r={30 * markerPulse} fill="#F2CE86" stroke="#FFF3D8" strokeWidth={6} />
						<circle cx={760} cy={1495} r={11} fill="#0A1B2E" />
					</g>
					{/* 1901 eyebrow + figure */}
					<g opacity={smoothstep(0.04, 0.16, p)}>
						<rect x={88} y={220} width={330} height={104} rx={14} fill="#07131F" opacity={0.85} stroke="#E8B865" strokeWidth={3} />
						<text x={122} y={292} fill="#F2CE86" fontFamily="Georgia, serif" fontSize={64} letterSpacing={6}>
							1901
						</text>
						<text x={452} y={268} fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={40} letterSpacing={3} opacity={smoothstep(0.1, 0.24, p)}>
							sponge divers
						</text>
						<text x={452} y={314} fill="#8FB2CE" fontFamily="Georgia, serif" fontSize={32} letterSpacing={2} opacity={smoothstep(0.14, 0.28, p)}>
							haul bronze from the wreck
						</text>
					</g>
					{/* depth ticks along the route */}
					<g opacity={smoothstep(0.5, 0.64, p)}>
						<rect x={608} y={1560} width={410} height={92} rx={12} fill="#07131F" opacity={0.85} />
						<text x={638} y={1622} fill="#F2CE86" fontFamily="Georgia, serif" fontSize={40} letterSpacing={3}>
							ROMAN WRECK · 45 M
						</text>
					</g>
				</svg>
			) : null}

			{mode === 'gear_labels' ? (
				<svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<radialGradient id="akGearFace" cx="42%" cy="38%" r="70%">
							<stop offset="0%" stopColor="#D9A441" />
							<stop offset="60%" stopColor="#B8894E" />
							<stop offset="100%" stopColor="#7C5A30" />
						</radialGradient>
						<radialGradient id="akGearPatina" cx="42%" cy="38%" r="70%">
							<stop offset="0%" stopColor="#7FA79A" />
							<stop offset="60%" stopColor="#5E8276" />
							<stop offset="100%" stopColor="#3E5A52" />
						</radialGradient>
						<radialGradient id="akHubGlow" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#F2CE86" stopOpacity="0.85" />
							<stop offset="100%" stopColor="#F2CE86" stopOpacity="0" />
						</radialGradient>
					</defs>
					<rect x={0} y={0} width={1080} height={1920} fill="#0C1621" />
					{/* faint plate behind the train */}
					<rect x={90} y={430} width={900} height={1080} rx={36} fill="#101D2A" stroke="#2A3F52" strokeWidth={4} />
					{/* the gear train */}
					{gears2D.map((g, gi) => {
						const spin = t * g.spin * TWO_PI * 0.5;
						const on = gi === 0 ? 1 : smoothstep(0.04 + gi * 0.3, 0.16 + gi * 0.3, p);
						return (
							<g key={g.label} opacity={on} transform={`rotate(${(spin * 180) / Math.PI} ${g.cx} ${g.cy})`}>
								<path
									d={gearPath(g.cx, g.cy, g.r, g.teeth, g.th, g.phase)}
									fill={gi === 1 ? 'url(#akGearPatina)' : 'url(#akGearFace)'}
									stroke="#4A3820"
									strokeWidth={7}
								/>
								<circle cx={g.cx} cy={g.cy} r={g.r * 0.62} fill="none" stroke={gi === 1 ? '#37514A' : '#8A6B3E'} strokeWidth={9} />
								{/* spokes */}
								{[0, 1, 2, 3, 4, 5].map((s) => (
									<line
										key={s}
										x1={g.cx + Math.cos((s / 6) * TWO_PI) * g.r * 0.2}
										y1={g.cy + Math.sin((s / 6) * TWO_PI) * g.r * 0.2}
										x2={g.cx + Math.cos((s / 6) * TWO_PI) * g.r * 0.6}
										y2={g.cy + Math.sin((s / 6) * TWO_PI) * g.r * 0.6}
										stroke={gi === 1 ? '#46685F' : '#9A7440'}
										strokeWidth={13}
									/>
								))}
								<circle cx={g.cx} cy={g.cy} r={g.r * 0.17} fill="#3E2C16" stroke="#E8B865" strokeWidth={5} />
							</g>
						);
					})}
					{/* hub glow */}
					<circle cx={540} cy={780} r={130} fill="url(#akHubGlow)" opacity={0.35 + 0.12 * Math.sin(t * 2.4)} />
					{/* active-gear highlight ring */}
					{gears2D.map((g, gi) => {
						const ph = labelPhase[gi];
						if (ph.on < 0.01) return null;
						return (
							<circle
								key={`hl${g.label}`}
								cx={g.cx}
								cy={g.cy}
								r={g.r + g.th + 26 + 6 * Math.sin(t * 3)}
								fill="none"
								stroke="#FFF3D8"
								strokeWidth={5}
								opacity={0.75 * ph.on}
								strokeDasharray="18 14"
							/>
						);
					})}
					{/* dashed connectors from cards up to their gears (drawn under cards) */}
					{gears2D.map((g, gi) => {
						const ph = labelPhase[gi];
						if (ph.on < 0.01) return null;
						const y0 = 1310 + gi * 140;
						return (
							<line
								key={`cn${g.label}`}
								x1={540}
								y1={y0}
								x2={g.cx}
								y2={g.cy + g.r + g.th + 10}
								stroke="#FFF3D8"
								strokeWidth={4}
								opacity={0.5 * ph.draw}
								strokeDasharray="10 12"
							/>
						);
					})}
					{/* label cards stacking in the lower third, one per narration beat */}
					{gears2D.map((g, gi) => {
						const ph = labelPhase[gi];
						if (ph.on < 0.01) return null;
						const y0 = 1310 + gi * 140;
						const slide = (1 - ph.draw) * 36;
						const swatch = gi === 1 ? '#5E8276' : '#B8894E';
						return (
							<g key={`lb${g.label}`} opacity={ph.on} transform={`translate(0 ${slide})`}>
								<rect x={140} y={y0} width={800} height={120} rx={16} fill="#07131F" opacity={0.92} stroke="#E8B865" strokeWidth={3} />
								<rect x={152} y={y0 + 14} width={16} height={92} rx={8} fill={swatch} />
								<text x={196} y={y0 + 54} fill="#F2CE86" fontFamily="Georgia, serif" fontSize={42} letterSpacing={4}>
									{g.label}
								</text>
								<text x={196} y={y0 + 100} fill="#B9CFE2" fontFamily="Georgia, serif" fontSize={28} letterSpacing={3}>
									{g.sub}
								</text>
							</g>
						);
					})}
					{/* title */}
					<text x={540} y={340} textAnchor="middle" fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={56} letterSpacing={10} opacity={smoothstep(0, 0.1, p)}>
						THE GEAR TRAIN
					</text>
					{/* inscription shimmer */}
					<rect x={((t * 130) % 1500) - 260} y={430} width={130} height={1080} fill="#FFFFFF" opacity={0.045} transform="skewX(-8)" />
				</svg>
			) : null}

			{mode === 'eclipse_diagram' ? (
				<svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<radialGradient id="akSun" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#FFF6DC" />
							<stop offset="55%" stopColor="#FFD98E" />
							<stop offset="100%" stopColor="#E8A44C" />
						</radialGradient>
						<radialGradient id="akSunHalo" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#FFD98E" stopOpacity="0.75" />
							<stop offset="100%" stopColor="#FFD98E" stopOpacity="0" />
						</radialGradient>
						<linearGradient id="akShadow" x1="0" y1="0" x2="1" y2="0">
							<stop offset="0%" stopColor="#02040A" stopOpacity="0.9" />
							<stop offset="100%" stopColor="#02040A" stopOpacity="0.25" />
						</linearGradient>
					</defs>
					<rect x={0} y={0} width={1080} height={1920} fill="#060A14" />
					{/* star specks */}
					{useMemo(() => {
						const rand = mulberry32(88);
						return Array.from({length: 70}, (_, i) => ({id: i, x: rand() * 1080, y: rand() * 700, r: 1.6 + rand() * 3, o: 0.25 + rand() * 0.5}));
					}, []).map((st) => (
						<circle key={st.id} cx={st.x} cy={st.y} r={st.r} fill="#DCE8F2" opacity={st.o} />
					))}
					{/* ecliptic reference line */}
					<line x1={80} y1={960} x2={1000} y2={960} stroke="#2A3F52" strokeWidth={4} strokeDasharray="16 16" />
					{/* Sun */}
					<circle cx={sunX} cy={960} r={260} fill="url(#akSunHalo)" />
					<circle cx={sunX} cy={960} r={150} fill="url(#akSun)" />
					<text x={sunX} y={1245} textAnchor="middle" fill="#F2CE86" fontFamily="Georgia, serif" fontSize={44} letterSpacing={8} opacity={smoothstep(0.02, 0.14, p)}>
						SUN
					</text>
					{/* Moon travelling toward alignment */}
					<circle cx={moonX} cy={960} r={62} fill="#C9CFCF" stroke="#9AA3A8" strokeWidth={5} />
					<circle cx={moonX - 16} cy={944} r={12} fill="#A8B0B4" opacity={0.7} />
					<circle cx={moonX + 12} cy={974} r={9} fill="#A8B0B4" opacity={0.6} />
					<text x={moonX} y={845} textAnchor="middle" fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={38} letterSpacing={6} opacity={smoothstep(0.1, 0.24, p)}>
						MOON
					</text>
					{/* shadow cone from Moon to Earth once aligned */}
					{align > 0.02 ? (
						<path
							d={`M ${moonX + 50} 928 L ${earthX - 78} 918 L ${earthX - 78} 1002 L ${moonX + 50} 992 Z`}
							fill="url(#akShadow)"
							opacity={align}
						/>
					) : null}
					{/* Earth */}
					<circle cx={earthX} cy={960} r={96} fill="#3E6FA0" stroke="#6FA3D1" strokeWidth={5} />
					<path d="M 770 930 C 800 915, 830 935, 850 925 C 866 918, 880 930, 892 942" stroke="#5C8F62" strokeWidth={16} fill="none" opacity={0.85} />
					<path d="M 780 995 C 815 1010, 850 990, 885 1002" stroke="#5C8F62" strokeWidth={14} fill="none" opacity={0.8} />
					<text x={earthX} y={1155} textAnchor="middle" fill="#9FC6E8" fontFamily="Georgia, serif" fontSize={42} letterSpacing={7} opacity={smoothstep(0.06, 0.2, p)}>
						EARTH
					</text>
					{/* alignment flash + label */}
					<g opacity={align}>
						<circle cx={moonX} cy={960} r={62 + 30 * (1 - align)} fill="none" stroke="#FFF3D8" strokeWidth={6} opacity={0.8} />
						<rect x={266} y={1360} width={548} height={190} rx={16} fill="#07131F" opacity={0.9} stroke="#E8B865" strokeWidth={4} />
						<text x={540} y={1440} textAnchor="middle" fill="#F2CE86" fontFamily="Georgia, serif" fontSize={58} letterSpacing={8}>
							SAROS CYCLE
						</text>
						<text x={540} y={1508} textAnchor="middle" fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={42} letterSpacing={4}>
							18 YEARS · 11 DAYS
						</text>
					</g>
					{/* title */}
					<text x={540} y={330} textAnchor="middle" fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={54} letterSpacing={9} opacity={smoothstep(0, 0.1, p)}>
						PREDICTING ECLIPSES
					</text>
					{/* moon-phase indicator strip */}
					<g opacity={smoothstep(0.7, 0.84, p)}>
						<text x={540} y={1652} textAnchor="middle" fill="#8FB2CE" fontFamily="Georgia, serif" fontSize={34} letterSpacing={5}>
							THE MECHANISM TRACKED EVERY LUNAR PHASE
						</text>
					</g>
				</svg>
			) : null}

			{mode === 'cycle_dial' ? (
				<svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<radialGradient id="akDialCore" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#FFF3D8" />
							<stop offset="45%" stopColor="#E8B865" />
							<stop offset="100%" stopColor="#8A5F2E" />
						</radialGradient>
						<radialGradient id="akDialGlow" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#E8B865" stopOpacity="0.55" />
							<stop offset="100%" stopColor="#E8B865" stopOpacity="0" />
						</radialGradient>
					</defs>
					<rect x={0} y={0} width={1080} height={1920} fill="#0A1524" />
					{/* deep field specks */}
					{useMemo(() => {
						const rand = mulberry32(76);
						return Array.from({length: 60}, (_, i) => ({id: i, x: rand() * 1080, y: 200 + rand() * 1500, r: 1.5 + rand() * 3, o: 0.15 + rand() * 0.4}));
					}, []).map((sp) => (
						<circle key={sp.id} cx={sp.x} cy={sp.y} r={sp.r} fill="#9FC6E8" opacity={sp.o} />
					))}
					<circle cx={540} cy={980} r={470} fill="url(#akDialGlow)" />
					{/* concentric dials */}
					{dials.map((d, di) => {
						const rot = t * d.speed * 360 + di * 24;
						const on = smoothstep(0.05 + di * 0.16, 0.22 + di * 0.16, p);
						const arcLen = d.span * 0.85 * on;
						const C = TWO_PI * d.r;
						return (
							<g key={d.label} opacity={on}>
								{/* dial ring */}
								<circle cx={540} cy={980} r={d.r} fill="none" stroke={di === 1 ? '#5E8276' : '#8A6B3E'} strokeWidth={di === 0 ? 16 : 12} />
								{/* travelling arc indicator */}
								<circle
									cx={540}
									cy={980}
									r={d.r}
									fill="none"
									stroke={di === 1 ? '#7FA79A' : '#F2CE86'}
									strokeWidth={di === 0 ? 22 : 16}
									strokeDasharray={`${arcLen * C} ${C}`}
									strokeDashoffset={-rot * (C / 360) * 0.4}
									strokeLinecap="round"
									opacity={0.95}
								/>
								{/* tick marks rotating with the dial */}
								<g transform={`rotate(${rot} 540 980)`}>
									{Array.from({length: d.ticks}, (_, i) => {
										const a = (i / d.ticks) * TWO_PI;
										const x0 = 540 + Math.cos(a) * (d.r - 26);
										const y0 = 980 + Math.sin(a) * (d.r - 26);
										const x1 = 540 + Math.cos(a) * (d.r + 26);
										const y1 = 980 + Math.sin(a) * (d.r + 26);
										return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#DCE8F2" strokeWidth={i % 4 === 0 ? 8 : 4} opacity={0.85} />;
									})}
								</g>
								{/* label plaque riding the ring top */}
								<g>
									<rect x={540 - 200} y={980 - d.r - 74} width={400} height={86} rx={12} fill="#07131F" opacity={0.9} stroke="#E8B865" strokeWidth={3} />
									<text x={540} y={980 - d.r - 16} textAnchor="middle" fill="#F2CE86" fontFamily="Georgia, serif" fontSize={44} letterSpacing={6}>
										{d.label}
									</text>
								</g>
							</g>
						);
					})}
					{/* core */}
					<circle cx={540} cy={980} r={86} fill="url(#akDialCore)" />
					<circle cx={540} cy={980} r={86} fill="none" stroke="#FFF3D8" strokeWidth={5} opacity={0.8} />
					<text x={540} y={1600} textAnchor="middle" fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={48} letterSpacing={8} opacity={smoothstep(0.4, 0.56, p)}>
						2,000 YEARS OF CYCLES
					</text>
					<text x={540} y={1668} textAnchor="middle" fill="#8FB2CE" fontFamily="Georgia, serif" fontSize={34} letterSpacing={4} opacity={smoothstep(0.5, 0.66, p)}>
						SUN · MOON · ECLIPSES · CALENDAR
					</text>
					<text x={540} y={330} textAnchor="middle" fill="#DCE8F2" fontFamily="Georgia, serif" fontSize={54} letterSpacing={9} opacity={smoothstep(0, 0.1, p)}>
						ASTRONOMICAL DIALS
					</text>
				</svg>
			) : null}

			<AbsoluteFill
				style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.44) 100%)', pointerEvents: 'none'}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#E8B865" />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};
