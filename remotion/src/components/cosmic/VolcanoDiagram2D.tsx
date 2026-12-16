import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FONT_FAMILY, FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {clamp, mulberry32, smoothstep} from './textures';

export type VolcanoDiagramMode = 'aerosol_cross_section' | 'sun_reflection';

export interface VolcanoDiagram2DProps {
	diagramMode?: VolcanoDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	description?: string;
	narration?: string;
}

/**
 * Atmospheric cross-section diagrams for EP06.
 *
 * `aerosol_cross_section`: the eruption plume rises through the column, SO2
 * transforms into sulfate aerosol particles that spread into a high veil —
 * labels build one at a time with the narration.
 *
 * `sun_reflection`: the established veil reflects incoming sunlight back to
 * space while the ground dims beneath it.
 */
export const VolcanoDiagram2D: React.FC<VolcanoDiagram2DProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);
	const mode: VolcanoDiagramMode = props.diagramMode ?? 'aerosol_cross_section';

	const plume = useMemo(() => {
		const rand = mulberry32(4816);
		return Array.from({length: 40}, (_, i) => ({
			id: i,
			seed: rand(),
			off: rand(),
			lane: (rand() - 0.5) * 2,
			s: 7 + rand() * 13,
			ph: rand() * Math.PI * 2,
		}));
	}, []);

	const veil = useMemo(() => {
		const rand = mulberry32(9112);
		return Array.from({length: 54}, (_, i) => ({
			id: i,
			x: 70 + rand() * 940,
			y: 548 + rand() * 150,
			s: 9 + rand() * 17,
			ph: rand(),
			depth: rand(),
		}));
	}, []);

	const motes = useMemo(() => {
		const rand = mulberry32(2026);
		return Array.from({length: 24}, (_, i) => ({
			id: i,
			x: rand() * 1080,
			y: 300 + rand() * 1500,
			s: 1.4 + rand() * 3,
			ph: rand() * Math.PI * 2,
		}));
	}, []);

	const groundY = 1552;
	const volcanoX = 250;
	const volcanoTop = 1300;

	// sequential label windows (one element at a time — on-screen text budget)
	const so2Label = mode === 'aerosol_cross_section' ? smoothstep(0.1, 0.2, p) * (1 - smoothstep(0.5, 0.6, p)) : 0;
	const aerosolLabel = smoothstep(0.54, 0.66, p) * (1 - smoothstep(0.94, 1, p));
	const reflectPhase = mode === 'sun_reflection' ? smoothstep(0.3, 0.5, p) : 0;
	const dimGround = mode === 'sun_reflection' ? smoothstep(0.45, 0.9, p) : 0;
	const buildVeil = mode === 'sun_reflection' ? 1 : smoothstep(0.42, 0.8, p);

	return (
		<AbsoluteFill
			style={{
				background:
					mode === 'sun_reflection'
						? 'radial-gradient(ellipse 95% 70% at 50% 34%, #0C1A30 0%, #060D1A 58%, #03060E 100%)'
						: 'radial-gradient(ellipse 95% 70% at 50% 40%, #0E1B30 0%, #070E1C 60%, #03060E 100%)',
				overflow: 'hidden',
			}}
		>
			<FontLoader />
			<svg viewBox="0 0 1080 1920" style={{width: '100%', height: '100%', display: 'block'}}>
				<defs>
					<linearGradient id="vSky" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#071120" />
						<stop offset="46%" stopColor="#12233C" />
						<stop offset="100%" stopColor="#2A3448" />
					</linearGradient>
					<linearGradient id="vGround" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#241E24" />
						<stop offset="55%" stopColor="#120E14" />
						<stop offset="100%" stopColor="#070509" />
					</linearGradient>
					<radialGradient id="vEmber" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#FF8A3C" stopOpacity="0.85" />
						<stop offset="55%" stopColor="#C2521F" stopOpacity="0.3" />
						<stop offset="100%" stopColor="#C2521F" stopOpacity="0" />
					</radialGradient>
					<radialGradient id="vSun" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#FFF7DE" stopOpacity="1" />
						<stop offset="26%" stopColor="#FFD98C" stopOpacity="0.7" />
						<stop offset="65%" stopColor="#FFB45C" stopOpacity="0.2" />
						<stop offset="100%" stopColor="#FFB45C" stopOpacity="0" />
					</radialGradient>
					<linearGradient id="vBeam" x1="0" y1="0" x2="0.4" y2="1">
						<stop offset="0%" stopColor="#FFF3CE" stopOpacity="0.95" />
						<stop offset="100%" stopColor="#FFD08A" stopOpacity="0.5" />
					</linearGradient>
					<filter id="vSoft" x="-50%" y="-50%" width="200%" height="200%">
						<feGaussianBlur stdDeviation="6" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
				</defs>

				{/* sky column */}
				<rect x={0} y={0} width={1080} height={1920} fill="url(#vSky)" />

				{/* altitude bands — dashed, subtle, drifting upward with the plume */}
				{[0, 1, 2].map((i) => (
					<path
						key={i}
						d={`M -30 ${1180 - i * 330 + Math.sin(t * 0.5 + i) * 6} Q 540 ${1130 - i * 330} 1110 ${1180 - i * 330 + Math.sin(t * 0.4 + i) * 6}`}
						fill="none"
						stroke="#7FA8D8"
						strokeWidth={1.4}
						strokeDasharray="6 18"
						opacity={0.22 - i * 0.045}
					/>
				))}

				{/* persistent lit lower third — ground band so caption space is never dead space */}
				<rect x={0} y={groundY} width={1080} height={1920 - groundY} fill="url(#vGround)" />
				<path
					d={`M 0 ${groundY + 4} Q 540 ${groundY - 30} 1080 ${groundY + 4} L 1080 1920 L 0 1920 Z`}
					fill="#0B0A10"
					opacity={0.95}
				/>
				{/* rolling hills silhouette */}
				<path
					d={`M 0 ${groundY - 26} L 150 ${groundY - 74} L 320 ${groundY - 34} L 470 ${groundY - 82} L 640 ${groundY - 40} L 820 ${groundY - 88} L 960 ${groundY - 46} L 1080 ${groundY - 70} L 1080 ${groundY + 40} L 0 ${groundY + 40} Z`}
					fill="#171520"
				/>

				{/* sun foreshadow / hero sun */}
				<g opacity={mode === 'sun_reflection' ? 1 : smoothstep(0.6, 0.95, p) * 0.8}>
					<circle cx={872} cy={252} r={330} fill="url(#vSun)" opacity={0.85 + 0.1 * Math.sin(t * 1.7)} />
					<circle cx={872} cy={252} r={74} fill="#FFF6DC" />
					<circle cx={872} cy={252} r={96} fill="none" stroke="#F4B544" strokeWidth={2.4} strokeDasharray="12 12" opacity={0.6} />
				</g>

				{/* eruption ember glow at the volcano base */}
				<ellipse cx={volcanoX} cy={volcanoTop + 30} rx={330} ry={210} fill="url(#vEmber)" opacity={0.7 + 0.18 * Math.sin(t * 6)} />

				{/* volcano silhouette */}
				<path
					d={`M ${volcanoX - 330} ${groundY - 10} L ${volcanoX - 96} ${volcanoTop + 44} L ${volcanoX - 52} ${volcanoTop + 16} L ${volcanoX + 44} ${volcanoTop + 20} L ${volcanoX + 92} ${volcanoTop + 50} L ${volcanoX + 340} ${groundY - 10} Z`}
					fill="#141118"
				/>
				<path
					d={`M ${volcanoX - 96} ${volcanoTop + 44} L ${volcanoX - 52} ${volcanoTop + 16} L ${volcanoX + 44} ${volcanoTop + 20} L ${volcanoX + 92} ${volcanoTop + 50} L ${volcanoX + 60} ${volcanoTop + 66} L ${volcanoX - 64} ${volcanoTop + 62} Z`}
					fill="#FF7A2E"
					opacity={0.8 + 0.2 * Math.sin(t * 8)}
				/>

				{/* rising plume: SO2 climbs, then transforms into spreading aerosol */}
				{mode === 'aerosol_cross_section'
					? plume.map((q) => {
							const life = (q.off + p * 1.9 + t * 0.06) % 1;
							const y = volcanoTop + 30 - life * (volcanoTop - 470);
							const spread = 22 + life * 190;
							const x = volcanoX + q.lane * spread + Math.sin(t * 1.3 + q.ph) * 12;
							const high = smoothstep(0.4, 0.78, life);
							const hot = 1 - smoothstep(0.06, 0.3, life);
							const fade = (1 - smoothstep(0.86, 1, life)) * smoothstep(0, 0.06, p + 0.06);
							const r = q.s * (0.5 + life * 1.05);
							const fill = hot > 0.4 ? '#FF8A3C' : high > 0.55 ? '#E9E2CF' : '#6E6A66';
							return (
								<g key={q.id} opacity={fade}>
									<circle cx={x} cy={y} r={r} fill={fill} opacity={0.55 + 0.3 * Math.max(high, hot)} />
									<circle cx={x} cy={y} r={r * 2.1} fill={hot > 0.4 ? '#C2521F' : high > 0.55 ? '#CFC8B2' : '#4A4744'} opacity={0.15} />
								</g>
							);
					  })
					: null}

				{/* established sulfate aerosol veil — builds in mode A, persistent in mode B */}
				<g opacity={mode === 'sun_reflection' ? 0.95 : buildVeil}>
					{veil.map((v) => {
						const born = 0.42 + v.ph * 0.3;
						const appear = mode === 'sun_reflection' ? 1 : smoothstep(born, born + 0.14, p);
						const shimmer = 0.7 + 0.3 * Math.sin(t * 1.8 + v.ph * 6.3);
						const x = v.x + Math.sin(t * 0.5 + v.ph * 5) * 9;
						const y = v.y + Math.cos(t * 0.42 + v.ph * 4) * 7;
						return (
							<g key={v.id} opacity={appear * shimmer * (0.4 + v.depth * 0.5)}>
								<circle cx={x} cy={y} r={v.s} fill={v.depth > 0.5 ? '#F0EAD8' : '#CFC8B2'} opacity={0.55} />
								<circle cx={x} cy={y} r={v.s * 2.4} fill="#CFC8B2" opacity={0.12} />
							</g>
						);
					})}
					<rect x={40} y={566} width={1000} height={120} rx={60} fill="#CFC8B2" opacity={0.13 * (mode === 'sun_reflection' ? 1 : buildVeil)} />
				</g>

				{/* sunlight: incoming beams; in mode B they bounce off the veil back to space */}
				{mode === 'sun_reflection' ? (
					<g>
						{[
							[790, 330, 330, 1330],
							[836, 348, 470, 1350],
							[878, 366, 616, 1338],
						].map(([x1, y1, x2, y2], i) => {
							const on = smoothstep(0.06 + i * 0.07, 0.24 + i * 0.07, p);
							return (
								<g key={i} opacity={on}>
									<line
										x1={x1}
										y1={y1}
										x2={x2}
										y2={y2}
										stroke="url(#vBeam)"
										strokeWidth={12}
										strokeLinecap="round"
										opacity={0.4}
										filter="url(#vSoft)"
									/>
									<line
										x1={x1}
										y1={y1}
										x2={x2}
										y2={y2}
										stroke="#FFF6DC"
										strokeWidth={4}
										strokeLinecap="round"
										opacity={0.9}
										strokeDasharray="30 18"
										strokeDashoffset={-frame * 8}
									/>
								</g>
							);
						})}
						{/* reflected rays leaving the veil back toward space (mirror over the layer) */}
						{[
							[380, 648, 150, 250],
							[540, 662, 318, 214],
							[700, 652, 486, 236],
						].map(([x1, y1, x2, y2], i) => {
							const on = reflectPhase * smoothstep(i * 0.1, 0.3 + i * 0.1, p);
							return (
								<g key={i} opacity={on * 0.95}>
									<line
										x1={x1}
										y1={y1}
										x2={x2}
										y2={y2}
										stroke="#BFE3FF"
										strokeWidth={4.4}
										strokeLinecap="round"
										strokeDasharray="26 20"
										strokeDashoffset={-frame * 9}
										opacity={0.85}
									/>
									<circle cx={x1} cy={y1} r={10} fill="#DFF1FF" opacity={0.75 * (0.7 + 0.3 * Math.sin(t * 5 + i))} />
									<circle cx={x2} cy={y2} r={6} fill="#DFF1FF" opacity={0.7} />
								</g>
							);
						})}
						{/* ground dims as less sunlight gets through */}
						<rect x={0} y={groundY - 90} width={1080} height={90} fill="#05070C" opacity={0.55 * dimGround} />
						<rect x={0} y={groundY} width={1080} height={368} fill="#04060A" opacity={0.5 * dimGround} />
					</g>
				) : null}

				{/* SO2 label — one brief element, shown while the plume climbs */}
				<g opacity={so2Label}>
					<rect x={470} y={1030} width={172} height={64} rx={14} fill="rgba(8,14,26,0.82)" stroke="rgba(244,181,68,0.55)" strokeWidth={1.6} />
					<text x={556} y={1075} fill="#F4B544" fontFamily={FONT_FAMILY} fontSize={36} fontWeight={700} letterSpacing={2} textAnchor="middle">
						SO2
					</text>
				</g>

				{/* Sulfate aerosol label — appears once the veil forms */}
				<g opacity={aerosolLabel}>
					<rect x={306} y={470} width={470} height={64} rx={14} fill="rgba(8,14,26,0.82)" stroke="rgba(233,226,207,0.5)" strokeWidth={1.6} />
					<text x={541} y={514} fill="#E9E2CF" fontFamily={FONT_FAMILY} fontSize={34} fontWeight={700} letterSpacing={2} textAnchor="middle">
						SULFATE AEROSOL
					</text>
				</g>

				{/* foreground depth motes */}
				{motes.map((m) => (
					<circle
						key={m.id}
						cx={m.x + Math.sin(t * 0.5 + m.ph) * 10}
						cy={((m.y - t * 12) % 1920 + 1920) % 1920}
						r={m.s}
						fill="#9FC0E8"
						opacity={0.16}
					/>
				))}
			</svg>

			<AbsoluteFill
				style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.44) 100%)', pointerEvents: 'none'}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#F4B544" />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};
