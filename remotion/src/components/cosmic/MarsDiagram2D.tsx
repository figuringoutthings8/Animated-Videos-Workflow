import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';

export type MarsDiagramMode = 'lungs_breath' | 'pressure_story';

export interface MarsDiagram2DProps {
	diagramMode?: MarsDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	pathPhase?: number;
	description?: string;
	narration?: string;
}

// Blueprint style — EP16's technical reads (respiratory schematic, pressure
// chamber) are instrument diagrams, so the same clean line-work language as the
// EP15 definitions keeps the series' "explanation = blueprint" continuity.
const BP_BG = '#0A1424';
const BP_GRID = 'rgba(159,216,242,0.09)';
const BP_LINE = '#9FD8F2';
const BP_LINE_HI = '#CFEDFB';
const GOLD = '#F5B942';
const GOLD_HI = '#FFD980';
const WHITE = '#F5F7FF';
const SLATE = '#8A97C4';
const RUST = '#E0784A';
const ALARM = '#FF5A4A';
const COLD = '#6FA8DC';
const ICE = '#CFE8F8';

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

/** Blueprint grid backdrop + lit lower third. */
const BlueprintFrame: React.FC = () => (
	<>
		<rect x={0} y={0} width={1080} height={1920} fill={BP_BG} />
		{Array.from({length: 19}, (_, i) => (
			<line key={`v${i}`} x1={i * 60} y1={0} x2={i * 60} y2={1920} stroke={BP_GRID} strokeWidth={2} />
		))}
		{Array.from({length: 33}, (_, i) => (
			<line key={`h${i}`} x1={0} y1={i * 60} x2={1080} y2={i * 60} stroke={BP_GRID} strokeWidth={2} />
		))}
		<rect x={0} y={1400} width={1080} height={520} fill="rgba(159,216,242,0.05)" />
		<line x1={80} y1={1400} x2={1000} y2={1400} stroke={BP_LINE} strokeWidth={4} opacity={0.4} />
		<rect x={48} y={48} width={984} height={1824} fill="none" stroke={BP_LINE} strokeWidth={3} strokeDasharray="18 14" opacity={0.35} />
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
// Mode 1 — lungs_breath: respiratory schematic, CO2 crowds, O2 can't get in
// ---------------------------------------------------------------------------

const LungsBreathDiagram: React.FC<{p: number}> = ({p}) => {
	const torsoIn = smoothstep(0.0, 0.14, p);
	const lungsIn = smoothstep(0.1, 0.32, p);
	const co2In = smoothstep(0.3, 0.48, p);
	const o2In = smoothstep(0.44, 0.6, p);
	const fail = smoothstep(0.74, 0.9, p);
	const zoom = 1 + smoothstep(0.3, 0.95, p) * 0.34; // camera zooms into the lungs
	const breath = 1 + Math.sin(p * 26) * 0.035 * (1 - fail * 0.7);
	const lungFill = `rgba(224,120,90,${0.12 + fail * 0.16})`;

	// CO2 molecules drifting down the trachea (crowding)
	const co2 = Array.from({length: 9}, (_, i) => {
		const ph = (i * 0.71 + p * 3.2) % 1;
		const x = 540 + Math.sin(i * 2.4 + p * 14) * (34 + i * 6);
		const y = 330 + ph * 560;
		return {x, y, s: 0.8 + (i % 3) * 0.22, op: co2In * (0.55 + 0.45 * Math.sin(p * 20 + i))};
	});
	// O2 molecules approaching but deflecting
	const o2 = Array.from({length: 5}, (_, i) => {
		const ph = (i * 0.2 + p * 2.4) % 1;
		const deflect = smoothstep(0.62, 0.78, p);
		const x = 540 + (i - 2) * 66 + deflect * (i - 2) * 90;
		const y = 1480 - ph * 720 + deflect * 160 * Math.sin(i * 2);
		return {x, y, s: 0.9, op: o2In * (1 - ph * 0.4) * (1 - fail * 0.5)};
	});

	return (
		<svg viewBox="0 0 1080 1920" width="1080" height="1920">
			<BlueprintFrame />
			<g transform={`translate(540,860) scale(${zoom}) translate(-540,-860)`}>
				{/* head + torso outline */}
				<g opacity={torsoIn}>
					<circle cx={540} cy={330} r={96} fill="rgba(159,216,242,0.05)" stroke={BP_LINE} strokeWidth={6} />
					<path d="M 400 470 Q 540 520 680 470 L 730 1160 Q 540 1230 350 1160 Z" fill="rgba(159,216,242,0.04)" stroke={BP_LINE} strokeWidth={6} strokeLinejoin="round" />
					{/* trachea */}
					<line x1={540} y1={430} x2={540} y2={640} stroke={BP_LINE_HI} strokeWidth={16} strokeLinecap="round" opacity={lungsIn} />
					<path d="M 540 640 L 462 730 M 540 640 L 618 730" stroke={BP_LINE_HI} strokeWidth={13} strokeLinecap="round" opacity={lungsIn} fill="none" />
				</g>

				{/* lungs — two lobes build in */}
				<g opacity={lungsIn} transform={`translate(540,900) scale(${breath}) translate(-540,-900)`}>
					<path
						d="M 505 720 Q 380 760 350 940 Q 330 1110 430 1150 Q 515 1165 520 1020 Q 525 860 505 720 Z"
						fill={lungFill}
						stroke={fail > 0.5 ? ALARM : BP_LINE_HI}
						strokeWidth={7}
					/>
					<path
						d="M 575 720 Q 700 760 730 940 Q 750 1110 650 1150 Q 565 1165 560 1020 Q 555 860 575 720 Z"
						fill={lungFill}
						stroke={fail > 0.5 ? ALARM : BP_LINE_HI}
						strokeWidth={7}
					/>
					{/* bronchi tree */}
					{[[468, 800, 420, 880], [468, 860, 405, 960], [468, 930, 415, 1030], [612, 800, 660, 880], [612, 860, 675, 960], [612, 930, 665, 1030]].map(
						([x1, y1, x2, y2], i) => (
							<line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={BP_LINE} strokeWidth={7 - (i % 3)} strokeLinecap="round" opacity={0.85} />
						),
					)}
					{/* alveoli sparkles */}
					{[0, 1, 2, 3, 4, 5].map((i) => (
						<circle
							key={i}
							cx={i < 3 ? 400 + i * 44 : 612 + (i - 3) * 44}
							cy={i % 2 ? 1060 : 1000}
							r={9 + Math.sin(p * 24 + i) * 2}
							fill="none"
							stroke={fail > 0.5 ? ALARM : ICE}
							strokeWidth={4}
							opacity={0.7}
						/>
					))}
				</g>

				{/* CO2 label chip — the shot's single text element */}
				<g opacity={co2In}>
					<rect x={82} y={560} width={210} height={92} rx={16} fill="rgba(255,90,74,0.14)" stroke={ALARM} strokeWidth={5} />
					<text x={187} y={624} fill={ALARM} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={52} textAnchor="middle">
						CO₂
					</text>
				</g>

				{/* CO2 molecules crowding in */}
				{co2.map((m, i) => (
					<g key={`c${i}`} opacity={m.op} transform={`translate(${m.x},${m.y}) scale(${m.s})`}>
						<circle cx={-22} cy={0} r={13} fill={ALARM} />
						<circle cx={0} cy={0} r={11} fill="#5A6070" />
						<circle cx={22} cy={0} r={13} fill={ALARM} />
						<line x1={-11} y1={0} x2={-11} y2={0} stroke={BP_LINE} strokeWidth={4} />
					</g>
				))}

				{/* O2 molecules — few, deflecting away */}
				{o2.map((m, i) => (
					<g key={`o${i}`} opacity={m.op} transform={`translate(${m.x},${m.y}) scale(${m.s})`}>
						<circle cx={-14} cy={0} r={13} fill={COLD} />
						<circle cx={14} cy={0} r={13} fill={COLD} />
						<line x1={-3} y1={0} x2={3} y2={0} stroke={ICE} strokeWidth={6} />
					</g>
				))}

				{/* failure pulse — chest X at the end */}
				<g opacity={fail * (0.55 + 0.45 * Math.sin(p * 30))}>
					<line x1={470} y1={840} x2={610} y2={980} stroke={ALARM} strokeWidth={12} strokeLinecap="round" />
					<line x1={610} y1={840} x2={470} y2={980} stroke={ALARM} strokeWidth={12} strokeLinecap="round" />
				</g>
			</g>

			{/* progress caption strip */}
			<text x={540} y={1520} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle" opacity={co2In}>
				unbreathable atmosphere — CO₂ dominates
			</text>
			<text x={540} y={1600} fill={fail > 0.5 ? ALARM : GOLD} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle" opacity={o2In}>
				{fail > 0.5 ? 'no breathable oxygen' : 'almost no O₂ available'}
			</text>
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode 2 — pressure_story: chamber schematic, gauge drops, figure vectors
// ---------------------------------------------------------------------------

const PressureStoryDiagram: React.FC<{p: number}> = ({p}) => {
	const chamberIn = smoothstep(0.0, 0.12, p);
	const figureIn = smoothstep(0.08, 0.22, p);
	const gaugeIn = smoothstep(0.13, 0.3, p);
	// needle: 100% -> <1% over the beat, with a settle jitter
	const drop = smoothstep(0.36, 0.82, p);
	const value = 100 * (1 - drop) + (drop > 0.94 ? Math.sin(p * 40) * 0.4 : 0);
	const angle = -90 + (value / 100) * 180; // -90 (0) .. +90 (100)
	const red = drop > 0.72;
	const vectorsIn = smoothstep(0.5, 0.68, p);
	const impossible = smoothstep(0.86, 0.97, p);
	const macro = 1 + smoothstep(0.2, 0.95, p) * 0.22; // slow macro move

	// gauge ticks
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
			<BlueprintFrame />
			<g transform={`translate(540,1000) scale(${macro}) translate(-540,-1000)`}>
				{/* pressure chamber */}
				<g opacity={chamberIn}>
					<rect x={250} y={840} width={580} height={640} rx={40} fill="rgba(159,216,242,0.05)" stroke={BP_LINE} strokeWidth={8} />
					<rect x={286} y={876} width={508} height={568} rx={28} fill="none" stroke={BP_LINE} strokeWidth={4} strokeDasharray="16 12" opacity={0.7} />
					{/* chamber base + valves */}
					<rect x={210} y={1480} width={660} height={70} rx={16} fill="rgba(159,216,242,0.1)" stroke={BP_LINE} strokeWidth={6} />
					<circle cx={878} cy={1000} r={44} fill="none" stroke={BP_LINE} strokeWidth={7} />
					<line x1={878} y1={1000} x2={906} y2={972} stroke={GOLD} strokeWidth={8} strokeLinecap="round" opacity={drop} />
					{/* glass sheen */}
					<path d="M 330 900 L 420 900 L 330 1440 L 300 1440 Z" fill="rgba(207,237,251,0.16)" />
				</g>

				{/* figure inside the chamber */}
				<g opacity={figureIn}>
					<FigureGlyph x={540} y={1210} s={2.05} color={red ? '#FFB4A8' : BP_LINE_HI} fill={red ? 'rgba(255,90,74,0.08)' : 'rgba(159,216,242,0.06)'} />
				</g>

				{/* pressure vectors pulling outward from the body (educational, non-graphic) */}
				<g opacity={vectorsIn}>
					{[[540, 1030, 540, 940], [430, 1140, 344, 1120], [650, 1140, 736, 1120], [486, 1350, 440, 1430], [594, 1350, 640, 1430]].map(
						([x1, y1, x2, y2], i) => {
							const ext = 0.6 + 0.4 * Math.sin(p * 18 + i);
							const mx = x1 + (x2 - x1) * ext;
							const my = y1 + (y2 - y1) * ext;
							const ang = Math.atan2(my - y1, mx - x1);
							const hx = mx - Math.cos(ang - 0.5) * 26;
							const hy = my - Math.sin(ang - 0.5) * 26;
							const hx2 = mx - Math.cos(ang + 0.5) * 26;
							const hy2 = my - Math.sin(ang + 0.5) * 26;
							return (
								<g key={i} stroke={red ? ALARM : COLD} strokeWidth={8} strokeLinecap="round" fill="none">
									<line x1={x1} y1={y1} x2={mx} y2={my} />
									<path d={`M ${hx} ${hy} L ${mx} ${my} L ${hx2} ${hy2}`} />
								</g>
							);
						},
					)}
				</g>

				{/* big gauge */}
				<g opacity={gaugeIn}>
					<circle cx={540} cy={640} r={210} fill="rgba(10,20,36,0.85)" stroke={red ? ALARM : BP_LINE} strokeWidth={8} />
					{ticks.map((tk, i) => (
						<g key={i}>
							<line x1={tk.x1} y1={tk.y1} x2={tk.x2} y2={tk.y2} stroke={i > 7 ? ALARM : BP_LINE_HI} strokeWidth={i % 5 === 0 ? 8 : 5} />
							{tk.label ? (
								<text x={tk.lx} y={tk.ly} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={30} textAnchor="middle">
									{tk.label}
								</text>
							) : null}
						</g>
					))}
					{/* red zone arc */}
					<path d="M 392 746 A 210 210 0 0 1 396 546" fill="none" stroke={ALARM} strokeWidth={14} opacity={0.8} />
					{/* needle */}
					<g transform={`rotate(${angle} 540 640)`}>
						<line x1={540} y1={640} x2={540} y2={478} stroke={red ? ALARM : GOLD_HI} strokeWidth={12} strokeLinecap="round" />
						<circle cx={540} cy={640} r={26} fill={red ? ALARM : GOLD} />
					</g>
					{/* digital readout */}
					<rect x={415} y={700} width={250} height={84} rx={14} fill="rgba(10,20,36,0.9)" stroke={red ? ALARM : BP_LINE} strokeWidth={5} />
					<text x={540} y={762} fill={red ? ALARM : ICE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={54} textAnchor="middle">
						{value < 1 ? '<1' : value.toFixed(0)}%
					</text>
				</g>
			</g>

			{/* verdict line */}
			<text x={540} y={1668} fill={impossible > 0.5 ? ALARM : SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle" opacity={vectorsIn}>
				{impossible > 0.5 ? 'survival impossible without pressure' : 'fluids + tissues need pressure'}
			</text>
			{/* pulsing release rings from the valve */}
			{drop > 0.05
				? [0, 1].map((i) => {
						const ph = ((p * 3 + i * 0.5) % 1);
						return <circle key={i} cx={878} cy={1000} r={44 + ph * 150} fill="none" stroke={COLD} strokeWidth={6} opacity={(1 - ph) * 0.5 * drop} />;
				  })
				: null}
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export const MarsDiagram2D: React.FC<MarsDiagram2DProps> = (props) => {
	const pRaw = useProgress();
	const {durationInFrames} = useVideoConfig();
	const mode: MarsDiagramMode = props.diagramMode ?? 'lungs_breath';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	return (
		<AbsoluteFill style={{backgroundColor: BP_BG, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			{mode === 'lungs_breath' ? <LungsBreathDiagram p={p} /> : <PressureStoryDiagram p={p} />}
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at 50% 76%, rgba(159,216,242,0.08) 0%, rgba(0,0,0,0) 55%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#F5B942" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
