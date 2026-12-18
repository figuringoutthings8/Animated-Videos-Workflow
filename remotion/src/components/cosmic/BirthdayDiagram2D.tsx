import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';

export type BirthdayDiagramMode = 'equation_build' | 'probability_meter';

export interface BirthdayDiagram2DProps {
	diagramMode?: BirthdayDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	/** 0 = first half of a shared build, 0.5 = second half, absent = full. */
	pathPhase?: number;
	description?: string;
	narration?: string;
}

const CYAN = '#22D3EE';
const PURPLE = '#A855F7';
const YELLOW = '#FACC15';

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

const LowerThird: React.FC<{p: number; caption: string}> = ({p, caption}) => {
	const inOp = smoothstep(0.04, 0.16, p);
	return (
		<g opacity={inOp}>
			<rect x={54} y={1560} width={972} height={128} rx={20} fill="rgba(10,8,24,0.8)" stroke={CYAN} strokeWidth={3} />
			<rect x={54} y={1560} width={16} height={128} rx={8} fill={CYAN} />
			<text x={110} y={1638} fill="#F2ECFF" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={50}>
				{caption}
			</text>
		</g>
	);
};

/** Animated count-up helper — returns the integer for a value in [0, target]. */
const countUp = (p: number, a: number, b: number, target: number) =>
	Math.round(target * smoothstep(a, b, p));

// ---------------------------------------------------------------------------
// Mode: equation_build — 23 × 22 ÷ 2 = 253 assembles with pair-dot motif
// ---------------------------------------------------------------------------

