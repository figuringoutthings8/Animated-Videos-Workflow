import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';

export type SimpsonDiagramMode = 'distribution_bars' | 'separate_charts' | 'combined_reversal';

export interface SimpsonDiagram2DProps {
	diagramMode?: SimpsonDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	/** 0 = first half of a shared build, 0.5 = second half, absent = full. */
	pathPhase?: number;
	description?: string;
	narration?: string;
}

const TEAL = '#2DD4BF';
const TEAL_HI = '#5EEAD4';
const WHITE = '#F2F6FF';
const SLATE = '#7C8CB8';
const NAVY = '#0A0F2B';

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

/** Required fact-check plate — every hospital number is fictional. */
const FictionalPlate: React.FC<{p: number}> = ({p}) => {
	const op = smoothstep(0.08, 0.2, p);
	return (
		<g opacity={op}>
			<rect x={246} y={1488} width={588} height={64} rx={14} fill="rgba(124,140,184,0.22)" stroke={SLATE} strokeWidth={2} />
			<text x={540} y={1531} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={34} textAnchor="middle">
				FICTIONAL ILLUSTRATIVE DATA
			</text>
		</g>
	);
};

// ---------------------------------------------------------------------------
// Mode: distribution_bars — case-mix stacks: A skews easy, B skews hard
// ---------------------------------------------------------------------------

