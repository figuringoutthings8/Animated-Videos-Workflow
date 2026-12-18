import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FONT_FAMILY, FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {clamp, mulberry32, smoothstep} from './textures';

export type CleopatraDiagramMode = 'proportional_timeline' | 'gap_math';

export interface CleopatraDiagram2DProps {
	diagramMode?: CleopatraDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	description?: string;
	narration?: string;
}

/**
 * EP10 diagrams.
 *
 * `proportional_timeline`: a vertical timeline (2560 BCE → 69 BCE → 1969)
 * builds era marker by era marker, then two proportional interval brackets
 * grow side by side — the pyramid→Cleopatra span visibly outlasts the
 * Cleopatra→Apollo span.
 *
 * `gap_math`: the two measured spans stack as equations and a glowing ≠
 * locks the punchline ("the two intervals look nothing alike"), over a
 * drifting field of mathematical symbols.
 */
export const CleopatraDiagram2D: React.FC<CleopatraDiagram2DProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);
	const mode: CleopatraDiagramMode = props.diagramMode ?? 'proportional_timeline';

	const win = (a: number, b: number, c: number, d: number) =>
		smoothstep(a, b, p) * (1 - smoothstep(c, d, p));

	const symbols = React.useMemo(() => {
		const rand = mulberry32(1969);
		return ['Σ', 'π', '≈', '≠', '÷', '+', '×', '=', '∑', '∞'].map((g, i) => ({
			id: i,
			g,
			x: 60 + rand() * 960,
			y: 240 + rand() * 1360,
			s: 34 + rand() * 54,
			ph: rand() * Math.PI * 2,
			rot: (rand() - 0.5) * 40,
			depth: rand(),
		}));
	}, []);

	// ---- proportional_timeline staging (one element at a time) ----
	const era1 = mode === 'proportional_timeline' ? win(0.06, 0.16, 1, 2) : 0;
	const era2 = mode === 'proportional_timeline' ? win(0.22, 0.32, 1, 2) : 0;
	const era3 = mode === 'proportional_timeline' ? win(0.38, 0.48, 1, 2) : 0;
	const bar1 = mode === 'proportional_timeline' ? smoothstep(0.54, 0.74, p) : 0;
	const bar2 = mode === 'proportional_timeline' ? smoothstep(0.6, 0.8, p) : 0;
	const verdict = mode === 'proportional_timeline' ? win(0.84, 0.93, 1, 2) : 0;

	// ---- gap_math staging ----
	const eq1 = mode === 'gap_math' ? win(0.08, 0.2, 1, 2) : 0;
	const eq2 = mode === 'gap_math' ? win(0.34, 0.46, 1, 2) : 0;
	const neq = mode === 'gap_math' ? smoothstep(0.64, 0.8, p) : 0;

	const axisTop = 430;
	const axisBottom = 1430;
	const y1 = axisTop;
	const y2 = axisTop + (axisBottom - axisTop) * 0.52;
	const y3 = axisBottom;
	const cx = 540;

	return (
		<AbsoluteFill
			style={{
				background:
					mode === 'gap_math'
						? 'radial-gradient(ellipse 95% 70% at 50% 42%, #14100C 0%, #0A0806 58%, #050403 100%)'
						: 'radial-gradient(ellipse 95% 72% at 50% 40%, #17110A 0%, #0C0906 60%, #050403 100%)',
				overflow: 'hidden',
			}}
		>
			<FontLoader />
			{/* drifting math-symbol field (both modes — loop handoff motif) */}
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', width: '100%', height: '100%', display: 'block'}}>
				{symbols.map((s) => {
					const dy = Math.sin(t * (0.4 + s.depth * 0.5) + s.ph) * 16;
					const dx = Math.cos(t * (0.3 + s.depth * 0.4) + s.ph) * 12;
					const op = (mode === 'gap_math' ? 0.1 + s.depth * 0.14 : 0.06 + s.depth * 0.08) * (1 - 0.4 * neq * 0);
					return (
						<text
							key={s.id}
							x={s.x + dx}
							y={s.y + dy}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={s.s}
							fill="#F4B544"
							opacity={op}
							transform={`rotate(${s.rot} ${s.x + dx} ${s.y + dy})`}
							textAnchor="middle"
						>
							{s.g}
						</text>
					);
				})}
			</svg>

			{mode === 'proportional_timeline' ? (
				<svg viewBox="0 0 1080 1920" style={{position: 'absolute', width: '100%', height: '100%', display: 'block'}}>
					<defs>
						<linearGradient id="clAxis" gradientUnits="userSpaceOnUse" x1="540" y1="430" x2="540" y2="1430">
							<stop offset="0%" stopColor="#F4B544" stopOpacity="0.9" />
							<stop offset="52%" stopColor="#E8B84B" stopOpacity="0.75" />
							<stop offset="100%" stopColor="#CFE3FF" stopOpacity="0.8" />
						</linearGradient>
						<linearGradient id="clBar1" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#F4B544" />
							<stop offset="100%" stopColor="#C98F2A" />
						</linearGradient>
						<linearGradient id="clBar2" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#E8EEF8" />
							<stop offset="100%" stopColor="#9FB6D8" />
						</linearGradient>
						<radialGradient id="clLower" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#F4B544" stopOpacity="0.3" />
							<stop offset="100%" stopColor="#F4B544" stopOpacity="0" />
						</radialGradient>
					</defs>

					{/* lit lower third so caption space is never dead */}
					<ellipse cx={540} cy={1740} rx={520} ry={210} fill="url(#clLower)" />

					{/* axis */}
					<line
						x1={cx}
						y1={y1}
						x2={cx}
						y2={y3}
						stroke="url(#clAxis)"
						strokeWidth={10}
						strokeLinecap="round"
						opacity={0.25 + 0.75 * smoothstep(0.04, 0.2, p)}
					/>

					{/* era 1 — 2560 BCE pyramid */}
					<g opacity={era1} transform={`translate(${cx} ${y1})`}>
						<polygon points="0,-54 46,22 -46,22" fill="#F4B544" />
						<circle cx={0} cy={0} r={16} fill="#0C0906" stroke="#F4B544" strokeWidth={7} />
						<text
							x={0}
							y={-84}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={58}
							fill="#F6E3B8"
							textAnchor="middle"
						>
							2560 BCE
						</text>
						<rect x={-150} y={44} width={300} height={44} rx={10} fill="#0C0906" />
						<text
							x={0}
							y={76}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={34}
							fill="#C9A059"
							textAnchor="middle"
						>
							GREAT PYRAMID
						</text>
					</g>

					{/* era 2 — 69 BCE Cleopatra */}
					<g opacity={era2} transform={`translate(${cx} ${y2})`}>
						<circle cx={0} cy={0} r={17} fill="#0C0906" stroke="#E8B84B" strokeWidth={8} />
						<circle cx={0} cy={0} r={30} fill="none" stroke="#E8B84B" strokeWidth={3} opacity={0.55} />
						<text
							x={96}
							y={14}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={58}
							fill="#F6E3B8"
							textAnchor="start"
						>
							69 BCE
						</text>
						<text
							x={96}
							y={62}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={34}
							fill="#C9A059"
							textAnchor="start"
						>
							CLEOPATRA
						</text>
					</g>

					{/* era 3 — 1969 Apollo */}
					<g opacity={era3} transform={`translate(${cx} ${y3})`}>
						<rect x={-24} y={-24} width={48} height={40} rx={6} fill="#CFE3FF" />
						<rect x={-8} y={-44} width={24} height={22} rx={4} fill="#E8EEF8" />
						<line x1={-30} y1={16} x2={-46} y2={40} stroke="#CFE3FF" strokeWidth={8} strokeLinecap="round" />
						<line x1={30} y1={16} x2={46} y2={40} stroke="#CFE3FF" strokeWidth={8} strokeLinecap="round" />
						<text
							x={0}
							y={96}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={58}
							fill="#E8EEF8"
							textAnchor="middle"
						>
							1969
						</text>
						<text
							x={0}
							y={142}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={34}
							fill="#9FB6D8"
							textAnchor="middle"
						>
							APOLLO MOON LANDING
						</text>
					</g>

					{/* interval bracket 1 — pyramid → Cleopatra (gold, left) */}
					<g opacity={bar1}>
						<path
							d={`M ${cx - 120} ${y1} L ${cx - 190} ${y1} L ${cx - 190} ${y2} L ${cx - 120} ${y2}`}
							fill="none"
							stroke="url(#clBar1)"
							strokeWidth={10}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
						<text
							x={cx - 216}
							y={(y1 + y2) / 2 - 14}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={46}
							fill="#F4B544"
							textAnchor="middle"
							transform={`rotate(-90 ${cx - 216} ${(y1 + y2) / 2})`}
						>
							2,491 YEARS
						</text>
					</g>

					{/* interval bracket 2 — Cleopatra → Apollo (silver, right) */}
					<g opacity={bar2}>
						<path
							d={`M ${cx + 120} ${y2} L ${cx + 190} ${y2} L ${cx + 190} ${y3} L ${cx + 120} ${y3}`}
							fill="none"
							stroke="url(#clBar2)"
							strokeWidth={10}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
						<text
							x={cx + 216}
							y={(y2 + y3) / 2 - 14}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={46}
							fill="#E8EEF8"
							textAnchor="middle"
							transform={`rotate(-90 ${cx + 216} ${(y2 + y3) / 2})`}
						>
							2,038 YEARS
						</text>
					</g>

					{/* verdict chip */}
					<g opacity={verdict}>
						<rect x={270} y={1560} width={540} height={92} rx={46} fill="#0C0906" stroke="#F4B544" strokeWidth={4} />
						<text
							x={540}
							y={1622}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={44}
							fill="#F6E3B8"
							textAnchor="middle"
						>
							CLEOPATRA IS CLOSER
						</text>
					</g>
				</svg>
			) : null}

			{mode === 'gap_math' ? (
				<svg viewBox="0 0 1080 1920" style={{position: 'absolute', width: '100%', height: '100%', display: 'block'}}>
					<defs>
						<radialGradient id="gmGlow" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#F4B544" stopOpacity="0.26" />
							<stop offset="100%" stopColor="#F4B544" stopOpacity="0" />
						</radialGradient>
					</defs>
					<ellipse cx={540} cy={1700} rx={520} ry={230} fill="url(#gmGlow)" />

					{/* equation card 1 — pyramid → Cleopatra */}
					<g opacity={eq1} transform={`translate(540 ${640})`}>
						<rect x={-410} y={-150} width={820} height={300} rx={36} fill="#12100A" stroke="#F4B544" strokeWidth={5} />
						<text x={-56} y={-66} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={40} fill="#C9A059" textAnchor="end">
							PYRAMID
						</text>
						<path d="M -40 -80 L 40 -80 M 26 -92 L 42 -80 L 26 -68" stroke="#C9A059" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
						<text x={56} y={-66} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={40} fill="#C9A059" textAnchor="start">
							CLEOPATRA
						</text>
						<text x={0} y={44} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={96} fill="#F4B544" textAnchor="middle">
							2,491 years
						</text>
						<text x={0} y={112} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={34} fill="#8A7A5A" textAnchor="middle">
							NEARLY 25 CENTURIES
						</text>
					</g>

					{/* equation card 2 — Cleopatra → Moon */}
					<g opacity={eq2} transform={`translate(540 ${1080})`}>
						<rect x={-410} y={-150} width={820} height={300} rx={36} fill="#0E1116" stroke="#CFE3FF" strokeWidth={5} />
						<text x={-56} y={-66} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={40} fill="#9FB6D8" textAnchor="end">
							CLEOPATRA
						</text>
						<path d="M -40 -80 L 40 -80 M 26 -92 L 42 -80 L 26 -68" stroke="#9FB6D8" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
						<text x={56} y={-66} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={40} fill="#9FB6D8" textAnchor="start">
							MOON
						</text>
						<text x={0} y={44} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={96} fill="#E8EEF8" textAnchor="middle">
							2,038 years
						</text>
						<text x={0} y={112} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={34} fill="#7A8AA4" textAnchor="middle">
							BARELY 21 CENTURIES
						</text>
					</g>

					{/* glowing ≠ verdict */}
					<g opacity={neq}>
						<circle cx={540} cy={860} r={116 + Math.sin(t * 4) * 6} fill="#0C0906" stroke="#F4B544" strokeWidth={6} />
						<text
							x={540}
							y={906}
							fontFamily={FONT_FAMILY}
							fontWeight={700}
							fontSize={132}
							fill="#F4B544"
							textAnchor="middle"
						>
							≠
						</text>
						<text x={540} y={1330} fontFamily={FONT_FAMILY} fontWeight={700} fontSize={52} fill="#F6E3B8" textAnchor="middle">
							NOTHING ALIKE
						</text>
					</g>
				</svg>
			) : null}

			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#F4B544" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
