import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';

export type GameShowDiagramMode = 'fifty_fifty' | 'probability_transfer';

export interface GameShowDiagram2DProps {
	diagramMode?: GameShowDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	/** 0 = first half of a shared build, 0.5 = second half, absent = full. */
	pathPhase?: number;
	description?: string;
	narration?: string;
}

const RED = '#E23B2E';
const BLUE = '#2E6BE2';
const YELLOW = '#FFD23F';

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

/** One big probability figure with a small label — minimal on-screen text. */
const StatFigure: React.FC<{
	value: string;
	label: string;
	x: number;
	y: number;
	color: string;
	op: number;
	scale?: number;
}> = ({value, label, x, y, color, op, scale = 1}) => (
	<g opacity={op} transform={`translate(${x} ${y}) scale(${scale})`}>
		<text
			x={0}
			y={0}
			fill={color}
			fontFamily="Arial Black, Arial, sans-serif"
			fontWeight={bold}
			fontSize={150}
			textAnchor="middle"
		>
			{value}
		</text>
		<text
			x={0}
			y={46}
			fill="#F4EFE2"
			fontFamily="Arial, sans-serif"
			fontWeight="bold"
			fontSize={34}
			textAnchor="middle"
			opacity={0.92}
		>
			{label}
		</text>
	</g>
);

const bold = 900;

/** Minimal door outline (2D glyph) with optional number plaque. */
const DoorGlyph: React.FC<{
	x: number;
	y: number;
	w: number;
	h: number;
	stroke: string;
	digit: string;
	fill?: string;
	glow?: number;
	shake?: number;
}> = ({x, y, w, h, stroke, digit, fill = 'rgba(20,16,32,0.72)', glow = 0, shake = 0}) => {
	const sx = shake ? Math.sin(shake * 40) * shake * 6 : 0;
	return (
		<g transform={`translate(${x + sx} ${y})`}>
			{glow > 0.02 ? (
				<rect x={-16} y={-16} width={w + 32} height={h + 32} rx={26} fill={stroke} opacity={0.28 * glow} />
			) : null}
			<rect x={0} y={0} width={w} height={h} rx={14} fill={fill} stroke={stroke} strokeWidth={9} />
			<rect x={16} y={22} width={w - 32} height={(h - 90) / 2} rx={8} fill="none" stroke={stroke} strokeWidth={4} opacity={0.55} />
			<rect x={16} y={46 + (h - 90) / 2} width={w - 32} height={(h - 90) / 2 - 12} rx={8} fill="none" stroke={stroke} strokeWidth={4} opacity={0.55} />
			<circle cx={w - 30} cy={h * 0.52} r={9} fill={stroke} />
			<text
				x={w / 2}
				y={-30}
				fill={stroke}
				fontFamily="Arial Black, Arial, sans-serif"
				fontWeight="bold"
				fontSize={72}
				textAnchor="middle"
			>
				{digit}
			</text>
		</g>
	);
};

const LowerThird: React.FC<{p: number; caption: string}> = ({p, caption}) => {
	const inOp = smoothstep(0.04, 0.16, p);
	return (
		<g opacity={inOp}>
			<rect x={54} y={1560} width={972} height={128} rx={20} fill="rgba(10,8,20,0.78)" stroke={YELLOW} strokeWidth={3} />
			<rect x={54} y={1560} width={16} height={128} rx={8} fill={YELLOW} />
			<text
				x={110}
				y={1638}
				fill="#F4EFE2"
				fontFamily="Arial, sans-serif"
				fontWeight="bold"
				fontSize={52}
			>
				{caption}
			</text>
		</g>
	);
};

// ---------------------------------------------------------------------------
// Mode: fifty_fifty — the equal-split illusion fractures
// ---------------------------------------------------------------------------

