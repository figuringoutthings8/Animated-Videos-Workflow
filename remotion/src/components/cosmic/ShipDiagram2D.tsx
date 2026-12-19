import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';

export type ShipDiagramMode = 'continuity_material' | 'identity_balance';

export interface ShipDiagram2DProps {
	diagramMode?: ShipDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	/** 0 = first half of a shared build, 0.5 = second half, absent = full. */
	pathPhase?: number;
	description?: string;
	narration?: string;
}

// Blueprint style — the beat dissects the ship's identity as structure and
// definition, so clean technical line-work makes the two claims read as analysis.
const BP_BG = '#0A1B33';
const BP_GRID = 'rgba(159,216,242,0.10)';
const BP_LINE = '#9FD8F2';
const BP_LINE_HI = '#CFEDFB';
const GOLD = '#F5B942';
const GOLD_HI = '#FFD980';
const SILVER = '#C9D2E0';
const WHITE = '#F5F7FF';
const SLATE = '#8A97C4';
const WOOD = '#A9713B';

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

/** Blueprint grid backdrop + lit lower third (caption space never dead). */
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
		{/* dashed construction frame */}
		<rect x={48} y={48} width={984} height={1824} fill="none" stroke={BP_LINE} strokeWidth={3} strokeDasharray="18 14" opacity={0.35} />
	</>
);

/** Simple side-view ship glyph (line-work). */
const ShipGlyph: React.FC<{x: number; y: number; s: number; color: string; fill?: string; op?: number}> = ({x, y, s, color, fill = 'none', op = 1}) => (
	<g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
		<path d="M -70 0 L 70 0 L 54 26 L -54 26 Z" fill={fill} stroke={color} strokeWidth={5} strokeLinejoin="round" />
		<line x1={-30} y1={0} x2={-30} y2={-56} stroke={color} strokeWidth={5} />
		<line x1={24} y1={0} x2={24} y2={-64} stroke={color} strokeWidth={5} />
		<path d="M -30 -56 L 4 -50 L -30 -34 Z" fill={fill} stroke={color} strokeWidth={4} />
		<path d="M 24 -64 L 54 -56 L 24 -40 Z" fill={fill} stroke={color} strokeWidth={4} />
	</g>
);

/** Plank-stack glyph. */
const PlankStack: React.FC<{x: number; y: number; s: number; color: string; highlight?: number; op?: number}> = ({x, y, s, color, highlight = -1, op = 1}) => (
	<g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
		{[0, 1, 2, 3, 4].map((i) => (
			<rect
				key={i}
				x={-64}
				y={-58 + i * 24}
				width={128}
				height={18}
				rx={4}
				fill={i === highlight ? 'rgba(245,185,66,0.3)' : 'rgba(169,113,59,0.18)'}
				stroke={i === highlight ? GOLD_HI : color}
				strokeWidth={4}
			/>
		))}
	</g>
);

// ---------------------------------------------------------------------------
// Mode: continuity_material — left panel builds, camera tracks to the right panel
// ---------------------------------------------------------------------------

