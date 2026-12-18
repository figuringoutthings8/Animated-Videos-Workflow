import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';

export type HotelDiagramMode = 'odd_even_lights' | 'infinite_mapping';

export interface HotelDiagram2DProps {
	diagramMode?: HotelDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	/** 0 = first half of a shared build, 0.5 = second half, absent = full. */
	pathPhase?: number;
	description?: string;
	narration?: string;
}

const GOLD = '#F5B942';
const GOLD_HI = '#FFD980';
const WHITE = '#F5F7FF';
const SLATE = '#8A97C4';
const MIDNIGHT = '#0A1233';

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

/** Lit lower third so caption space is never dead. */
const LowerBand: React.FC = () => (
	<>
		<rect x={0} y={1400} width={1080} height={360} fill="rgba(245,185,66,0.05)" />
		<line x1={80} y1={1400} x2={1000} y2={1400} stroke={WHITE} strokeWidth={4} opacity={0.3} />
	</>
);

// ---------------------------------------------------------------------------
// Mode: odd_even_lights — every odd-numbered room lights up AVAILABLE
// ---------------------------------------------------------------------------

const OddEvenLightsDiagram: React.FC<{p: number}> = ({p}) => {
	const rooms = Array.from({length: 12}, (_, i) => i + 1);
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<LowerBand />
			<text x={540} y={300} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={72} textAnchor="middle" opacity={smoothstep(0.04, 0.18, p)}>
				EVERY ODD ROOM IS FREE
			</text>
			<text x={540} y={386} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle" opacity={smoothstep(0.1, 0.24, p)}>
				guests doubled into the evens
			</text>

			{rooms.map((n, i) => {
				const col = i % 4;
				const row = Math.floor(i / 4);
				const x = 120 + col * 250;
				const y = 560 + row * 300;
				const odd = n % 2 === 1;
				// odds light up staggered left→right
				const lit = odd ? smoothstep(0.22 + i * 0.045, 0.4 + i * 0.045, p) : 1;
				const pulse = odd ? 0.75 + 0.25 * Math.sin(p * 40 + i) : 1;
				const free = odd && lit > 0.6;
				return (
					<g key={n}>
						<rect
							x={x}
							y={y}
							width={200}
							height={240}
							rx={16}
							fill={free ? 'rgba(245,247,255,0.16)' : 'rgba(19,27,68,0.95)'}
							stroke={free ? WHITE : odd ? SLATE : GOLD}
							strokeWidth={free ? 7 : 4}
							opacity={odd ? 0.35 + 0.65 * lit : 1}
						/>
						{/* number plate */}
						<rect x={x + 50} y={y + 26} width={100} height={54} rx={10} fill={free ? WHITE : odd ? '#2A3260' : GOLD} />
						<text x={x + 100} y={y + 66} fill={free ? '#0A1233' : odd ? WHITE : '#0A1233'} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle">
							{n}
						</text>
						{/* lamp */}
						<circle cx={x + 100} cy={y + 140} r={16} fill={free ? WHITE : odd ? '#2A3260' : GOLD} opacity={free ? pulse : 1} />
						{free ? (
							<text x={x + 100} y={y + 210} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={34} textAnchor="middle" opacity={lit}>
								FREE
							</text>
						) : null}
						{free ? (
							<circle cx={x + 100} cy={y + 140} r={30 + ((p * 6 + i * 0.3) % 1) * 26} fill="none" stroke={WHITE} strokeWidth={5} opacity={(1 - ((p * 6 + i * 0.3) % 1)) * 0.6} />
						) : null}
					</g>
				);
			})}
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode: infinite_mapping — naturals ↔ evens, arrows build to infinity
// ---------------------------------------------------------------------------

const InfiniteMappingDiagram: React.FC<{p: number}> = ({p}) => {
	const zoom = 1 + smoothstep(0.5, 1, p) * 0.35;
	const arrows = 8;
	const draw = smoothstep(0.12, 0.7, p);
	const cascade = smoothstep(0.55, 0.9, p);

	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<LowerBand />
			<g transform={`translate(540, 860) scale(${zoom}) translate(-540, -860)`}>
				<text x={540} y={330} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={76} textAnchor="middle" opacity={smoothstep(0.04, 0.16, p)}>
					NATURALS ↔ EVENS
				</text>
				<text x={540} y={416} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle" opacity={smoothstep(0.1, 0.24, p)}>
					match every member — none left over
				</text>

				{/* naturals row */}
				{Array.from({length: arrows + 2}, (_, i) => {
					const x = 120 + i * 130;
					const inOp = smoothstep(0.1 + i * 0.05, 0.26 + i * 0.05, p);
					return (
						<g key={`n${i}`} opacity={inOp}>
							<circle cx={x} cy={640} r={54} fill="rgba(19,27,68,0.95)" stroke={WHITE} strokeWidth={5} />
							<text x={x} y={658} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={54} textAnchor="middle">
								{i + 1}
							</text>
						</g>
					);
				})}
				{/* ellipsis — infinity continues */}
				<text x={1010} y={660} fill={SLATE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={70} opacity={smoothstep(0.4, 0.55, p)}>
					⋯
				</text>

				{/* evens row */}
				{Array.from({length: arrows + 2}, (_, i) => {
					const x = 120 + i * 130;
					const inOp = smoothstep(0.2 + i * 0.05, 0.36 + i * 0.05, p);
					return (
						<g key={`e${i}`} opacity={inOp}>
							<circle cx={x} cy={1120} r={54} fill="rgba(245,185,66,0.14)" stroke={GOLD} strokeWidth={5} />
							<text x={x} y={1138} fill={GOLD_HI} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={54} textAnchor="middle">
								{(i + 1) * 2}
							</text>
						</g>
					);
				})}
				<text x={1010} y={1140} fill={GOLD} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={70} opacity={smoothstep(0.5, 0.65, p)}>
					⋯
				</text>

				{/* mapping arrows n -> 2n */}
				{Array.from({length: arrows + 1}, (_, i) => {
					const x = 120 + i * 130;
					const a = clamp((draw - i * 0.06) / 0.6, 0, 1);
					if (a < 0.02) return null;
					const y1 = 706;
					const y2 = 1052;
					const yEnd = y1 + (y2 - y1) * a;
					return (
						<g key={`a${i}`}>
							<line x1={x} y1={y1} x2={x} y2={yEnd} stroke={GOLD} strokeWidth={7} strokeLinecap="round" />
							{a > 0.92 ? <polygon points={`${x - 14},${y2 - 26} ${x + 14},${y2 - 26} ${x},${y2}`} fill={GOLD} /> : null}
						</g>
					);
				})}

				</g>
			{/* cascade line sits OUTSIDE the zoom group so the push-in never clips it */}
			{cascade > 0.03 ? (
				<text x={540} y={1330} fill={WHITE} fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={46} textAnchor="middle" opacity={cascade}>
					infinitely many matched — nothing runs out
				</text>
			) : null}
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export const HotelDiagram2D: React.FC<HotelDiagram2DProps> = (props) => {
	const pRaw = useProgress();
	const {durationInFrames} = useVideoConfig();
	const mode: HotelDiagramMode = props.diagramMode ?? 'odd_even_lights';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	return (
		<AbsoluteFill style={{backgroundColor: MIDNIGHT, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			{mode === 'odd_even_lights' ? <OddEvenLightsDiagram p={p} /> : <InfiniteMappingDiagram p={p} />}
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at 50% 76%, rgba(245,185,66,0.10) 0%, rgba(0,0,0,0) 55%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#F5B942" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