const FiftyFiftyDiagram: React.FC<{p: number}> = ({p}) => {
	const doorsIn = smoothstep(0.05, 0.26, p);
	const statsIn = smoothstep(0.26, 0.46, p);
	const splitGlow = smoothstep(0.46, 0.6, p) * (1 - smoothstep(0.9, 1, p));
	const crack = smoothstep(0.6, 0.8, p);
	const drift = smoothstep(0.72, 1, p);
	const leftX = 140 - drift * 90;
	const rightX = 580 + drift * 90;
	const driftRot = drift * 2.5;
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			{/* stage floor line + lit lower third */}
			<rect x={0} y={1400} width={1080} height={360} fill="rgba(255,210,63,0.05)" />
			<line x1={80} y1={1400} x2={1000} y2={1400} stroke="#F4EFE2" strokeWidth={4} opacity={0.3} />

			{/* left door (1) */}
			<g opacity={doorsIn} transform={`translate(0 ${260 * (1 - doorsIn)}) rotate(${-driftRot} ${leftX + 170} 950)`}>
				<DoorGlyph x={leftX} y={560} w={340} h={760} stroke={RED} digit="1" glow={statsIn * (1 - crack)} />
				<StatFigure value="50%" label="your door" x={leftX + 170} y={1030} color="#FF8A80" op={statsIn} scale={0.66} />
			</g>

			{/* right door (2) */}
			<g opacity={doorsIn} transform={`translate(0 ${260 * (1 - doorsIn)}) rotate(${driftRot} ${rightX + 170} 950)`}>
				<DoorGlyph x={rightX} y={560} w={340} h={760} stroke={BLUE} digit="2" glow={statsIn * (1 - crack)} />
				<StatFigure value="50%" label="switch door" x={rightX + 170} y={1030} color="#90B4FF" op={statsIn} scale={0.66} />
			</g>

			{/* equal-split seam */}
			<line
				x1={540}
				y1={520}
				x2={540}
				y2={1360}
				stroke={YELLOW}
				strokeWidth={6}
				strokeDasharray="26 22"
				opacity={splitGlow * 0.95}
				transform={`rotate(${Math.sin(p * 18) * 0.6} 540 940)`}
			/>

			{/* fracture — jagged crack splitting the seam apart */}
			{crack > 0.02 ? (
				<polyline
					points={`540,500 ${512},640 566,760 518,880 560,1010 514,1130 558,1250 536,1370`}
					fill="none"
					stroke="#0A0814"
					strokeWidth={26 * crack}
					strokeLinejoin="round"
					opacity={crack}
				/>
			) : null}
			{crack > 0.02 ? (
				<polyline
					points={`540,500 ${512},640 566,760 518,880 560,1010 514,1130 558,1250 536,1370`}
					fill="none"
					stroke={YELLOW}
					strokeWidth={6 * crack}
					strokeLinejoin="round"
					opacity={crack * 0.9}
				/>
			) : null}

			{/* fracture shards */}
			{crack > 0.05
				? Array.from({length: 8}, (_, i) => {
						const side = i % 2 ? 1 : -1;
						const prog = smoothstep(0, 1, crack);
						return (
							<polygon
								key={i}
								points="0,0 44,12 26,58"
								fill={i % 3 === 0 ? YELLOW : i % 3 === 1 ? RED : BLUE}
								opacity={0.85 * prog}
								transform={`translate(${540 + side * (30 + prog * (140 + i * 46))} ${560 + i * 110 + prog * 60}) rotate(${side * prog * (120 + i * 30)}) scale(${1 + prog * 0.6})`}
							/>
						);
				  })
				: null}

			<LowerThird p={p} caption="it only FEELS like 50 / 50" />
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode: probability_transfer — 1/3 stays put, 2/3 rides the other pair
// ---------------------------------------------------------------------------

const ProbabilityTransferDiagram: React.FC<{p: number}> = ({p}) => {
	const trioIn = smoothstep(0.04, 0.2, p);
	const statOne = smoothstep(0.18, 0.38, p);
	const groupIn = smoothstep(0.5, 0.68, p);
	const statTwo = smoothstep(0.64, 0.84, p);
	const transfer = smoothstep(0.8, 0.97, p);
	const shake = statOne > 0.2 && statOne < 0.8 ? (1 - statOne) * 0.5 : 0;
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<rect x={0} y={1400} width={1080} height={360} fill="rgba(255,210,63,0.05)" />
			<line x1={80} y1={1400} x2={1000} y2={1400} stroke="#F4EFE2" strokeWidth={4} opacity={0.3} />

			{/* three doors */}
			<g opacity={trioIn} transform={`translate(0 ${140 * (1 - trioIn)})`}>
				<DoorGlyph x={110} y={620} w={250} h={640} stroke={RED} digit="1" glow={statOne * 0.9} shake={shake} />
				<DoorGlyph x={415} y={620} w={250} h={640} stroke={BLUE} digit="2" glow={groupIn * 0.75} />
				<DoorGlyph x={720} y={620} w={250} h={640} stroke={YELLOW} digit="3" glow={groupIn * 0.75} />
			</g>

			{/* 1/3 on door one */}
			<StatFigure value="33%" label="one door = 1 / 3" x={235} y={1000} color="#FF8A80" op={statOne} scale={0.62} />

			{/* bracket over doors 2 + 3 with 67% */}
			{groupIn > 0.03 ? (
				<g opacity={groupIn}>
					<path
						d={`M415,560 L415,520 L970,520 L970,560`}
						fill="none"
						stroke={YELLOW}
						strokeWidth={8}
						strokeLinecap="round"
						opacity={0.95}
					/>
					<StatFigure value="67%" label="the other two = 2 / 3" x={692} y={430} color="#FFD23F" op={statTwo} scale={0.62} />
				</g>
			) : null}

			{/* transfer sweep — the 2/3 glow rides toward the survivor-to-be */}
			{transfer > 0.02 ? (
				<g opacity={transfer}>
					<rect x={415} y={1300} width={555} height={14} rx={7} fill={YELLOW} opacity={0.5} />
					<circle cx={415 + 555 * (1 - transfer)} cy={1307} r={22} fill="#FFD23F" />
					<text
						x={692}
						y={1372}
						fill="#FFD23F"
						fontFamily="Arial, sans-serif"
						fontWeight="bold"
						fontSize={40}
						textAnchor="middle"
						opacity={transfer}
					>
						2 / 3 travels with the pair
					</text>
				</g>
			) : null}

			<LowerThird p={p} caption="your door keeps 1 / 3 · the pair carries 2 / 3" />
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export const GameShowDiagram2D: React.FC<GameShowDiagram2DProps> = (props) => {
	const pRaw = useProgress();
	const {durationInFrames} = useVideoConfig();
	const mode: GameShowDiagramMode = props.diagramMode ?? 'probability_transfer';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	return (
		<AbsoluteFill style={{backgroundColor: '#0E0C1E', filter: 'contrast(1.05) saturate(1.06)'}}>
			<FontLoader />
			{mode === 'fifty_fifty' ? <FiftyFiftyDiagram p={p} /> : <ProbabilityTransferDiagram p={p} />}
			{/* soft stage glow so the lower third never reads as dead space */}
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at 50% 78%, rgba(255,210,63,0.10) 0%, rgba(0,0,0,0) 55%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#FFD23F" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