const ContinuityMaterialDiagram: React.FC<{p: number}> = ({p}) => {
	// side-to-side tracking: slide from the left panel to the right panel
	const pan = smoothstep(0.4, 0.62, p);
	const xShift = 44 - pan * 88;

	const leftIn = smoothstep(0.04, 0.2, p);
	const morph = (p * 3.2) % 1; // planks cycling = gradual replacement
	const circ = smoothstep(0.1, 0.42, p);

	const rightIn = smoothstep(0.5, 0.68, p);
	const stamp = smoothstep(0.78, 0.9, p);
	const tick = smoothstep(0.6, 0.78, p);

	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<BlueprintFrame />
			{/* headline stays fixed so the tracking move never crops it */}
			<text x={540} y={280} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={64} textAnchor="middle" opacity={smoothstep(0.01, 0.12, p)}>
				TWO SHIPS, TWO CLAIMS
			</text>
			<text x={540} y={356} fill={BP_LINE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={38} textAnchor="middle" opacity={smoothstep(0.03, 0.15, p) * 0.9}>
				what makes a ship the same ship?
			</text>
			<g transform={`translate(${xShift},0)`}>

				{/* LEFT — continuity through gradual replacement */}
				<g opacity={leftIn}>
					<rect x={90} y={470} width={400} height={800} rx={18} fill="rgba(10,27,51,0.7)" stroke={GOLD} strokeWidth={5} />
					<text x={290} y={545} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle">
						CONTINUITY
					</text>
					<text x={290} y={596} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={30} textAnchor="middle">
						one vessel, plank by plank
					</text>

					<ShipGlyph x={290} y={880} s={1.7} color={GOLD} fill="rgba(245,185,66,0.10)" op={0.5 + 0.5 * leftIn} />

					{/* morphing plank highlight — gradual replacement */}
					<rect
						x={290 - 119 + (Math.floor(morph * 5) % 5) * 48}
						y={880 + 26 * 1.7 - 12}
						width={44}
						height={16}
						rx={3}
						fill={GOLD_HI}
						opacity={0.95}
					/>

					{/* circular arrow = ongoing process */}
					<path
						d="M 175 1120 A 115 80 0 0 1 405 1120"
						fill="none"
						stroke={GOLD}
						strokeWidth={7}
						strokeDasharray={400}
						strokeDashoffset={400 * (1 - circ)}
						strokeLinecap="round"
					/>
					<polygon points="405,1120 383,1104 383,1136" fill={GOLD} opacity={circ > 0.95 ? 1 : 0} />
					<text x={290} y={1215} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={34} textAnchor="middle" opacity={smoothstep(0.3, 0.46, p)}>
						always itself — never rebuilt
					</text>
				</g>

				{/* RIGHT — original physical material */}
				<g opacity={rightIn}>
					<rect x={590} y={470} width={400} height={800} rx={18} fill="rgba(10,27,51,0.7)" stroke={SILVER} strokeWidth={5} />
					<text x={790} y={545} fill={SILVER} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle">
						MATERIAL
					</text>
					<text x={790} y={596} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={30} textAnchor="middle">
						every original plank
					</text>

					<PlankStack x={790} y={870} s={1.9} color={SILVER} highlight={tick > 0.5 ? Math.floor((p * 6) % 5) : -1} op={0.5 + 0.5 * rightIn} />
					<ShipGlyph x={790} y={1105} s={1.15} color={SILVER} fill="rgba(201,210,224,0.10)" op={rightIn} />

					{/* ORIGINAL stamp */}
					<g opacity={stamp} transform={`rotate(${-8 + (1 - stamp) * 20}, 790, 1245)`}>
						<rect x={652} y={1206} width={276} height={74} rx={10} fill="none" stroke={GOLD_HI} strokeWidth={6} />
						<text x={790} y={1258} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={46} textAnchor="middle">
							ORIGINAL
						</text>
					</g>
				</g>
			</g>
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode: identity_balance — both claims settle into balance
// ---------------------------------------------------------------------------

const IdentityBalanceDiagram: React.FC<{p: number}> = ({p}) => {
	const titleIn = smoothstep(0.01, 0.13, p);
	const beamIn = smoothstep(0.1, 0.26, p);
	// beam starts tilted left (continuity favoured), settles level
	const tilt = (1 - smoothstep(0.2, 0.72, p)) * -7 + Math.sin(p * 14) * (1 - smoothstep(0.6, 0.9, p)) * 1.6;
	const settle = smoothstep(0.7, 0.92, p);
	const claimIn = smoothstep(0.74, 0.9, p);
	const shipBobA = Math.sin(p * 18) * 5 * (1 - settle);
	const shipBobB = Math.sin(p * 18 + 2) * 5 * (1 - settle);

	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<BlueprintFrame />
			<text x={540} y={300} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={68} textAnchor="middle" opacity={titleIn}>
				BOTH HAVE A FAIR CLAIM
			</text>
			<text x={540} y={380} fill={BP_LINE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle" opacity={titleIn * 0.9}>
				identity balances on what we preserve
			</text>

			{/* balance beam */}
			<g opacity={beamIn}>
				<g transform={`rotate(${tilt}, 540, 900)`}>
					<rect x={160} y={884} width={760} height={30} rx={15} fill="rgba(159,216,242,0.16)" stroke={BP_LINE_HI} strokeWidth={5} />
					{/* left pan — continuity (gold) */}
					<ShipGlyph x={250} y={830 + shipBobA} s={1.25} color={GOLD} fill="rgba(245,185,66,0.12)" />
					<line x1={250} y1={876} x2={250} y2={890} stroke={GOLD} strokeWidth={5} />
					{/* right pan — material (silver) */}
					<PlankStack x={830} y={806 + shipBobB} s={1.15} color={SILVER} />
					<line x1={830} y1={866} x2={830} y2={890} stroke={SILVER} strokeWidth={5} />
				</g>
				{/* fulcrum */}
				<polygon points="540,910 490,1090 590,1090" fill="rgba(159,216,242,0.20)" stroke={BP_LINE_HI} strokeWidth={6} />
				<rect x={430} y={1090} width={220} height={26} rx={8} fill={BP_LINE_HI} opacity={0.8} />
			</g>

			{/* claim chips */}
			<g opacity={claimIn}>
				<rect x={110} y={1180} width={360} height={92} rx={16} fill="rgba(245,185,66,0.14)" stroke={GOLD} strokeWidth={5} />
				<text x={290} y={1242} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle">
					CONTINUITY
				</text>
				<rect x={610} y={1180} width={360} height={92} rx={16} fill="rgba(201,210,224,0.12)" stroke={SILVER} strokeWidth={5} />
				<text x={790} y={1242} fill={SILVER} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle">
					MATERIAL
				</text>
			</g>

			{/* equal sign pulse between chips */}
			<g opacity={settle}>
				<circle cx={540} cy={1226} r={44 + Math.sin(p * 20) * 5} fill="none" stroke={WHITE} strokeWidth={5} opacity={0.6} />
				<text x={540} y={1246} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={64} textAnchor="middle">
					=
				</text>
			</g>

			<text x={540} y={1352} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={36} textAnchor="middle" opacity={claimIn}>
				reasonable claim to identity — both
			</text>
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export const ShipDiagram2D: React.FC<ShipDiagram2DProps> = (props) => {
	const pRaw = useProgress();
	const {durationInFrames} = useVideoConfig();
	const mode: ShipDiagramMode = props.diagramMode ?? 'continuity_material';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	return (
		<AbsoluteFill style={{backgroundColor: BP_BG, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			{mode === 'continuity_material' ? <ContinuityMaterialDiagram p={p} /> : <IdentityBalanceDiagram p={p} />}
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
