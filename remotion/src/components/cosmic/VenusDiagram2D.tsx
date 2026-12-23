import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';

export type VenusDiagramMode = 'pressure_93x' | 'composition_cross_section' | 'comparison_bars';

export interface VenusDiagram2DProps {
	diagramMode?: VenusDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	pathPhase?: number;
	description?: string;
	narration?: string;
}

// Warm schematic language — same "explanation = diagram" continuity as the
// blueprint episodes, recolored to Venus's hostile orange/yellow/brown.
const BG = '#140B05';
const GRID = 'rgba(244,181,68,0.08)';
const LINE = '#E8C878';
const LINE_HI = '#FFF0C8';
const GOLD = '#F4B544';
const GOLD_HI = '#FFD980';
const WHITE = '#F5F7FF';
const ORANGE = '#E8862E';
const ALARM = '#FF5A4A';
const COLD = '#6FA8DC';
const ICE = '#CFE8F8';
const BROWN = '#8A5A34';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a: number, b: number, t: number) => {
	const x = clamp((t - a) / (b - a), 0, 1);
	return x * x * (3 - 2 * x);
};

const useProgress = () => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	return durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
};

/** Warm schematic grid + lit lower third. */
const SchematicFrame: React.FC = () => (
	<>
		<rect x={0} y={0} width={1080} height={1920} fill={BG} />
		{Array.from({length: 19}, (_, i) => (
			<line key={`v${i}`} x1={i * 60} y1={0} x2={i * 60} y2={1920} stroke={GRID} strokeWidth={2} />
		))}
		{Array.from({length: 33}, (_, i) => (
			<line key={`h${i}`} x1={0} y1={i * 60} x2={1080} y2={i * 60} stroke={GRID} strokeWidth={2} />
		))}
		<rect x={0} y={1400} width={1080} height={520} fill="rgba(244,181,68,0.05)" />
		<line x1={80} y1={1400} x2={1000} y2={1400} stroke={LINE} strokeWidth={4} opacity={0.4} />
		<rect x={48} y={48} width={984} height={1824} fill="none" stroke={LINE} strokeWidth={3} strokeDasharray="18 14" opacity={0.3} />
	</>
);

/** Standing human figure — educational line silhouette (non-graphic). */
const FigureGlyph: React.FC<{x: number; y: number; s: number; color: string; op?: number; fill?: string}> = ({x, y, s, color, op = 1, fill = 'none'}) => (
	<g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
		<circle cx={0} cy={-118} r={34} fill={fill} stroke={color} strokeWidth={6} />
		<path d="M -40 -78 Q 0 -60 40 -78 L 52 10 Q 0 30 -52 10 Z" fill={fill} stroke={color} strokeWidth={6} strokeLinejoin="round" />
		<line x1={-44} y1={-58} x2={-84} y2={10} stroke={color} strokeWidth={6} strokeLinecap="round" />
		<line x1={44} y1={-58} x2={84} y2={10} stroke={color} strokeWidth={6} strokeLinecap="round" />
		<line x1={-24} y1={24} x2={-34} y2={110} stroke={color} strokeWidth={7} strokeLinecap="round" />
		<line x1={24} y1={24} x2={34} y2={110} stroke={color} strokeWidth={7} strokeLinecap="round" />
	</g>
);

// ---------------------------------------------------------------------------
// Mode 1 — pressure_93x: chamber squeezes to 93×, ocean-depth comparison
// ---------------------------------------------------------------------------

