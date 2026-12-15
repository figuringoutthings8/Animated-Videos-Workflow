import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FONT_FAMILY, FontLoader} from '../Fonts';
import {clamp, mulberry32, smoothstep} from './textures';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface CosmicDiagram2DProps {
	diagramMode?: 'energy_balance';
	accent?: string;
	background?: string;
	foreground?: string;
	description?: string;
	narration?: string;
	progressStart?: number;
	progressTotal?: number;
}

/** Smooth continuous global progress bar across the full multi-shot episode. */
export const GlobalProgressBar: React.FC<{color?: string; startFrame?: number; totalFrames?: number}> = ({
	color = '#F4B544',
	startFrame = 0,
	totalFrames,
}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const denom = totalFrames && totalFrames > 0 ? totalFrames : durationInFrames;
	const pct = clamp(((startFrame + frame) / Math.max(denom, 1)) * 100, 0, 100);
	return (
		<div
			style={{
				position: 'absolute',
				left: '6%',
				right: '6%',
				bottom: '4.2%',
				height: 6,
				background: 'rgba(255,255,255,0.16)',
				borderRadius: 6,
				overflow: 'hidden',
				pointerEvents: 'none',
			}}
		>
			<div
				style={{
					height: '100%',
					width: `${pct}%`,
					background: `linear-gradient(90deg, #5AC8FA 0%, ${color} 68%, #FF7A2F 100%)`,
					borderRadius: 6,
					boxShadow: '0 0 12px rgba(244,181,68,0.55)',
				}}
			/>
		</div>
	);
};

/**
 * High-craft 2D kinetic Energy Balance diagram (Kurzgesagt / 3Blue1Brown polish).
 * Fills the entire 1080x1920 vertical frame with stars, orbital geometry, live solar
 * input cutoff, pulsing infrared heat-loss radiation waves, and cooling temperature bar.
 * Minimal on-screen text: only crisp numeric ticks & a single understated thermal readout.
 */