const EquationBuildDiagram: React.FC<{p: number}> = ({p}) => {
	const s1 = smoothstep(0.05, 0.22, p); // 23
	const s2 = smoothstep(0.2, 0.38, p); // × 22
	const s3 = smoothstep(0.36, 0.52, p); // ÷ 2
	const s4 = smoothstep(0.5, 0.64, p); // =
	const result = smoothstep(0.6, 0.85, p);
	const value = countUp(p, 0.6, 0.9, 253);
	// background pair-dot motif: dots connecting as the equation builds
	const dots = Array.from({length: 12}, (_, i) => ({
		x: 120 + (i % 4) * 280 + (i % 2) * 40,
		y: 300 + Math.floor(i / 4) * 140,
		ph: i * 0.7,
	}));
	const links = Math.floor(smoothstep(0.1, 0.8, p) * 18);
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			{/* lit lower third so caption space is never dead */}
			<rect x={0} y={1400} width={1080} height={360} fill="rgba(34,211,238,0.05)" />
			<line x1={80} y1={1400} x2={1000} y2={1400} stroke="#F2ECFF" strokeWidth={4} opacity={0.3} />

			{/* pair-dot motif behind the equation */}
			{dots.map((d, i) => (
				<g key={i} opacity={0.5}>
					<circle cx={d.x} cy={d.y} r={10} fill={i % 2 ? CYAN : PURPLE} />
				</g>
			))}
			{Array.from({length: links}, (_, i) => {
				const a = dots[i % dots.length];
				const b = dots[(i * 5 + 3) % dots.length];
				return (
					<line
						key={i}
						x1={a.x}
						y1={a.y}
						x2={b.x}
						y2={b.y}
						stroke={CYAN}
						strokeWidth={3}
						opacity={0.35}
						strokeDasharray="14 10"
					/>
				);
			})}

			{/* equation row — one informational element, staged */}
			<g fontFamily="Arial Black, Arial, sans-serif" fontWeight="bold" textAnchor="middle">
				<text
					x={210}
					y={980}
					fill="#F2ECFF"
					fontSize={190}
					opacity={s1}
					transform={`translate(0 ${(1 - s1) * 60})`}
				>
					23
				</text>
				<text x={430} y={980} fill={CYAN} fontSize={150} opacity={s2}>
					×
				</text>
				<text x={600} y={980} fill="#F2ECFF" fontSize={190} opacity={s2}>
					22
				</text>
				<text x={760} y={980} fill={PURPLE} fontSize={150} opacity={s3}>
					÷
				</text>
				<text x={890} y={980} fill="#F2ECFF" fontSize={190} opacity={s3}>
					2
				</text>
				<text x={240} y={1245} fill={YELLOW} fontSize={180} opacity={s4}>
					=
				</text>
				<text
					x={640}
					y={1250}
					fill={YELLOW}
					fontSize={330}
					opacity={result}
					textAnchor="middle"
					transform={`translate(0 ${(1 - result) * 40}) scale(${0.8 + 0.2 * result})`}
					style={{transformOrigin: '640px 1250px'}}
				>
					{value}
				</text>
			</g>
			{/* glow behind the result */}
			{result > 0.03 ? (
				<ellipse cx={540} cy={1150} rx={330 * result} ry={200 * result} fill={YELLOW} opacity={0.14 * result} />
			) : null}
			{/* sweeping scan line for kinetic life */}
			<rect
				x={0}
				y={((p * 1.6) % 1) * 1500}
				width={1080}
				height={4}
				fill={CYAN}
				opacity={0.25}
			/>

			<LowerThird p={p} caption="every pair is a chance to match" />
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Mode: probability_meter — arc gauge climbs to 50.7%
// ---------------------------------------------------------------------------

const ProbabilityMeterDiagram: React.FC<{p: number}> = ({p}) => {
	const climb = smoothstep(0.08, 0.78, p);
	const pct = 50.7 * climb;
	const shown = (Math.round(pct * 10) / 10).toFixed(1);
	const readoutIn = smoothstep(0.2, 0.4, p);
	const crossed = climb > 0.985;
	// arc geometry: 240° sweep from 150° to 390° (i.e. -210°..+30° in SVG terms)
	const cx = 540;
	const cy = 950;
	const R = 380;
	const startA = Math.PI * 0.85;
	const endA = Math.PI * 0.15 + Math.PI * 2 * 0.0; // placeholder, computed below
	const sweep = Math.PI * 1.3; // 234°
	const a0 = Math.PI * 0.85;
	const arcPoint = (frac: number) => {
		const a = a0 + sweep * frac; // clockwise downward arc
		return [cx + Math.cos(a) * R, cy - Math.sin(a) * R];
	};
	const [sx, sy] = arcPoint(0);
	const [ex, ey] = arcPoint(1);
	const [mx, my] = arcPoint(climb);
	const large = sweep * climb > Math.PI ? 1 : 0;
	// needle angle
	const needleA = a0 + sweep * climb;
	// tick marks
	const ticks = Array.from({length: 11}, (_, i) => i / 10);
	// milestone labels
	const m25 = arcPoint(0.25 / 0.507 * 1); // where 25% would sit relative? keep simple: 25 and 50 fixed on 0-100 scale
	const arcFrac = (v: number) => v / 100;
	const p25 = arcPoint(arcFrac(25));
	const p50 = arcPoint(arcFrac(50));
	void endA;
	void m25;
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
			<rect x={0} y={1400} width={1080} height={360} fill="rgba(168,85,247,0.05)" />
			<line x1={80} y1={1400} x2={1000} y2={1400} stroke="#F2ECFF" strokeWidth={4} opacity={0.3} />

			{/* track */}
			<path
				d={`M ${sx} ${sy} A ${R} ${R} 0 1 1 ${ex} ${ey}`}
				fill="none"
				stroke="#2E2A50"
				strokeWidth={64}
				strokeLinecap="round"
			/>
			{/* progress arc */}
			{climb > 0.01 ? (
				<path
					d={`M ${sx} ${sy} A ${R} ${R} 0 ${large} 1 ${mx} ${my}`}
					fill="none"
					stroke="url(#meterGrad)"
					strokeWidth={64}
					strokeLinecap="round"
				/>
			) : null}
			<defs>
				<linearGradient id="meterGrad" x1="0%" y1="0%" x2="100%" y2="0%">
					<stop offset="0%" stopColor={CYAN} />
					<stop offset="60%" stopColor={PURPLE} />
					<stop offset="100%" stopColor={YELLOW} />
				</linearGradient>
			</defs>

			{/* ticks */}
			{ticks.map((f, i) => {
				const a = a0 + sweep * f;
				const x1 = cx + Math.cos(a) * (R - 48);
				const y1 = cy - Math.sin(a) * (R - 48);
				const x2 = cx + Math.cos(a) * (R - 76);
				const y2 = cy - Math.sin(a) * (R - 76);
				return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#8B84B8" strokeWidth={6} />;
			})}
			{/* 50% crossing marker */}
			<circle cx={p50[0]} cy={p50[1]} r={16} fill={crossed ? YELLOW : '#4B4478'} stroke="#F2ECFF" strokeWidth={4} />
			<text x={p50[0] + (p50[0] > cx ? 44 : -44)} y={p50[1] - 34} fill="#C9C2EC" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={40} textAnchor="middle">
				50%
			</text>
			<circle cx={p25[0]} cy={p25[1]} r={12} fill="#4B4478" />
			<text x={p25[0] + (p25[0] > cx ? 40 : -40)} y={p25[1] + 8} fill="#C9C2EC" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={34} textAnchor="middle">
				25%
			</text>

			{/* needle */}
			<line
				x1={cx}
				y1={cy}
				x2={cx + Math.cos(needleA) * (R - 40)}
				y2={cy - Math.sin(needleA) * (R - 40)}
				stroke="#F2ECFF"
				strokeWidth={10}
				strokeLinecap="round"
			/>
			<circle cx={cx} cy={cy} r={26} fill="#F2ECFF" />
			<circle cx={cx} cy={cy} r={12} fill={PURPLE} />

			{/* readout */}
			{readoutIn > 0.02 ? (
				<g opacity={readoutIn}>
					<text
						x={540}
						y={1310}
						fill={YELLOW}
						fontFamily="Arial Black, Arial, sans-serif"
						fontWeight="bold"
						fontSize={200}
						textAnchor="middle"
					>
						{shown}%
					</text>
					<text x={540} y={1385} fill="#C9C2EC" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize={44} textAnchor="middle">
						at least one shared birthday
					</text>
				</g>
			) : null}
			{/* winning pulse rings when the meter crosses 50 */}
			{crossed
				? [0, 1, 2].map((i) => {
						const rp = ((p * 3 + i * 0.33) % 1);
						return (
							<circle
								key={i}
								cx={540}
								cy={1180}
								r={60 + rp * 260}
								fill="none"
								stroke={YELLOW}
								strokeWidth={6}
								opacity={(1 - rp) * 0.55}
							/>
						);
				  })
				: null}

			<LowerThird p={p} caption="more likely than not — at just 23 people" />
		</svg>
	);
};

// ---------------------------------------------------------------------------
// Top-level
// ---------------------------------------------------------------------------

export const BirthdayDiagram2D: React.FC<BirthdayDiagram2DProps> = (props) => {
	const pRaw = useProgress();
	const {durationInFrames} = useVideoConfig();
	const mode: BirthdayDiagramMode = props.diagramMode ?? 'equation_build';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	return (
		<AbsoluteFill style={{backgroundColor: '#171033', filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			{mode === 'equation_build' ? <EquationBuildDiagram p={p} /> : <ProbabilityMeterDiagram p={p} />}
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at 50% 76%, rgba(34,211,238,0.10) 0%, rgba(0,0,0,0) 55%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#22D3EE" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