const DistributionBarsDiagram: React.FC<{p: number}> = ({p}) => {
	const growA = smoothstep(0.1, 0.4, p);
	const growB = smoothstep(0.24, 0.54, p);
	const mixIn = smoothstep(0.5, 0.68, p);
	// A: 80% low-risk (teal) / 20% high (white); B: 33% low / 67% high
	const aLow = 0.8 * growA;
	const aHigh = 0.2 * growA;
	const bLow = 0.33 * growB;
	const bHigh = 0.67 * growB;
	const barW = 260;
	const baseY = 1360;
	const maxH = 760;
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<rect x={0} y={1400} width={1080} height={360} fill="rgba(45,212,191,0.05)" />
			<line x1={80} y1={1400} x2={1000} y2={1400} stroke={WHITE} strokeWidth={4} opacity={0.3} />

			{/* headline */}
			<text x={540} y={250} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={60} textAnchor="middle" opacity={smoothstep(0.04, 0.16, p)}>
				WHO TREATS WHICH PATIENTS?
			</text>

			{/* Hospital A stack */}
			<g>
				<rect x={250} y={baseY - aLow * maxH} width={barW} height={aLow * maxH} fill={TEAL} opacity={0.92} />
				<rect x={250} y={baseY - (aLow + aHigh) * maxH} width={barW} height={aHigh * maxH} fill={WHITE} opacity={0.92} />
				<rect x={250} y={baseY - maxH} width={barW} height={maxH} fill="none" stroke={SLATE} strokeWidth={3} opacity={0.5} />
				<text x={380} y={1428} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={52} textAnchor="middle">
					HOSPITAL A
				</text>
			</g>
			{/* Hospital B stack */}
			<g>
				<rect x={570} y={baseY - bLow * maxH} width={barW} height={bLow * maxH} fill={TEAL} opacity={0.92} />
				<rect x={570} y={baseY - (bLow + bHigh) * maxH} width={barW} height={bHigh * maxH} fill={WHITE} opacity={0.92} />
				<rect x={570} y={baseY - maxH} width={barW} height={maxH} fill="none" stroke={SLATE} strokeWidth={3} opacity={0.5} />
				<text x={700} y={1428} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={52} textAnchor="middle">
					HOSPITAL B
				</text>
			</g>

			{/* mix labels build with narration */}
			{mixIn > 0.02 ? (
				<g opacity={mixIn}>
					<text x={255} y={470} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={42} textAnchor="middle">
						80% easy cases
					</text>
					<text x={825} y={470} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={42} textAnchor="middle">
						67% hard cases
					</text>
				</g>
			) : null}

			{/* legend — above the bars, never on them */}
			<g opacity={smoothstep(0.4, 0.55, p)}>
				<rect x={300} y={330} width={44} height={44} fill={TEAL} />
				<text x={364} y={366} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={38}>
					low-risk
				</text>
				<rect x={600} y={330} width={44} height={44} fill={WHITE} />
				<text x={664} y={366} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={38}>
					high-risk
				</text>
			</g>

			<FictionalPlate p={p} />
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode: separate_charts — split-screen: B wins both groups
// ---------------------------------------------------------------------------

const SeparateChartsDiagram: React.FC<{p: number}> = ({p}) => {
	const leftIn = smoothstep(0.06, 0.3, p);
	const rightIn = smoothstep(0.3, 0.54, p);
	const verdictIn = smoothstep(0.62, 0.8, p);

	const panel = (x: number, title: string, aVal: number, bVal: number, inOp: number, key: string) => {
		const aH = (aVal / 100) * 420 * inOp;
		const bH = (bVal / 100) * 420 * inOp;
		return (
			<g key={key} opacity={inOp}>
				<rect x={x} y={360} width={420} height={760} rx={24} fill="rgba(16,23,54,0.92)" stroke={SLATE} strokeWidth={3} />
				<text x={x + 210} y={440} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={46} textAnchor="middle">
					{title}
				</text>
				{/* A bar (teal) */}
				<rect x={x + 70} y={1000 - aH} width={110} height={aH} fill={TEAL} />
				<text x={x + 125} y={1044} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle">
					A {aVal}%
				</text>
				{/* B bar (white) — taller: B wins this group */}
				<rect x={x + 240} y={1000 - bH} width={110} height={bH} fill={WHITE} />
				<text x={x + 295} y={1044} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle">
					B {bVal}%
				</text>
				{/* winner tick above B */}
				<text x={x + 295} y={1000 - bH - 26} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={54} textAnchor="middle">
					▲
				</text>
				<line x1={x + 40} y1={1000} x2={x + 380} y2={1000} stroke={SLATE} strokeWidth={4} />
			</g>
		);
	};

	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<rect x={0} y={1400} width={1080} height={360} fill="rgba(45,212,191,0.05)" />
			<line x1={80} y1={1400} x2={1000} y2={1400} stroke={WHITE} strokeWidth={4} opacity={0.3} />

			<text x={540} y={270} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={70} textAnchor="middle" opacity={smoothstep(0.04, 0.16, p)}>
				COMPARE LIKE WITH LIKE
			</text>

			{panel(90, 'LOW-RISK', 95, 97, leftIn, 'low')}
			{panel(570, 'HIGH-RISK', 70, 82, rightIn, 'high')}

			{verdictIn > 0.02 ? (
				<g opacity={verdictIn}>
					<rect x={140} y={1190} width={800} height={120} rx={22} fill="rgba(45,212,191,0.14)" stroke={TEAL} strokeWidth={4} />
					<text x={540} y={1268} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={54} textAnchor="middle">
						Hospital B wins BOTH groups
					</text>
				</g>
			) : null}

			<FictionalPlate p={p} />
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode: combined_reversal — groups merge, overall comparison flips
// ---------------------------------------------------------------------------

const CombinedReversalDiagram: React.FC<{p: number}> = ({p}) => {
	const merge = smoothstep(0.08, 0.4, p);
	const flip = smoothstep(0.42, 0.66, p);
	const overallIn = smoothstep(0.56, 0.74, p);
	// combined overall: A 92% vs B 87% — A ahead after merging
	const aOverall = 92;
	const bOverall = 87;
	const shown = (v: number) => Math.round(v * (0.4 + 0.6 * flip));
	const arrowRot = (1 - flip) * 0.85 - flip * 0.85; // from B-up to A-up
	const glow = flip > 0.5 ? (flip - 0.5) * 2 : 0;

	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<rect x={0} y={1400} width={1080} height={360} fill="rgba(45,212,191,0.05)" />
			<line x1={80} y1={1400} x2={1000} y2={1400} stroke={WHITE} strokeWidth={4} opacity={0.3} />

			<text x={540} y={260} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={70} textAnchor="middle" opacity={smoothstep(0.04, 0.16, p)}>
				THEN MERGE THE GROUPS…
			</text>

			{/* two group chips sliding together */}
			<g opacity={1 - merge * 0.85}>
				<g transform={`translate(${-150 * merge}, 0)`}>
					<rect x={230} y={420} width={300} height={170} rx={20} fill="rgba(45,212,191,0.16)" stroke={TEAL} strokeWidth={4} />
					<text x={380} y={495} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={42} textAnchor="middle">
						low-risk
					</text>
					<text x={380} y={552} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={34} textAnchor="middle">
						B 97 &gt; A 95
					</text>
				</g>
				<g transform={`translate(${150 * merge}, 0)`}>
					<rect x={550} y={420} width={300} height={170} rx={20} fill="rgba(242,246,255,0.12)" stroke={WHITE} strokeWidth={4} />
					<text x={700} y={495} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={42} textAnchor="middle">
						high-risk
					</text>
					<text x={700} y={552} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={34} textAnchor="middle">
						B 82 &gt; A 70
					</text>
				</g>
			</g>

			{/* merged overall chart */}
			{overallIn > 0.02 ? (
				<g opacity={overallIn}>
					{/* A bar */}
					<rect x={270} y={1180 - (aOverall / 100) * 460 * overallIn} width={170} height={(aOverall / 100) * 460 * overallIn} fill={TEAL} />
					<text x={355} y={1240} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={56} textAnchor="middle">
						A {shown(aOverall)}%
					</text>
					{/* B bar */}
					<rect x={640} y={1180 - (bOverall / 100) * 460 * overallIn} width={170} height={(bOverall / 100) * 460 * overallIn} fill={WHITE} opacity={0.85} />
					<text x={725} y={1240} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={56} textAnchor="middle">
						B {shown(bOverall)}%
					</text>
					<line x1={200} y1={1180} x2={880} y2={1180} stroke={SLATE} strokeWidth={5} />
				</g>
			) : null}

			{/* reversal arrow flipping */}
			<g transform={`translate(540, 850) rotate(${(arrowRot * 180) / Math.PI})`} opacity={smoothstep(0.36, 0.5, p)}>
				<rect x={-190} y={-16} width={380} height={32} fill={flip > 0.5 ? TEAL : WHITE} />
				<polygon points="190,-52 260,0 190,52" fill={flip > 0.5 ? TEAL : WHITE} />
			</g>
			{glow > 0.03 ? (
				<circle cx={540} cy={850} r={140 + glow * 120} fill="none" stroke={TEAL} strokeWidth={8} opacity={glow * 0.5} />
			) : null}

			{flip > 0.6 ? (
				<text x={540} y={1330} fill={TEAL_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={56} textAnchor="middle" opacity={smoothstep(0.6, 0.78, p)}>
					the winner flips!
				</text>
			) : null}

			<FictionalPlate p={p} />
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export const SimpsonDiagram2D: React.FC<SimpsonDiagram2DProps> = (props) => {
	const pRaw = useProgress();
	const {durationInFrames} = useVideoConfig();
	const mode: SimpsonDiagramMode = props.diagramMode ?? 'distribution_bars';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	return (
		<AbsoluteFill style={{backgroundColor: NAVY, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			{mode === 'distribution_bars' ? (
				<DistributionBarsDiagram p={p} />
			) : mode === 'separate_charts' ? (
				<SeparateChartsDiagram p={p} />
			) : (
				<CombinedReversalDiagram p={p} />
			)}
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at 50% 76%, rgba(45,212,191,0.10) 0%, rgba(0,0,0,0) 55%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#2DD4BF" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
