import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {clamp, mulberry32, smoothstep} from './textures';

export type RomanDiagramMode = 'cross_section' | 'crack_repair';

export interface RomanDiagram2DProps {
	diagramMode?: RomanDiagramMode;
	progressStart?: number;
	progressTotal?: number;
	description?: string;
	narration?: string;
}

/**
 * EP08 diagrams.
 *
 * `cross_section`: concrete material cross-section — aggregate in a lime matrix;
 * white lime clasts pop in and the LIME CLASTS label draws on as they are spoken.
 *
 * `crack_repair`: the self-repair sequence — crack opens, water enters (H2O),
 * fragments dissolve, Ca2+ moves through, minerals fill the crack and it heals.
 * Each stage builds with the narration, one label at a time.
 */
export const RomanDiagram2D: React.FC<RomanDiagram2DProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);
	const mode: RomanDiagramMode = props.diagramMode ?? 'cross_section';

	// ---- cross_section derived values ----
	const agg = useMemo(() => {
		const rand = mulberry32(79);
		return Array.from({length: 24}, (_, i) => {
			const a = rand() * Math.PI * 2;
			const r = Math.sqrt(rand()) * 400;
			return {
				id: i,
				cx: 540 + Math.cos(a) * r,
				cy: 940 + Math.sin(a) * r * 0.8,
				rx: 40 + rand() * 78,
				ry: 32 + rand() * 56,
				rot: rand() * 180,
				tone: rand(),
			};
		});
	}, []);
	const clasts = useMemo(() => {
		const rand = mulberry32(505);
		return Array.from({length: 13}, (_, i) => ({
			id: i,
			cx: 240 + rand() * 600,
			cy: 760 + rand() * 420,
			r: 16 + rand() * 22,
			ph: rand(),
			delay: 0.18 + (i / 13) * 0.4,
		}));
	}, []);
	const heroClast = {cx: 540, cy: 950, r: 46};
	const labelOn = smoothstep(0.4, 0.56, p) * (1 - smoothstep(0.9, 0.99, p) * 0.4);
	const labelDraw = smoothstep(0.4, 0.62, p);

	// ---- crack_repair derived values ----
	const crackPath = 'M 540 470 L 505 700 L 560 900 L 515 1140 L 545 1440';
	const stages = {
		crack: smoothstep(0.02, 0.16, p),
		water: smoothstep(0.18, 0.36, p),
		dissolve: smoothstep(0.34, 0.52, p),
		calcium: smoothstep(0.5, 0.68, p),
		fill: smoothstep(0.64, 0.86, p),
	};
	const labelStage =
		stages.calcium > 0.5 && stages.fill < 0.5
			? 'Ca²⁺'
			: stages.water > 0.5 && stages.dissolve < 0.5
			? 'H₂O'
			: stages.fill >= 0.5
			? 'HEALED'
			: null;
	const drops = useMemo(
		() => Array.from({length: 7}, (_, i) => ({id: i, ph: i / 7})),
		[]
	);
	const wisps = useMemo(
		() => Array.from({length: 6}, (_, i) => ({id: i, ph: i / 6, x: 430 + ((i * 97) % 240)})),
		[]
	);
	const fillCrystals = useMemo(() => {
		const rand = mulberry32(414);
		return Array.from({length: 22}, (_, i) => ({
			id: i,
			cx: 540 + (rand() - 0.5) * 90,
			cy: 500 + (i / 22) * 940 + (rand() - 0.5) * 60,
			a: rand() * Math.PI * 2,
			s: 14 + rand() * 20,
			delay: (i / 22) * 0.6,
		}));
	}, []);
	const healedFlash = smoothstep(0.84, 0.92, p) * (1 - smoothstep(0.94, 1, p) * 0.5);

	const soilSpecks = useMemo(() => {
		const rand = mulberry32(64);
		return Array.from({length: 70}, (_, i) => ({
			id: i,
			x: rand() * 1080,
			y: 460 + rand() * 1300,
			r: 2.5 + rand() * 6,
			o: 0.06 + rand() * 0.1,
		}));
	}, []);

	return (
		<AbsoluteFill style={{backgroundColor: mode === 'cross_section' ? '#2E2A24' : '#252C31'}}>
			<FontLoader />
			{mode === 'cross_section' ? (
				<svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<linearGradient id="csBg" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#413B31" />
							<stop offset="55%" stopColor="#34302A" />
							<stop offset="100%" stopColor="#211E19" />
						</linearGradient>
						<linearGradient id="mortarBand" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#9A9282" />
							<stop offset="100%" stopColor="#7E7768" />
						</linearGradient>
						<radialGradient id="clastGlow" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#FFFDF2" stopOpacity="0.9" />
							<stop offset="100%" stopColor="#FFFDF2" stopOpacity="0" />
						</radialGradient>
					</defs>

					<rect x={0} y={0} width={1080} height={1920} fill="url(#csBg)" />
					{/* top dark band (void above the section) */}
					<rect x={0} y={0} width={1080} height={430} fill="#1C1915" />
					<rect x={0} y={408} width={1080} height={26} fill="#57503F" opacity={0.7} />

					{/* mortar band building downward with the narration */}
					<rect x={0} y={434} width={1080} height={Math.max(0, smoothstep(0, 0.22, p) * 1486)} fill="url(#mortarBand)" />

					{/* specks */}
					{soilSpecks.map((sp) => (
						<circle key={sp.id} cx={sp.x} cy={sp.y} r={sp.r} fill="#6E675A" opacity={sp.o * smoothstep(0.05, 0.3, p)} />
					))}

					{/* aggregate stones */}
					{agg.map((a) => {
						const on = smoothstep(0.1 + (a.id % 7) * 0.03, 0.3 + (a.id % 7) * 0.03, p);
						return (
							<ellipse
								key={a.id}
								cx={a.cx}
								cy={a.cy}
								rx={a.rx * on}
								ry={a.ry * on}
								transform={`rotate(${a.rot} ${a.cx} ${a.cy})`}
								fill={a.tone > 0.5 ? '#B8AE96' : '#948B76'}
								stroke="#6E6752"
								strokeWidth={4}
								opacity={0.96}
							/>
						);
					})}

					{/* white lime clasts popping in */}
					{clasts.map((c) => {
						const on = smoothstep(c.delay, c.delay + 0.14, p);
						const pulse = 1 + 0.07 * Math.sin(t * 2.6 + c.ph * TWO_PI_LOCAL);
						return (
							<g key={c.id} opacity={on}>
								<circle cx={c.cx} cy={c.cy} r={c.r * 2.2 * pulse} fill="url(#clastGlow)" opacity={0.5} />
								<circle cx={c.cx} cy={c.cy} r={c.r * pulse} fill="#F8F5E8" stroke="#D8D2BE" strokeWidth={3} />
							</g>
						);
					})}
					{/* hero clast */}
					<g opacity={smoothstep(0.3, 0.46, p)}>
						<circle cx={heroClast.cx} cy={heroClast.cy} r={heroClast.r * 2.4} fill="url(#clastGlow)" opacity={0.65} />
						<circle cx={heroClast.cx} cy={heroClast.cy} r={heroClast.r * (1 + 0.05 * Math.sin(t * 2.4))} fill="#FFFCF0" stroke="#D8D2BE" strokeWidth={4} />
						<circle cx={heroClast.cx - 12} cy={heroClast.cy - 12} r={heroClast.r * 0.3} fill="#FFFFFF" opacity={0.9} />
					</g>

					{/* LIME CLASTS label with arrow to the hero clast */}
					<g opacity={labelOn}>
						<line
							x1={heroClast.cx + 60}
							y1={heroClast.cy - 40}
							x2={heroClast.cx + 60 + 240 * labelDraw}
							y2={heroClast.cy - 40 - 150 * labelDraw}
							stroke="#FFF8E4"
							strokeWidth={5}
							strokeLinecap="round"
						/>
						<circle cx={heroClast.cx + 60} cy={heroClast.cy - 40} r={9} fill="#FFF8E4" />
						<text
							x={heroClast.cx + 90}
							y={heroClast.cy - 216}
							fill="#FFFDF2"
							fontFamily="Georgia, serif"
							fontSize={54}
							letterSpacing={6}
							opacity={labelDraw}
						>
							LIME CLASTS
						</text>
					</g>

					{/* subtle scan shimmer */}
					<rect
						x={((t * 140) % 1600) - 300}
						y={430}
						width={140}
						height={1490}
						fill="#FFFFFF"
						opacity={0.05}
						transform={`skewX(-8)`}
					/>
				</svg>
			) : (
				<svg width="1080" height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', top: 0, left: 0}}>
					<defs>
						<linearGradient id="crBg" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#3A444B" />
							<stop offset="100%" stopColor="#20272C" />
						</linearGradient>
						<linearGradient id="wallL" x1="0" y1="0" x2="1" y2="0">
							<stop offset="0%" stopColor="#8E8778" />
							<stop offset="100%" stopColor="#A8A090" />
						</linearGradient>
						<linearGradient id="wallR" x1="0" y1="0" x2="1" y2="0">
							<stop offset="0%" stopColor="#A8A090" />
							<stop offset="100%" stopColor="#8E8778" />
						</linearGradient>
						<linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#9FE0F2" />
							<stop offset="100%" stopColor="#5FB4D4" />
						</linearGradient>
					</defs>

					<rect x={0} y={0} width={1080} height={1920} fill="url(#crBg)" />
					{/* concrete walls flanking the crack */}
					<rect x={0} y={340} width={505} height={1400} fill="url(#wallL)" />
					<rect x={575} y={340} width={505} height={1400} fill="url(#wallR)" />
					{/* aggregate texture in the walls */}
					{soilSpecks.slice(0, 46).map((sp) => (
						<ellipse
							key={sp.id}
							cx={sp.x < 540 ? sp.x : sp.x + 80}
							cy={380 + (sp.y % 1300)}
							r={sp.r * 1.6}
							fill={sp.o > 0.1 ? '#7E7768' : '#B4AC98'}
							opacity={0.65}
						/>
					))}

					{/* the crack opening */}
					<path
						d={crackPath}
						stroke="#12161A"
						strokeWidth={Math.max(2, 46 * stages.crack)}
						strokeLinejoin="round"
						fill="none"
						opacity={stages.crack}
					/>

					{/* water entering — drops sliding down the crack */}
					{stages.water > 0.02
						? drops.map((d) => {
								const f = (t * 0.55 + d.ph) % 1;
								const y = 470 + f * 960;
								// approximate crack x at y via piecewise lerp
								const xs = [540, 505, 560, 515, 545];
								const segsY = [470, 700, 900, 1140, 1440];
								let xi = xs[0];
								for (let i = 0; i < segsY.length - 1; i++) {
									if (y >= segsY[i] && y <= segsY[i + 1]) {
										const fr = (y - segsY[i]) / (segsY[i + 1] - segsY[i]);
										xi = xs[i] + (xs[i + 1] - xs[i]) * fr;
										break;
									}
								}
								return (
									<g key={d.id} opacity={stages.water * (1 - stages.dissolve * 0.7)}>
										<ellipse cx={xi} cy={y} rx={16} ry={24} fill="url(#waterGrad)" opacity={0.9} />
										<ellipse cx={xi - 5} cy={y - 7} rx={5} ry={7} fill="#EAF8FD" opacity={0.9} />
									</g>
								);
						  })
						: null}

					{/* dissolving white fragments */}
					{stages.dissolve > 0.02
						? wisps.map((w) => {
								const f = (t * 0.4 + w.ph) % 1;
								const fade = clamp(stages.dissolve - w.ph * 0.4, 0, 1) * (1 - stages.calcium * 0.6);
								return (
									<g key={w.id} opacity={fade * (1 - f) * 0.95}>
										<rect
											x={w.x - 14}
											y={560 + f * 760}
											width={28}
											height={28}
											rx={4}
											fill="#F4F0E2"
											transform={`rotate(${f * 220} ${w.x} ${560 + f * 760})`}
											opacity={1 - f * 0.7}
										/>
									</g>
								);
						  })
						: null}

					{/* calcium wisps moving through the opening */}
					{stages.calcium > 0.02
						? wisps.map((w) => {
								const f = (t * 0.3 + w.ph) % 1;
								return (
									<ellipse
										key={`c${w.id}`}
										cx={w.x + Math.sin(t + w.ph * 6) * 30}
										cy={600 + f * 800}
										rx={34}
										ry={22}
										fill="#E8F2F6"
										opacity={stages.calcium * (1 - Math.abs(f - 0.5) * 1.5) * 0.8}
									/>
								);
						  })
						: null}

					{/* mineral crystals filling the crack */}
					{stages.fill > 0.02
						? fillCrystals.map((c) => {
								const g = smoothstep(c.delay, c.delay + 0.3, stages.fill);
								return (
									<g key={c.id} opacity={g}>
										<ellipse
											cx={c.cx}
											cy={c.cy}
											rx={c.s * g}
											ry={c.s * 0.7 * g}
											fill="#F2F6EC"
											stroke="#CBD8C2"
											strokeWidth={3}
											transform={`rotate(${(c.a * 180) / Math.PI} ${c.cx} ${c.cy})`}
										/>
									</g>
								);
						  })
						: null}

					{/* healed line */}
					{stages.fill > 0.6 ? (
						<path
							d={crackPath}
							stroke="#EDE8D8"
							strokeWidth={10}
							strokeLinejoin="round"
							fill="none"
							opacity={(stages.fill - 0.6) / 0.4 * 0.9}
						/>
					) : null}
					{/* heal flash */}
					<rect x={0} y={340} width={1080} height={1400} fill="#FFF8E0" opacity={0.22 * healedFlash} />

					{/* one label at a time */}
					{labelStage === 'H₂O' ? (
						<g opacity={smoothstep(0.2, 0.3, p) * (1 - smoothstep(0.42, 0.5, p))}>
							<rect x={700} y={520} width={230} height={92} rx={12} fill="#141A1E" opacity={0.82} />
							<text x={730} y={585} fill="#BFE8F8" fontFamily="Georgia, serif" fontSize={58}>
								H₂O
							</text>
						</g>
					) : null}
					{labelStage === 'Ca²⁺' ? (
						<g opacity={smoothstep(0.52, 0.6, p) * (1 - smoothstep(0.68, 0.74, p))}>
							<rect x={140} y={1150} width={280} height={92} rx={12} fill="#141A1E" opacity={0.82} />
							<text x={170} y={1215} fill="#E8F2F6" fontFamily="Georgia, serif" fontSize={56}>
								Ca²⁺
							</text>
						</g>
					) : null}
					{labelStage === 'HEALED' ? (
						<g opacity={smoothstep(0.86, 0.94, p)}>
							<rect x={368} y={1560} width={344} height={96} rx={12} fill="#141A1E" opacity={0.82} />
							<text x={400} y={1630} fill="#F2F6E6" fontFamily="Georgia, serif" fontSize={56} letterSpacing={5}>
								HEALED
							</text>
						</g>
					) : null}
				</svg>
			)}

			<AbsoluteFill
				style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.44) 100%)', pointerEvents: 'none'}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#C99A5B" />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};

const TWO_PI_LOCAL = Math.PI * 2;
