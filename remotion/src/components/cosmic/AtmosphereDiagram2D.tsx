import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FONT_FAMILY, FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {clamp, mulberry32, smoothstep} from './textures';

export interface AtmosphereDiagram2DProps {
	diagramMode?: 'rayleigh_scatter';
	progressStart?: number;
	progressTotal?: number;
}

/**
 * Rayleigh scattering diagram — sunlight enters the atmosphere, short blue
 * wavelengths scatter in every direction (painting the sky), long red
 * wavelengths pass straight through, and the final beat dissolves the
 * atmosphere: no molecules, no scattering, no blue sky.
 *
 * Two small wavelength labels appear one at a time (on-screen text budget).
 */
export const AtmosphereDiagram2D: React.FC<AtmosphereDiagram2DProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);

	const stars = useMemo(() => {
		const rand = mulberry32(6101);
		return Array.from({length: 150}, (_, i) => ({
			id: i,
			x: rand() * 1080,
			y: rand() * 1180,
			r: 0.8 + rand() * 2.2,
			a: 0.2 + rand() * 0.6,
			ph: rand() * Math.PI * 2,
			warm: rand() > 0.8,
		}));
	}, []);

	const molecules = useMemo(() => {
		const rand = mulberry32(6203);
		return Array.from({length: 46}, (_, i) => ({
			id: i,
			x: 190 + rand() * 760,
			y: 660 + rand() * 520,
			s: 1.6 + rand() * 2.6,
			ph: rand(),
			scatter: 2 + Math.floor(rand() * 3),
			dir: rand() * Math.PI * 2,
		}));
	}, []);

	const sunX = 138;
	const sunY = 232;
	const entryY = 640;
	const groundY = 1252;
	const beamEndX = 792;

	const dissolve = smoothstep(0.66, 0.94, p);
	const bluePhase = smoothstep(0.08, 0.26, p) * (1 - smoothstep(0.78, 0.95, p));
	const redPhase = smoothstep(0.4, 0.54, p);
	const skyGlow = smoothstep(0.18, 0.5, p) * (1 - smoothstep(0.7, 0.92, p));
	const starsOn = smoothstep(0.66, 0.92, p);
	const entry = smoothstep(0.0, 0.1, p);

	return (
		<AbsoluteFill style={{background: 'radial-gradient(ellipse 95% 70% at 50% 38%, #0A1626 0%, #040812 62%, #01030A 100%)', overflow: 'hidden'}}>
			<FontLoader />
			<svg viewBox="0 0 1080 1920" style={{width: '100%', height: '100%', display: 'block'}}>
				<defs>
					<linearGradient id="atmoBand" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#0B2740" stopOpacity="0.25" />
						<stop offset="45%" stopColor="#1D5E86" stopOpacity="0.55" />
						<stop offset="100%" stopColor="#2C7FA8" stopOpacity="0.32" />
					</linearGradient>
					<linearGradient id="groundGrad" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#123240" />
						<stop offset="55%" stopColor="#08151E" />
						<stop offset="100%" stopColor="#02080E" />
					</linearGradient>
					<radialGradient id="sunGlow2" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#FFF6DA" stopOpacity="0.98" />
						<stop offset="30%" stopColor="#FFC96A" stopOpacity="0.55" />
						<stop offset="70%" stopColor="#FF8A38" stopOpacity="0.16" />
						<stop offset="100%" stopColor="#FF8A38" stopOpacity="0" />
					</radialGradient>
					<radialGradient id="blueWash" cx="50%" cy="50%" r="60%">
						<stop offset="0%" stopColor="#5AC8FA" stopOpacity="0.34" />
						<stop offset="60%" stopColor="#2E86C8" stopOpacity="0.14" />
						<stop offset="100%" stopColor="#2E86C8" stopOpacity="0" />
					</radialGradient>
					<linearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="1">
						<stop offset="0%" stopColor="#FFF3CE" stopOpacity="0.95" />
						<stop offset="60%" stopColor="#FFE2A2" stopOpacity="0.75" />
						<stop offset="100%" stopColor="#FFD08A" stopOpacity="0.35" />
					</linearGradient>
					<filter id="soft2" x="-40%" y="-40%" width="180%" height="180%">
						<feGaussianBlur stdDeviation="7" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
					<clipPath id="bandClip">
						<path d={`M 0 ${entryY} Q 540 ${entryY - 78} 1080 ${entryY} L 1080 ${groundY} Q 540 ${groundY - 46} 0 ${groundY} Z`} />
					</clipPath>
				</defs>

				{/* Ambient nebula wash so the top of frame never reads as dead black */}
				<ellipse cx={300 + Math.sin(t * 0.22) * 30} cy={420} rx={620} ry={460} fill="url(#blueWash)" opacity={0.5 + 0.2 * Math.sin(t * 0.4)} />
				<ellipse cx={860} cy={980} rx={520} ry={480} fill="#1B4B7A" opacity="0.12" />

				{/* Space stars — brighter once the atmosphere is gone */}
				{stars.map((s) => (
					<circle
						key={s.id}
						cx={s.x}
						cy={(s.y + t * 3) % 1180}
						r={s.r}
						fill={s.warm ? '#FFD8A0' : '#CFE6FF'}
						opacity={s.a * (0.35 + 0.65 * starsOn) * (0.7 + 0.3 * Math.sin(t * 1.6 + s.ph))}
					/>
				))}

				{/* Atmosphere band (dissolves on the final beat) */}
				<g opacity={1 - dissolvOpacity(dissolve)}>
					<path
						d={`M 0 ${entryY} Q 540 ${entryY - 78} 1080 ${entryY} L 1080 ${groundY} Q 540 ${groundY - 46} 0 ${groundY} Z`}
						fill="url(#atmoBand)"
						opacity={0.85}
					/>
					<path
						d={`M 0 ${entryY} Q 540 ${entryY - 78} 1080 ${entryY}`}
						fill="none"
						stroke="#7FD8FF"
						strokeWidth={2}
						opacity={0.35 * (0.4 + skyGlow)}
					/>
					{/* Faint pressure/altitude arcs */}
					{[0, 1, 2].map((i) => (
						<path
							key={i}
							d={`M -40 ${entryY + 60 + i * 150} Q 540 ${entryY - 18 + i * 150} 1120 ${entryY + 60 + i * 150}`}
							fill="none"
							stroke="#8CC6EC"
							strokeWidth={1.1}
							strokeDasharray="5 14"
							opacity={0.2 - i * 0.05}
						/>
					))}
				</g>

				{/* Blue sky wash that builds as scattering grows, then dies with the air */}
				<rect x={0} y={entryY - 60} width={1080} height={groundY - entryY + 60} fill="#2FA8DC" opacity={0.16 * skyGlow} />

				{/* Ground and horizon */}
				<rect x={0} y={groundY} width={1080} height={1920 - groundY} fill="url(#groundGrad)" />
				<path d={`M 0 ${groundY + 2} Q 540 ${groundY - 34} 1080 ${groundY + 2}`} fill="none" stroke="#3E6E8A" strokeWidth={2.4} opacity={0.45} />
				{/* Distant ridge silhouettes for depth */}
				<path
					d={`M 0 ${groundY + 90} L 120 ${groundY + 34} L 210 ${groundY + 74} L 320 ${groundY + 18} L 430 ${groundY + 76} L 540 ${groundY + 40} L 660 ${groundY + 86} L 780 ${groundY + 30} L 900 ${groundY + 72} L 1000 ${groundY + 44} L 1080 ${groundY + 80} L 1080 1920 L 0 1920 Z`}
					fill="#08202C"
					opacity={0.9}
				/>
				<path
					d={`M 0 ${groundY + 170} L 160 ${groundY + 110} L 300 ${groundY + 160} L 470 ${groundY + 104} L 640 ${groundY + 168} L 820 ${groundY + 118} L 980 ${groundY + 164} L 1080 ${groundY + 132} L 1080 1920 L 0 1920 Z`}
					fill="#051520"
					opacity={0.96}
				/>

				{/* Sun disc + corona */}
				<g opacity={entry}>
					<circle cx={sunX} cy={sunY} r={260} fill="url(#sunGlow2)" opacity={0.9} />
					<circle cx={sunX} cy={sunY} r={58} fill="#FFF4D2" />
					<circle cx={sunX} cy={sunY} r={70} fill="none" stroke="#F4B544" strokeWidth={2.2} strokeDasharray="9 9" opacity={0.55} />
				</g>

				{/* Incoming sunlight */}
				<g opacity={entry}>
					<line x1={sunX + 40} y1={sunY + 34} x2={beamEndX} y2={groundY - 12} stroke="url(#beamGrad)" strokeWidth={13} strokeLinecap="round" opacity={0.5} filter="url(#soft2)" />
					<line x1={sunX + 40} y1={sunY + 34} x2={beamEndX} y2={groundY - 12} stroke="#FFF6DC" strokeWidth={4.4} strokeLinecap="round" opacity={0.92} strokeDasharray="26 16" strokeDashoffset={-frame * 7} />
					{/* Secondary thinner rays for energy */}
					{[-1, 1].map((k) => (
						<line
							key={k}
							x1={sunX + 34}
							y1={sunY + 40}
							x2={beamEndX + k * 96}
							y2={groundY - 10 - Math.abs(k) * 26}
							stroke="#FFE9B8"
							strokeWidth={1.8}
							strokeLinecap="round"
							opacity={0.22}
							strokeDasharray="18 22"
							strokeDashoffset={-frame * 5}
						/>
					))}
				</g>

				{/* Scattering molecules: appear along the beam, emit blue in every direction */}
				<g clipPath="url(#bandClip)">
					{molecules.map((m) => {
						const appear = smoothstep(0.1 + m.ph * 0.18, 0.24 + m.ph * 0.18, p);
						if (appear < 0.02) return null;
						const visible = appear * (1 - dissolve);
						const pulse = 0.6 + 0.4 * Math.sin(t * 2.4 + m.ph * 6.28);
						const arms = Array.from({length: m.scatter}, (_, k) => {
							const ang = m.dir + (k / m.scatter) * Math.PI * 2 + Math.sin(t * 0.7 + m.ph * 4) * 0.22;
							const len = (46 + 26 * Math.sin(m.ph * 9 + k)) * (0.6 + 0.4 * bluePhase);
							const x2 = m.x + Math.cos(ang) * len;
							const y2 = m.y + Math.sin(ang) * len;
							const mx = m.x + Math.cos(ang) * len * 0.55 - Math.sin(ang) * 13;
							const my = m.y + Math.sin(ang) * len * 0.55 + Math.cos(ang) * 13;
							const armOpacity = visible * bluePhase * 0.85 * pulse;
							return {ang, x2, y2, mx, my, armOpacity, k};
						});
						return (
							<g key={m.id}>
								<circle cx={m.x} cy={m.y} r={m.s * (1 + 0.35 * pulse)} fill="#DFF6FF" opacity={visible * 0.9} />
								<circle cx={m.x} cy={m.y} r={m.s * 5.5} fill="#5AC8FA" opacity={visible * 0.16} />
								{arms.map((a) => (
									<g key={a.k} opacity={a.armOpacity}>
										<path d={`M ${m.x} ${m.y} Q ${a.mx} ${a.my} ${a.x2} ${a.y2}`} fill="none" stroke="#6FD8FF" strokeWidth={2.6} strokeLinecap="round" />
										<circle cx={a.x2} cy={a.y2} r={2.6} fill="#BFEFFF" />
									</g>
								))}
							</g>
						);
					})}
				</g>

				{/* Long wavelengths keep going: red path reaches the ground */}
				{redPhase > 0.01 ? (
					<g opacity={redPhase * (1 - dissolve * 0.5)}>
						<line x1={sunX + 40} y1={sunY + 34} x2={beamEndX} y2={groundY - 12} stroke="#FF7A4A" strokeWidth={3.4} strokeLinecap="round" strokeDasharray="16 12" strokeDashoffset={-frame * 9} opacity={0.9} />
						<circle cx={beamEndX} cy={groundY - 12} r={16 * redPhase} fill="#FF9A66" opacity={0.35} />
						<circle cx={beamEndX} cy={groundY - 12} r={5} fill="#FFD3B8" opacity={0.9} />
					</g>
				) : null}

				{/* Wavelength labels — one at a time */}
				<g opacity={bluePhase * (1 - dissolve)}>
					<rect x={706} y={690} width={252} height={62} rx={12} fill="rgba(6,16,28,0.72)" stroke="rgba(111,216,255,0.5)" strokeWidth={1.4} />
					<text x={730} y={733} fill="#8FE4FF" fontFamily={FONT_FAMILY} fontSize={30} fontWeight={700} letterSpacing={1}>
						BLUE 450 nm
					</text>
				</g>
				<g opacity={redPhase * (1 - dissolve)}>
					<rect x={672} y={1108} width={268} height={62} rx={12} fill="rgba(20,8,6,0.72)" stroke="rgba(255,138,96,0.5)" strokeWidth={1.4} />
					<text x={696} y={1151} fill="#FFB08A" fontFamily={FONT_FAMILY} fontSize={30} fontWeight={700} letterSpacing={1}>
						RED 700 nm
					</text>
				</g>

				{/* Foreground motes for depth */}
				{Array.from({length: 22}, (_, i) => {
					const rand = mulberry32(7000 + i);
					const x = rand() * 1080;
					const y = 1500 + rand() * 330;
					const r = 1.4 + rand() * 2.6;
					return <circle key={i} cx={x + Math.sin(t * 0.6 + i) * 6} cy={y} r={r} fill="#8FD8FF" opacity={0.18 * entry} />;
				})}
			</svg>

			<AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.42) 100%)', pointerEvents: 'none'}} />
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};

/** Keeps the band from vanishing instantly: full opacity until the dissolve starts. */
function dissolvOpacity(dissolve: number): number {
	return clamp(dissolve * 0.92, 0, 0.92);
}