const Pressure93xDiagram: React.FC<{p: number}> = ({p}) => {
	const chamberIn = 0.35 + 0.65 * smoothstep(0.0, 0.1, p);
	const figureIn = smoothstep(0.07, 0.2, p);
	const gaugeIn = smoothstep(0.12, 0.28, p);
	const sweep = smoothstep(0.3, 0.74, p);
	const value = 93 * sweep + (sweep > 0.96 ? Math.sin(p * 40) * 0.4 : 0);
	const angle = -90 + (value / 100) * 180;
	const crush = sweep > 0.7;
	const oceanIn = smoothstep(0.6, 0.8, p);
	const verdict = smoothstep(0.84, 0.96, p);
	const macro = 1 + smoothstep(0.18, 0.95, p) * 0.24;

	// inward compression rings (Venus squeezes)
	const rings = [0, 1, 2].map((i) => {
		const ph = ((p * 2.6 + i * 0.34) % 1);
		return {r: 360 - ph * 210, op: (1 - ph) * 0.6 * sweep};
	});

	// gauge ticks 0..100
	const ticks = Array.from({length: 11}, (_, i) => {
		const a = (-90 + i * 18) * (Math.PI / 180);
		const inner = i % 5 === 0 ? 148 : 162;
		return {
			x1: 540 + Math.cos(a - Math.PI / 2) * inner,
			y1: 640 + Math.sin(a - Math.PI / 2) * inner,
			x2: 540 + Math.cos(a - Math.PI / 2) * 186,
			y2: 640 + Math.sin(a - Math.PI / 2) * 186,
			label: i % 5 === 0 ? String(i * 10) : null,
			lx: 540 + Math.cos(a - Math.PI / 2) * 214,
			ly: 640 + Math.sin(a - Math.PI / 2) * 214 + 12,
		};
	});

	return (
		<svg viewBox="0 0 1080 1920" width="1080" height="1920">
			<SchematicFrame />
			<g transform={`translate(540,1000) scale(${macro}) translate(-540,-1000)`}>
				{/* chamber */}
				<g opacity={chamberIn}>
					<rect x={250} y={840} width={580} height={640} rx={40} fill="rgba(244,181,68,0.05)" stroke={LINE} strokeWidth={8} />
					<rect x={286} y={876} width={508} height={568} rx={28} fill="none" stroke={LINE} strokeWidth={4} strokeDasharray="16 12" opacity={0.7} />
					<rect x={210} y={1480} width={660} height={70} rx={16} fill="rgba(244,181,68,0.1)" stroke={LINE} strokeWidth={6} />
					{/* hydraulic pistons */}
					{[[236, 1160, 1], [844, 1160, -1]].map(([px, py, dir], i) => (
						<g key={i} opacity={sweep}>
							<rect x={dir === 1 ? (px as number) - 120 : (px as number)} y={(py as number) - 26} width={120} height={52} rx={10} fill="rgba(232,200,120,0.16)" stroke={LINE} strokeWidth={5} />
							<line
								x1={(px as number) + (dir === 1 ? 0 : 0)}
								y1={py as number}
								x2={(px as number) + ((dir as number) * 70) * (0.4 + sweep * 0.6)}
								y2={py as number}
								stroke={GOLD_HI}
								strokeWidth={10}
								strokeLinecap="round"
							/>
						</g>
					))}
					{/* glass sheen */}
					<path d="M 330 900 L 420 900 L 330 1440 L 300 1440 Z" fill="rgba(255,240,200,0.14)" />
				</g>

				{/* figure inside — compresses subtly (non-graphic) */}
				<g opacity={figureIn}>
					<FigureGlyph
						x={540}
						y={1215 + sweep * 8}
						s={2.05 * (1 - sweep * 0.05)}
						color={crush ? '#FFB4A8' : LINE_HI}
						fill={crush ? 'rgba(255,90,74,0.1)' : 'rgba(244,181,68,0.06)'}
					/>
				</g>

				{/* inward compression arrows */}
				{sweep > 0.15
					? [[360, 1160, 470, 1160], [720, 1160, 610, 1160], [540, 940, 540, 1030], [430, 1420, 480, 1360], [650, 1420, 600, 1360]].map(
							([x1, y1, x2, y2], i) => {
								const ext = 0.55 + 0.45 * Math.sin(p * 16 + i);
								const mx = x1 + (x2 - x1) * ext;
								const my = y1 + (y2 - y1) * ext;
								const ang = Math.atan2(my - y1, mx - x1);
								const hx = mx - Math.cos(ang - 0.5) * 24;
								const hy = my - Math.sin(ang - 0.5) * 24;
								const hx2 = mx - Math.cos(ang + 0.5) * 24;
								const hy2 = my - Math.sin(ang + 0.5) * 24;
								return (
									<g key={i} stroke={crush ? ALARM : GOLD} strokeWidth={8} strokeLinecap="round" fill="none" opacity={0.9}>
										<line x1={x1} y1={y1} x2={mx} y2={my} />
										<path d={`M ${hx} ${hy} L ${mx} ${my} L ${hx2} ${hy2}`} />
									</g>
								);
						  },
					  )
					: null}

				{/* gauge */}
				<g opacity={gaugeIn}>
					<circle cx={540} cy={640} r={210} fill="rgba(20,11,5,0.88)" stroke={crush ? ALARM : LINE} strokeWidth={8} />
					{ticks.map((tk, i) => (
						<g key={i}>
							<line x1={tk.x1} y1={tk.y1} x2={tk.x2} y2={tk.y2} stroke={i > 7 ? ALARM : LINE_HI} strokeWidth={i % 5 === 0 ? 8 : 5} />
							{tk.label ? (
								<text x={tk.lx} y={tk.ly} fill={BROWN} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={30} textAnchor="middle">
									{tk.label}
								</text>
							) : null}
						</g>
					))}
					<path d="M 700 706 A 210 210 0 0 0 716 566" fill="none" stroke={ALARM} strokeWidth={14} opacity={0.85} />
					<g transform={`rotate(${angle} 540 640)`}>
						<line x1={540} y1={640} x2={540} y2={478} stroke={crush ? ALARM : GOLD_HI} strokeWidth={12} strokeLinecap="round" />
						<circle cx={540} cy={640} r={26} fill={crush ? ALARM : GOLD} />
					</g>
					<rect x={415} y={700} width={250} height={84} rx={14} fill="rgba(20,11,5,0.92)" stroke={crush ? ALARM : LINE} strokeWidth={5} />
					<text x={540} y={762} fill={crush ? ALARM : GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={56} textAnchor="middle">
						{value.toFixed(0)}×
					</text>
				</g>

				{/* compression rings squeezing inward */}
				{sweep > 0.05
					? rings.map((r, i) => (
							<circle key={i} cx={540} cy={1160} r={Math.max(r.r, 120)} fill="none" stroke={crush ? ALARM : ORANGE} strokeWidth={6} opacity={r.op} />
					  ))
					: null}
			</g>

			{/* ocean-depth comparison builds in the lower third */}
			<g opacity={oceanIn}>
				{[0, 1, 2, 3].map((i) => (
					<path
						key={i}
						d={`M 120 ${1500 + i * 44} Q ${270 + Math.sin(p * 8 + i) * 26} ${1478 + i * 44} 420 ${1500 + i * 44} T 720 ${1500 + i * 44} T 980 ${1500 + i * 44}`}
						fill="none"
						stroke={i % 2 ? COLD : ICE}
						strokeWidth={5}
						opacity={0.75 - i * 0.12}
					/>
				))}
				<line x1={870} y1={1470} x2={870} y2={1660} stroke={COLD} strokeWidth={7} strokeLinecap="round" />
				<path d="M 846 1630 L 870 1668 L 894 1630" fill="none" stroke={COLD} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
			</g>

			{/* caption strip */}
			<text x={540} y={1712} fill={BROWN} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle" opacity={sweep > 0.4 ? 1 : 0}>
				93× Earth's sea-level pressure
			</text>
			<text x={540} y={1786} fill={verdict > 0.5 ? ALARM : GOLD} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle" opacity={oceanIn}>
				{verdict > 0.5 ? 'crushing — like the deep ocean' : 'like diving beneath the sea'}
			</text>
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode 2 — composition_cross_section: CO2 column + sulfuric acid clouds
// ---------------------------------------------------------------------------

const CompositionCrossSection: React.FC<{p: number}> = ({p}) => {
	const surfaceIn = 0.4 + 0.6 * smoothstep(0.0, 0.1, p);
	const co2In = smoothstep(0.08, 0.3, p);
	const hazeIn = smoothstep(0.3, 0.5, p);
	const acidIn = smoothstep(0.48, 0.7, p);
	const warnIn = smoothstep(0.74, 0.9, p);
	// vertical pan: camera rises from the surface to the cloud tops
	const pan = smoothstep(0.1, 0.9, p) * 640;

	// CO2 molecules drifting in the dense lower column
	const co2 = Array.from({length: 12}, (_, i) => {
		const ph = (i * 0.63 + p * 2.4) % 1;
		const x = 160 + ((i * 173) % 780) + Math.sin(i * 2.1 + p * 12) * 30;
		const y = 1460 - ph * 520;
		return {x, y, s: 0.85 + (i % 3) * 0.2, op: co2In * (0.5 + 0.5 * Math.sin(p * 18 + i))};
	});
	// sulfuric droplets falling from the cloud band
	const drops = Array.from({length: 9}, (_, i) => {
		const ph = (i * 0.21 + p * 2.9) % 1;
		const x = 150 + ((i * 137) % 800);
		const y = 560 + ph * 420;
		return {x, y, op: acidIn * (1 - ph * 0.55)};
	});

	return (
		<svg viewBox="0 0 1080 1920" width="1080" height="1920">
			<SchematicFrame />
			<g transform={`translate(0,${pan})`}>
				{/* surface */}
				<g opacity={surfaceIn}>
					<path d="M 0 1660 Q 270 1620 540 1652 T 1080 1640 L 1080 1920 L 0 1920 Z" fill="rgba(138,90,52,0.35)" stroke={LINE} strokeWidth={5} />
					{[0, 1, 2, 3, 4].map((i) => (
						<line key={i} x1={90 + i * 220} y1={1700 + (i % 2) * 30} x2={170 + i * 200} y2={1740 + (i % 3) * 26} stroke={BROWN} strokeWidth={5} opacity={0.7} />
					))}
				</g>

				{/* dense CO2 lower atmosphere band */}
				<g opacity={co2In}>
					<rect x={90} y={980} width={900} height={640} rx={30} fill="rgba(232,134,46,0.1)" stroke={LINE} strokeWidth={5} strokeDasharray="18 12" />
					{co2.map((m, i) => (
						<g key={`c${i}`} opacity={m.op} transform={`translate(${m.x},${m.y}) scale(${m.s})`}>
							<circle cx={-22} cy={0} r={13} fill={ORANGE} />
							<circle cx={0} cy={0} r={11} fill="#5A6070" />
							<circle cx={22} cy={0} r={13} fill={ORANGE} />
						</g>
					))}
					{/* CO2 chip — layer label */}
					<g opacity={smoothstep(0.2, 0.34, p)}>
						<rect x={122} y={1030} width={230} height={92} rx={16} fill="rgba(232,134,46,0.16)" stroke={ORANGE} strokeWidth={5} />
						<text x={237} y={1094} fill={ORANGE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={52} textAnchor="middle">
							CO₂
						</text>
					</g>
				</g>

				{/* mid haze layer */}
				<g opacity={hazeIn}>
					<rect x={90} y={700} width={900} height={270} rx={26} fill="rgba(244,181,68,0.09)" stroke={LINE} strokeWidth={4} strokeDasharray="14 10" opacity={0.85} />
					{[0, 1, 2].map((i) => (
						<path key={i} d={`M 140 ${770 + i * 70} Q ${330 + Math.sin(p * 7 + i) * 40} ${744 + i * 70} 540 ${770 + i * 70} T 940 ${770 + i * 70}`} fill="none" stroke={GOLD} strokeWidth={4} opacity={0.4} />
					))}
				</g>

				{/* sulfuric acid cloud band */}
				<g opacity={acidIn}>
					<rect x={70} y={330} width={940} height={360} rx={34} fill="rgba(232,212,74,0.13)" stroke={ACID_LIKE} strokeWidth={5} />
					{[0, 1, 2, 3, 4, 5].map((i) => (
						<ellipse key={i} cx={160 + i * 160} cy={430 + (i % 3) * 70} rx={92 - (i % 3) * 14} ry={44} fill="rgba(232,212,74,0.25)" stroke={GOLD} strokeWidth={4} />
					))}
					{/* H2SO4 chip */}
					<g opacity={smoothstep(0.56, 0.7, p)}>
						<rect x={640} y={250} width={330} height={92} rx={16} fill="rgba(232,212,74,0.16)" stroke={GOLD} strokeWidth={5} />
						<text x={805} y={314} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={50} textAnchor="middle">
							H₂SO₄
						</text>
					</g>
					{/* falling acid droplets */}
					{drops.map((d, i) => (
						<g key={`d${i}`} opacity={d.op}>
							<ellipse cx={d.x} cy={d.y} rx={7} ry={11} fill={ACID_LIKE} />
							<line x1={d.x} y1={d.y - 24} x2={d.x} y2={d.y - 9} stroke={ACID_LIKE} strokeWidth={4} opacity={0.5} />
						</g>
					))}
				</g>

				{/* chemical hiss wisps at the top */}
				<g opacity={warnIn * 0.8}>
					{[0, 1, 2].map((i) => (
						<path
							key={i}
							d={`M ${240 + i * 300} 300 q ${30 + Math.sin(p * 12 + i) * 20} -60 ${-10 + Math.cos(p * 9 + i) * 24} -120`}
							fill="none"
							stroke={LINE_HI}
							strokeWidth={5}
							strokeDasharray="16 12"
							opacity={0.6}
						/>
					))}
				</g>
			</g>

			{/* stage captions — lower third stays lit */}
			<text x={540} y={1636} fill={warnIn > 0.5 ? ALARM : GOLD} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle" opacity={acidIn}>
				{warnIn > 0.5 ? 'sulfuric acid clouds' : 'clouds of sulfuric acid'}
			</text>
			{/* rising stage dots */}
			{[0, 1, 2].map((i) => (
				<circle key={i} cx={506 + i * 34} cy={1730} r={10} fill={i === 0 ? (co2In > 0.3 ? GOLD : 'rgba(244,181,68,0.2)') : i === 1 ? (hazeIn > 0.3 ? GOLD : 'rgba(244,181,68,0.2)') : acidIn > 0.3 ? GOLD : 'rgba(244,181,68,0.2)'} />
			))}
		</svg>
	);
};

const ACID_LIKE = '#E8D44A';

// ---------------------------------------------------------------------------
// Mode 3 — comparison_bars: Mars vs Venus, habitable margin razor-thin
// ---------------------------------------------------------------------------

const ComparisonBarsDiagram: React.FC<{p: number}> = ({p}) => {
	const tempIn = 0.3 + 0.7 * smoothstep(0.0, 0.16, p);
	const pressIn = smoothstep(0.3, 0.56, p);
	const marginIn = smoothstep(0.6, 0.8, p);
	const verdictIn = smoothstep(0.82, 0.95, p);

	// bar geometry — Venus bars run far past the safe margin
	const tempV = smoothstep(0.1, 0.34, p); // 465°C
	const tempM = smoothstep(0.14, 0.38, p); // -63°C (tiny toward zero)
	const pressV = smoothstep(0.36, 0.6, p); // 93×
	const pressM = smoothstep(0.4, 0.64, p); // 0.006× (invisible)

	const BAR_X = 300;
	const BAR_W = 660;
	const tempVLen = Math.max(tempV * BAR_W, 6);
	const tempMLen = Math.max(tempM * 62, 6);
	const pressVLen = Math.max(pressV * BAR_W, 6);
	const pressMLen = Math.max(pressM * 10, 5);

	const count = (v: number, digits = 0) => (v).toFixed(digits);

	return (
		<svg viewBox="0 0 1080 1920" width="1080" height="1920">
			<SchematicFrame />

			{/* panel 1 — temperature */}
			<g opacity={tempIn}>
				<text x={140} y={360} fill={LINE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44}>
					SURFACE HEAT
				</text>
				{/* Venus row */}
				<circle cx={210} cy={480} r={44} fill="rgba(232,134,46,0.3)" stroke={ORANGE} strokeWidth={5} />
				<text x={210} y={495} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={36} textAnchor="middle">
					V
				</text>
				<rect x={BAR_X} y={446} width={BAR_W} height={70} rx={14} fill="rgba(244,181,68,0.1)" stroke={LINE} strokeWidth={4} />
				<rect x={BAR_X} y={446} width={tempVLen} height={70} rx={14} fill={ORANGE} opacity={0.9} />
				<text x={tempVLen > 260 ? BAR_X + tempVLen - 18 : BAR_X + tempVLen + 18} y={497} fill={tempVLen > 260 ? '#2A1206' : GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={46} textAnchor={tempVLen > 260 ? 'end' : 'start'}>
					{count(tempV * 465)}°C
				</text>
				{/* Mars row */}
				<circle cx={210} cy={640} r={44} fill="rgba(111,168,220,0.25)" stroke={COLD} strokeWidth={5} />
				<text x={210} y={655} fill={ICE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={36} textAnchor="middle">
					M
				</text>
				<rect x={BAR_X} y={606} width={BAR_W} height={70} rx={14} fill="rgba(111,168,220,0.1)" stroke={LINE} strokeWidth={4} />
				<rect x={BAR_X} y={606} width={tempMLen} height={70} rx={14} fill={COLD} opacity={0.9} />
				<text x={BAR_X + tempMLen + 18} y={657} fill={ICE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="start">
					{tempM > 0.05 ? `${count(-63 * tempM)}°C` : '−63°C'}
				</text>
			</g>

			{/* panel 2 — pressure */}
			<g opacity={pressIn}>
				<text x={140} y={900} fill={LINE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44}>
					SURFACE PRESSURE
				</text>
				{/* habitable margin line — where Earth sits */}
				<g opacity={marginIn}>
					<line x1={BAR_X + 40} y1={930} x2={BAR_X + 40} y2={1330} stroke={GOLD_HI} strokeWidth={6} strokeDasharray="14 12" />
					<text x={BAR_X + 56} y={1370} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={34}>
						habitable
					</text>
				</g>
				{/* Venus row */}
				<circle cx={210} cy={1030} r={44} fill="rgba(232,134,46,0.3)" stroke={ORANGE} strokeWidth={5} />
				<text x={210} y={1045} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={36} textAnchor="middle">
					V
				</text>
				<rect x={BAR_X} y={996} width={BAR_W} height={70} rx={14} fill="rgba(244,181,68,0.1)" stroke={LINE} strokeWidth={4} />
				<rect x={BAR_X} y={996} width={pressVLen} height={70} rx={14} fill={ORANGE} opacity={0.9} />
				<text x={pressVLen > 260 ? BAR_X + pressVLen - 18 : BAR_X + pressVLen + 18} y={1047} fill={pressVLen > 260 ? '#2A1206' : GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={46} textAnchor={pressVLen > 260 ? 'end' : 'start'}>
					{count(pressV * 93)}×
				</text>
				{/* Mars row */}
				<circle cx={210} cy={1190} r={44} fill="rgba(111,168,220,0.25)" stroke={COLD} strokeWidth={5} />
				<text x={210} y={1205} fill={ICE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={36} textAnchor="middle">
					M
				</text>
				<rect x={BAR_X} y={1156} width={BAR_W} height={70} rx={14} fill="rgba(111,168,220,0.1)" stroke={LINE} strokeWidth={4} />
				<rect x={BAR_X} y={1156} width={pressMLen} height={70} rx={14} fill={COLD} opacity={0.9} />
				<text x={BAR_X + pressMLen + 18} y={1207} fill={ICE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="start">
					0.006×
				</text>
			</g>

			{/* hostile overshoot pulse — Venus bars sail past habitable */}
			{marginIn > 0.4 ? (
				<circle cx={BAR_X + 40} cy={1031} r={26 + Math.sin(p * 22) * 6} fill="none" stroke={ALARM} strokeWidth={5} opacity={0.7} />
			) : null}

			{/* verdict strip */}
			<text x={540} y={1560} fill={BROWN} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle" opacity={pressIn}>
				both worlds hostile — habitable margin razor-thin
			</text>
			<text x={540} y={1636} fill={verdictIn > 0.5 ? ALARM : GOLD} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle" opacity={verdictIn}>
				{verdictIn > 0.5 ? 'neither is survivable unprotected' : 'thin air vs crushing pressure'}
			</text>
			{/* animated trend chevrons */}
			{[0, 1, 2].map((i) => (
				<g key={i} opacity={0.5 + 0.5 * Math.sin(p * 14 - i * 0.9)}>
					<path d={`M ${470 + i * 70} 1740 l 26 26 l 26 -26`} fill="none" stroke={GOLD} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
				</g>
			))}
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export const VenusDiagram2D: React.FC<VenusDiagram2DProps> = (props) => {
	const pRaw = useProgress();
	const {durationInFrames} = useVideoConfig();
	const mode: VenusDiagramMode = props.diagramMode ?? 'pressure_93x';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	return (
		<AbsoluteFill style={{backgroundColor: BG, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			{mode === 'pressure_93x' ? <Pressure93xDiagram p={p} /> : null}
			{mode === 'composition_cross_section' ? <CompositionCrossSection p={p} /> : null}
			{mode === 'comparison_bars' ? <ComparisonBarsDiagram p={p} /> : null}
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at 50% 76%, rgba(244,181,68,0.08) 0%, rgba(0,0,0,0) 55%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#F4B544" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