export const CosmicDiagram2D: React.FC<CosmicDiagram2DProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);

	const stars = useMemo(() => {
		const rand = mulberry32(3104);
		return Array.from({length: 140}, (_, i) => ({
			id: i,
			x: rand() * 1080,
			y: rand() * 1920,
			r: 0.9 + rand() * 2.4,
			a: 0.25 + rand() * 0.65,
			twinkleSpeed: 0.8 + rand() * 2.2,
			phase: rand() * Math.PI * 2,
			warm: rand() > 0.78,
		}));
	}, []);

	// Narrative choreography: 0..0.34 solar input weakens & cuts off; 0.34..1.0 heat radiates & cools
	const solarAlive = 1 - smoothstep(0.18, 0.56, p);
	const cooling = smoothstep(0.24, 0.98, p);
	const earthCx = 540;
	const earthCy = 980;
	const earthR = 205 + 8 * Math.sin(t * 0.9);
	const sunY = 230 - cooling * 140;
	const sunScale = 1 - cooling * 0.48;

	// Live surface temperature drops +15C -> -190C smoothly
	const tempC = Math.round(interpolate(cooling, [0, 1], [15, -190], {easing: Easing.inOut(Easing.cubic)}));

	// Mix planet glow from warm sunlit gold/blue to icy arctic cyan/slate
	const rimR = Math.round(interpolate(cooling, [0, 1], [255, 86]));
	const rimG = Math.round(interpolate(cooling, [0, 1], [174, 202]));
	const rimB = Math.round(interpolate(cooling, [0, 1], [72, 255]));
	const oceanTop = `rgb(${Math.round(interpolate(cooling, [0, 1], [26, 68]))},${Math.round(
		interpolate(cooling, [0, 1], [122, 168])
	)},${Math.round(interpolate(cooling, [0, 1], [196, 224]))})`;
	const oceanBot = `rgb(${Math.round(interpolate(cooling, [0, 1], [10, 14]))},${Math.round(
		interpolate(cooling, [0, 1], [32, 46])
	)},${Math.round(interpolate(cooling, [0, 1], [76, 98]))})`;

	const iceArc = smoothstep(0.32, 1.0, p);
	const gridRotate = t * 4.0;
	const energyPct = Math.round(interpolate(cooling, [0, 1], [100, 14]));
	const entry = smoothstep(0.0, 0.14, p);

	// Radiating outgoing infrared waves (8 radial directions)
	const waveCount = 10;
	const waveIndices = Array.from({length: waveCount}, (_, i) => i);

	return (
		<AbsoluteFill
			style={{
				background: 'radial-gradient(ellipse 90% 70% at 50% 42%, #0B162C 0%, #050914 58%, #02040A 100%)',
				overflow: 'hidden',
			}}
		>
			<FontLoader />
			<svg viewBox="0 0 1080 1920" style={{width: '100%', height: '100%', display: 'block'}}>
				<defs>
					<radialGradient id="sunGlow2d" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#FFF6D6" stopOpacity={0.95 * solarAlive} />
						<stop offset="28%" stopColor="#FFB84D" stopOpacity={0.62 * solarAlive} />
						<stop offset="68%" stopColor="#FF7A2F" stopOpacity={0.18 * solarAlive} />
						<stop offset="100%" stopColor="#FF7A2F" stopOpacity="0" />
					</radialGradient>
					<radialGradient id="earthBody2d" cx="46%" cy="30%" r="72%">
						<stop offset="0%" stopColor={oceanTop} />
						<stop offset="56%" stopColor="#0E345C" />
						<stop offset="100%" stopColor={oceanBot} />
					</radialGradient>
					<radialGradient id="earthHalo2d" cx="50%" cy="50%" r="50%">
						<stop offset="58%" stopColor={`rgb(${rimR},${rimG},${rimB})`} stopOpacity="0.42" />
						<stop offset="82%" stopColor={`rgb(${rimR},${rimG},${rimB})`} stopOpacity="0.12" />
						<stop offset="100%" stopColor="#000000" stopOpacity="0" />
					</radialGradient>
					<radialGradient id="coreHeat2d" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#FF8833" stopOpacity={0.85} />
						<stop offset="55%" stopColor="#D94E1F" stopOpacity={0.45} />
						<stop offset="100%" stopColor="#D94E1F" stopOpacity="0" />
					</radialGradient>
					<linearGradient id="tempGradBar" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#FF6B2B" />
						<stop offset="32%" stopColor="#F4B544" />
						<stop offset="65%" stopColor="#5AC8FA" />
						<stop offset="100%" stopColor="#1E5296" />
					</linearGradient>
					<radialGradient id="nebLeft2d" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#1F58A8" stopOpacity="0.28" />
						<stop offset="60%" stopColor="#123062" stopOpacity="0.09" />
						<stop offset="100%" stopColor="#050914" stopOpacity="0" />
					</radialGradient>
					<radialGradient id="nebRight2d" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#D66224" stopOpacity="0.20" />
						<stop offset="60%" stopColor="#6E2D12" stopOpacity="0.06" />
						<stop offset="100%" stopColor="#050914" stopOpacity="0" />
					</radialGradient>
					<clipPath id="earthClip2d">
						<circle cx={earthCx} cy={earthCy} r={earthR} />
					</clipPath>
					<filter id="glowSoft" x="-40%" y="-40%" width="180%" height="180%">
						<feGaussianBlur stdDeviation="8" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
				</defs>

				{/* Soft feathered ambient cosmic nebula washes */}
				<ellipse cx={260 + Math.sin(t * 0.25) * 40} cy={460} rx={620} ry={520} fill="url(#nebLeft2d)" />
				<ellipse cx={820 + Math.cos(t * 0.2) * 35} cy={1320} rx={640} ry={540} fill="url(#nebRight2d)" />

				{/* Twinkling starfield across 100% of frame */}
				{stars.map((s) => {
					const twinkle = 0.65 + 0.35 * Math.sin(t * s.twinkleSpeed + s.phase);
					return (
						<circle
							key={s.id}
							cx={s.x}
							cy={(s.y + t * 4) % 1920}
							r={s.r}
							fill={s.warm ? '#FFD8A0' : '#CFE6FF'}
							opacity={s.a * twinkle}
						/>
					);
				})}

				{/* Precision polar engineering rings (3Blue1Brown visual grammar) */}
				<g transform={`translate(${earthCx},${earthCy})`} opacity={0.28 + entry * 0.25}>
					{[290, 390, 500, 620].map((r, i) => (
						<circle
							key={r}
							r={r}
							fill="none"
							stroke={i === 1 ? '#5AC8FA' : '#7FA8D8'}
							strokeWidth={i === 0 ? 1.8 : 1.1}
							strokeDasharray={i % 2 === 0 ? '4 12' : '16 10'}
							transform={`rotate(${(i % 2 === 0 ? 1 : -1) * gridRotate * (0.4 + i * 0.15)})`}
							opacity={0.42 - i * 0.06}
						/>
					))}
					{/* Degree ticks around outer measurement ring */}
					{Array.from({length: 36}, (_, k) => {
						const ang = (k * Math.PI * 2) / 36 + t * 0.04;
						const len = k % 3 === 0 ? 16 : 8;
						return (
							<line
								key={k}
								x1={Math.cos(ang) * 390}
								y1={Math.sin(ang) * 390}
								x2={Math.cos(ang) * (390 + len)}
								y2={Math.sin(ang) * (390 + len)}
								stroke="#8CC6EC"
								strokeWidth={k % 3 === 0 ? 2.2 : 1.1}
								opacity={0.5}
							/>
						);
					})}
				</g>

				{/* Faint incoming Sun arc at top of frame */}
				<g opacity={Math.max(solarAlive, 0.08)}>
					<circle cx={earthCx} cy={sunY} r={340 * sunScale} fill="url(#sunGlow2d)" />
					<circle cx={earthCx} cy={sunY} r={78 * sunScale} fill="#FFE6A8" opacity={0.92 * solarAlive} />
					<circle
						cx={earthCx}
						cy={sunY}
						r={98 * sunScale}
						fill="none"
						stroke="#F4B544"
						strokeWidth="2.5"
						strokeDasharray="10 8"
						opacity={0.6 * solarAlive}
					/>
				</g>

				{/* Incoming solar energy beams (sever & dissolve cleanly as Earth goes rogue) */}
				{[-210, -105, 0, 105, 210].map((dx, i) => {
					const x0 = earthCx + dx * 0.55;
					const y0 = sunY + 110;
					const x1 = earthCx + dx * 0.72;
					const y1 = earthCy - earthR - 22;
					const dashOff = -frame * 8;
					const cutAlpha = smoothstep(0.14 + i * 0.04, 0.44 + i * 0.03, p);
					return (
						<g key={dx}>
							{/* Ghost dashed broken trajectory */}
							<line
								x1={x0}
								y1={y0}
								x2={x1}
								y2={y1}
								stroke="#F4B544"
								strokeWidth="3"
								strokeDasharray="8 16"
								opacity={0.18 + 0.14 * (1 - cutAlpha)}
							/>
							{/* Active luminous solar flux */}
							<line
								x1={x0}
								y1={y0}
								x2={x1}
								y2={lerp(y1, y0 + 110, cutAlpha)}
								stroke="#FFD070"
								strokeWidth={i === 2 ? 7 : 4.5}
								strokeLinecap="round"
								strokeDasharray="24 18"
								strokeDashoffset={dashOff}
								filter="url(#glowSoft)"
								opacity={(1 - cutAlpha * 0.92) * 0.92}
							/>
							{/* Downward photon arrow head */}
							{cutAlpha < 0.7 ? (
								<polygon
									points={`${x1},${y1 + 8} ${x1 - 11},${y1 - 14} ${x1 + 11},${y1 - 14}`}
									fill="#FFD578"
									opacity={(1 - cutAlpha / 0.7) * 0.9}
								/>
							) : null}
						</g>
					);
				})}

				{/* Expanding cutoff wave mark across incoming rays */}
				{p > 0.2 && p < 0.65 ? (
					<g opacity={Math.sin(clamp((p - 0.2) / 0.45, 0, 1) * Math.PI)}>
						<line
							x1={earthCx - 260}
							y1={515}
							x2={earthCx + 260}
							y2={515}
							stroke="#FF6B3D"
							strokeWidth="3.5"
							strokeDasharray="18 10"
						/>
						<circle cx={earthCx - 260} cy={515} r={6} fill="#FF6B3D" />
						<circle cx={earthCx + 260} cy={515} r={6} fill="#FF6B3D" />
					</g>
				) : null}

				{/* Outgoing infrared thermal radiation pulse rings */}
				{[0, 1, 2, 3].map((k) => {
					const cycle = ((t * 0.42 + k * 0.25) % 1 + 1) % 1;
					const r = earthR + 18 + cycle * 320;
					const alpha = Math.pow(1 - cycle, 1.55) * (0.28 + cooling * 0.46);
					return (
						<circle
							key={k}
							cx={earthCx}
							cy={earthCy}
							r={r}
							fill="none"
							stroke={cycle < 0.45 ? '#FF7B29' : '#E05428'}
							strokeWidth={3.5 * (1 - cycle * 0.5)}
							opacity={alpha}
						/>
					);
				})}

				{/* Outgoing wavy infrared escape vectors */}
				{waveIndices.map((i) => {
					const baseAng = -Math.PI * 0.12 + (i * Math.PI * 2) / waveCount;
					const travel = ((t * 1.15 + i * 0.19) % 1 + 1) % 1;
					const r0 = earthR + 24 + travel * 45;
					const r1 = r0 + 135;
					const pts: string[] = [];
					for (let s = 0; s <= 14; s++) {
						const frac = s / 14;
						const rad = lerp(r0, r1, frac);
						const wob = Math.sin(frac * Math.PI * 4 - t * 9 + i) * 9;
						const px = earthCx + Math.cos(baseAng) * rad - Math.sin(baseAng) * wob;
						const py = earthCy + Math.sin(baseAng) * rad + Math.cos(baseAng) * wob;
						pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
					}
					const alpha = Math.sin(travel * Math.PI) * (0.55 + cooling * 0.35);
					const tipX = earthCx + Math.cos(baseAng) * (r1 + 8);
					const tipY = earthCy + Math.sin(baseAng) * (r1 + 8);
					return (
						<g key={i} opacity={alpha}>
							<polyline points={pts.join(' ')} fill="none" stroke="#FF8538" strokeWidth="4.2" strokeLinecap="round" />
							<circle cx={tipX} cy={tipY} r={5.5} fill="#FFB366" />
						</g>
					);
				})}

				{/* Earth atmospheric outer glow */}
				<circle cx={earthCx} cy={earthCy} r={earthR + 100} fill="url(#earthHalo2d)" />

				{/* Earth sphere + cutaway geothermal core hint + expanding polar frost */}
				<circle cx={earthCx} cy={earthCy} r={earthR} fill="url(#earthBody2d)" />
				<g clipPath="url(#earthClip2d)">
					{/* Stylized continental shapes gently drifting across globe */}
					<g transform={`translate(${earthCx - 160 + t * 14},${earthCy - 120})`} opacity={lerp(0.85, 0.55, cooling)}>
						<path
							d="M 45 70 C 90 35, 160 40, 185 88 C 202 120, 165 150, 152 178 C 122 205, 82 182, 58 148 C 30 112, 18 92, 45 70 Z"
							fill={cooling > 0.55 ? '#8FB6D4' : '#3C8560'}
						/>
						<path
							d="M 228 110 C 265 92, 322 108, 340 155 C 350 198, 315 245, 282 268 C 254 240, 240 195, 224 155 Z"
							fill={cooling > 0.55 ? '#9BC2DE' : '#3A7D5B'}
						/>
						<path
							d="M 105 228 C 138 214, 174 238, 162 288 C 148 312, 114 316, 102 278 Z"
							fill={cooling > 0.55 ? '#A6CCE6' : '#4E8C62'}
						/>
					</g>
					{/* Subtle inner geothermal heat core visible beneath cooling crust */}
					<circle cx={earthCx} cy={earthCy} r={earthR * 0.44} fill="url(#coreHeat2d)" opacity={0.34 + 0.1 * Math.sin(t * 2.1)} />
					{/* Polar frost advancing toward equator + wispy cloud bands */}
					<path
						d={`M ${earthCx - 220} ${earthCy - 52} Q ${earthCx - 60} ${earthCy - 72} ${earthCx + 100} ${earthCy - 46} Q ${earthCx + 180} ${earthCy - 35} ${earthCx + 240} ${earthCy - 58}`}
						fill="none"
						stroke="rgba(225,242,255,0.28)"
						strokeWidth="12"
						strokeLinecap="round"
						transform={`translate(${Math.sin(t * 0.5) * 18}, 0)`}
					/>
					<path
						d={`M ${earthCx - 240} ${earthCy + 64} Q ${earthCx - 40} ${earthCy + 42} ${earthCx + 140} ${earthCy + 76} Q ${earthCx + 210} ${earthCy + 85} ${earthCx + 260} ${earthCy + 62}`}
						fill="none"
						stroke="rgba(215,238,255,0.24)"
						strokeWidth="10"
						strokeLinecap="round"
						transform={`translate(${Math.cos(t * 0.45) * 16}, 0)`}
					/>
					<ellipse
						cx={earthCx}
						cy={earthCy - earthR + 24}
						rx={earthR * 1.1}
						ry={34 + iceArc * 115}
						fill="rgba(210,240,255,0.68)"
					/>
					<ellipse
						cx={earthCx}
						cy={earthCy + earthR - 24}
						rx={earthR * 1.1}
						ry={30 + iceArc * 102}
						fill="rgba(200,235,255,0.64)"
					/>
					{/* Day/night directional shading */}
					<circle cx={earthCx} cy={earthCy} r={earthR} fill="none" stroke={`rgba(${rimR},${rimG},${rimB},0.72)`} strokeWidth="6" />
				</g>

				{/* Minimal live Energy Balance meter (left) */}
				<g transform="translate(88, 700)" opacity={0.88 * entry}>
					<rect x="0" y="0" width="22" height="560" rx="11" fill="rgba(255,255,255,0.08)" stroke="rgba(160,210,255,0.32)" strokeWidth="1.5" />
					<rect
						x="3"
						y={560 - (energyPct / 100) * 554 - 3}
						width="16"
						height={(energyPct / 100) * 554}
						rx="8"
						fill="url(#tempGradBar)"
					/>
					{/* Indicator triangle */}
					<polygon
						points={`30,${560 - (energyPct / 100) * 554} 44,${560 - (energyPct / 100) * 554 - 8} 44,${560 - (energyPct / 100) * 554 + 8}`}
						fill="#F3EBDD"
					/>
					<text x="11" y="-20" textAnchor="middle" fill="#A8CAE6" fontFamily={FONT_FAMILY} fontSize="22" fontWeight="700" letterSpacing="2">
						K
					</text>
				</g>

				{/* Single understated temperature readout on right edge (respects text budget!) */}
				<g transform="translate(945, 980)" opacity={0.92 * entry}>
					<text
						x="0"
						y="0"
						textAnchor="end"
						fill={tempC > -25 ? '#FFB65C' : '#7AD4FF'}
						fontFamily={FONT_FAMILY}
						fontSize="60"
						fontWeight="700"
						letterSpacing="-1"
					>
						{tempC > 0 ? `+${tempC}°C` : `${tempC}°C`}
					</text>
					<line x1="-175" y1="22" x2="0" y2="22" stroke="rgba(160,210,255,0.38)" strokeWidth="2" />
				</g>
			</svg>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 54%, rgba(0,0,0,0.38) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};
