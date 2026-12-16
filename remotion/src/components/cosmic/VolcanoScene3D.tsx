import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {DetailedEarth, SpaceBackdrop} from './CosmicScene3D';
import {
	BokehField,
	DustMotes,
	PulseRing,
	SkyDome,
	SoftSprite,
	StreetLamp,
	WaterSheet,
	easeInOut,
	TWO_PI,
} from './AtmosphereShared';
import {clamp, getGlowSpriteTexture, getIceTexture, getRockTexture, mulberry32, smoothstep} from './textures';

export type VolcanoSceneMode =
	| 'snow_village'
	| 'frozen_fields'
	| 'tambora_eruption'
	| 'failed_harvest'
	| 'empty_market'
	| 'globe_aerosol'
	| 'ash_to_river'
	| 'victorian_london';

export interface VolcanoScene3DProps {
	sceneMode?: VolcanoSceneMode;
	progressStart?: number;
	progressTotal?: number;
	description?: string;
	narration?: string;
}

const useShotTiming = () => {
	const frame = useCurrentFrame();
	const {durationInFrames, fps} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const t = frame / Math.max(fps, 1);
	return {frame, p, t, durationInFrames};
};

const ease = (v: number) => easeInOut(clamp(v, 0, 1));

/** Flat radial light pool — a glow sprite on the ground, never a hard additive quad. */
const GroundGlow: React.FC<{position: [number, number, number]; scale: number; color: string; opacity: number}> = ({
	position,
	scale,
	color,
	opacity,
}) => {
	const tex = useMemo(() => getGlowSpriteTexture(), []);
	return (
		<mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[scale, scale]} />
			<meshBasicMaterial
				map={tex}
				color={color}
				transparent
				opacity={opacity}
				blending={THREE.AdditiveBlending}
				depthWrite={false}
			/>
		</mesh>
	);
};

/** Wind-driven snowfall — deterministic, continuous secondary motion. */
const SnowFall: React.FC<{t: number; count?: number; span?: [number, number, number]; centre?: [number, number, number]; size?: number; wind?: number; color?: string; opacity?: number}> = ({
	t,
	count = 130,
	span = [26, 16, 24],
	centre = [0, 7, 4],
	size = 0.075,
	wind = 1,
	color = '#EAF4FF',
	opacity = 0.85,
}) => {
	const flakes = useMemo(() => {
		const rand = mulberry32(4211);
		return Array.from({length: count}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * span[0],
			y: rand() * span[1],
			z: (rand() - 0.5) * span[2],
			s: 0.45 + rand() * 1.0,
			sp: 0.55 + rand() * 0.8,
			ph: rand() * TWO_PI,
		}));
	}, [count, span[0], span[1], span[2]]);
	return (
		<>
			{flakes.map((f) => {
				const y = ((f.y - t * f.sp * 1.7) % span[1] + span[1]) % span[1];
				const x = ((f.x + t * wind * (1.4 + f.s) + Math.sin(t * 1.4 + f.ph) * 0.5 + span[0] / 2) % span[0] + span[0]) % span[0] - span[0] / 2;
				return (
					<SoftSprite
						key={f.id}
						position={[centre[0] + x, centre[1] - span[1] / 2 + y, centre[2] + f.z]}
						scale={size * f.s}
						color={color}
						opacity={opacity * (0.5 + 0.5 * Math.sin(t * 2 + f.ph))}
					/>
				);
			})}
		</>
	);
};

/** Bare winter conifer — dark trunk, snow-laden tiers, subtle wind sway. */
const SnowConifer: React.FC<{position: [number, number, number]; height?: number; sway?: number; tint?: string}> = ({
	position,
	height = 3,
	sway = 0,
	tint = '#1D2B26',
}) => (
	<group position={position} rotation={[0, 0, sway]}>
		<mesh position={[0, height * 0.16, 0]}>
			<cylinderGeometry args={[0.055, 0.09, height * 0.34, 8]} />
			<meshStandardMaterial color="#241C16" roughness={0.95} />
		</mesh>
		{[
			[0.42, 0.62, 1],
			[0.66, 0.5, 0.82],
			[0.9, 0.38, 0.6],
		].map(([y, r, h], i) => (
			<group key={i} position={[0, height * y, 0]}>
				<mesh>
					<coneGeometry args={[height * r * 0.4, height * h * 0.5, 9]} />
					<meshStandardMaterial color={tint} roughness={0.9} />
				</mesh>
				<mesh position={[0, height * h * 0.16, 0]}>
					<coneGeometry args={[height * r * 0.3, height * h * 0.24, 9]} />
					<meshStandardMaterial color="#E9F2FC" roughness={0.85} />
				</mesh>
			</group>
		))}
	</group>
);

/** Timber cottage with snow roof and warm windows. */
const Cottage: React.FC<{position: [number, number, number]; rotY?: number; scale?: number; lit?: number; t?: number}> = ({
	position,
	rotY = 0,
	scale = 1,
	lit = 1,
	t = 0,
}) => {
	const flicker = 0.82 + 0.18 * Math.sin(t * 3.1 + position[0] * 2.7);
	return (
		<group position={position} rotation={[0, rotY, 0]} scale={scale}>
			<mesh position={[0, 0.62, 0]}>
				<boxGeometry args={[1.7, 1.24, 1.35]} />
				<meshStandardMaterial color="#39404E" roughness={0.92} />
			</mesh>
			<mesh position={[0, 1.5, 0]} rotation={[0, Math.PI / 4, 0]}>
				<coneGeometry args={[1.42, 0.9, 4]} />
				<meshStandardMaterial color="#2C3442" roughness={0.9} />
			</mesh>
			<mesh position={[0, 1.72, 0]} rotation={[0, Math.PI / 4, 0]}>
				<coneGeometry args={[1.2, 0.5, 4]} />
				<meshStandardMaterial color="#E7F0FB" roughness={0.85} />
			</mesh>
			<mesh position={[0.55, 2.0, -0.3]}>
				<boxGeometry args={[0.22, 0.5, 0.22]} />
				<meshStandardMaterial color="#2A303C" roughness={0.95} />
			</mesh>
			{[-0.42, 0.42].map((x) => (
				<mesh key={x} position={[x, 0.72, 0.69]}>
					<planeGeometry args={[0.34, 0.4]} />
					<meshStandardMaterial
						color="#FFD9A0"
						emissive="#FFB85C"
						emissiveIntensity={1.5 * lit * flicker}
						roughness={0.6}
					/>
				</mesh>
			))}
			<SoftSprite position={[0, 0.72, 0.9]} scale={[1.5, 1.2, 1]} color="#FFB85C" opacity={0.22 * lit * flicker} />
		</group>
	);
};

/** Soft wind-packed snow surface — never icy blue, never flat. */
let cachedSnow: THREE.CanvasTexture | null = null;
function getSnowTexture(): THREE.CanvasTexture {
	if (cachedSnow) return cachedSnow;
	const size = 256;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#EAF2FC';
	ctx.fillRect(0, 0, size, size);
	const rand = mulberry32(9091);
	for (let i = 0; i < 1100; i++) {
		const x = rand() * size;
		const y = rand() * size;
		const r = 2 + rand() * 10;
		const bright = rand() > 0.45;
		ctx.fillStyle = bright
			? `rgba(255,255,255,${0.22 + rand() * 0.4})`
			: `rgba(186,205,230,${0.16 + rand() * 0.3})`;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
	}
	cachedSnow = new THREE.CanvasTexture(canvas);
	cachedSnow.wrapS = THREE.RepeatWrapping;
	cachedSnow.wrapT = THREE.RepeatWrapping;
	cachedSnow.repeat.set(12, 12);
	return cachedSnow;
}

/** Snow-covered ground. */
const SnowGround: React.FC<{y?: number; color?: string}> = ({y = 0, color = '#F4F9FF'}) => {
	const tex = useMemo(() => getSnowTexture(), []);
	return (
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
			<planeGeometry args={[140, 140]} />
			<meshStandardMaterial map={tex} color={color} roughness={0.98} metalness={0} />
		</mesh>
	);
};

// ---------------------------------------------------------------------------
// Mode 1 — snow_village: aerial descent into an unexpected European snowfall
// ---------------------------------------------------------------------------

const SnowVillageScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const flash = smoothstep(0.44, 0.5, p) * (1 - smoothstep(0.5, 0.62, p));
	const houses = useMemo(() => {
		const rand = mulberry32(9081);
		return Array.from({length: 11}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 15,
			z: (rand() - 0.5) * 11 - 1,
			rot: (rand() - 0.5) * 0.9,
			s: 0.75 + rand() * 0.65,
			lit: 0.55 + rand() * 0.45,
		}));
	}, []);
	const ridge = useMemo(() => {
		const rand = mulberry32(317);
		return Array.from({length: 7}, (_, i) => ({
			id: i,
			x: -34 + i * 11 + (rand() - 0.5) * 4,
			z: -44 - rand() * 14,
			h: 9 + rand() * 8,
			w: 12 + rand() * 7,
		}));
	}, []);
	return (
		<>
			<color attach="background" args={['#9FB4CC']} />
			<fog attach="fog" args={['#AFC2D6', 24, 78]} />
			<SkyDome t={t} dark={0.24} cloud={1} sunDir={[-0.4, 0.5, -0.7]} sunIntensity={0.35} starOpacity={0} />
			<ambientLight intensity={0.6 + flash * 1.4} color="#C9D9F2" />
			<hemisphereLight args={['#DCE9FF', '#26324A', 1.0]} />
			<directionalLight position={[-6, 12, 6]} intensity={0.75} color="#EAF2FF" />
			<pointLight position={[6, 3, 6]} intensity={10 + flash * 60} color="#DDE9FF" distance={40} />
			{/* distant mountain ridge — background depth layer */}
			{ridge.map((r) => (
				<group key={r.id} position={[r.x, -1.5, r.z]}>
					<mesh position={[0, r.h / 2, 0]}>
						<coneGeometry args={[r.w / 2, r.h, 6]} />
						<meshStandardMaterial color="#54687F" roughness={1} />
					</mesh>
					<mesh position={[0, r.h * 0.86, 0]}>
						<coneGeometry args={[r.w * 0.19, r.h * 0.3, 6]} />
						<meshStandardMaterial color="#E8F0FA" roughness={0.95} />
					</mesh>
				</group>
			))}
			<SnowGround />
			{/* village */}
			{houses.map((h) => (
				<Cottage key={h.id} position={[h.x, 0, h.z]} rotY={h.rot} scale={h.s} lit={h.lit} t={t} />
			))}
			{/* church tower — village focal point */}
			<group position={[-1.2, 0, -2.4]}>
				<mesh position={[0, 1.9, 0]}>
					<boxGeometry args={[1.1, 3.8, 1.1]} />
					<meshStandardMaterial color="#343B49" roughness={0.92} />
				</mesh>
				<mesh position={[0, 4.35, 0]} rotation={[0, Math.PI / 4, 0]}>
					<coneGeometry args={[0.95, 1.4, 4]} />
					<meshStandardMaterial color="#242B38" roughness={0.9} />
				</mesh>
				<mesh position={[0, 3.4, 0.57]}>
					<planeGeometry args={[0.4, 0.52]} />
					<meshStandardMaterial color="#FFD9A0" emissive="#FFB85C" emissiveIntensity={1.4} roughness={0.6} />
				</mesh>
				<SoftSprite position={[0, 3.4, 0.85]} scale={[1.6, 1.6, 1]} color="#FFB85C" opacity={0.3} />
			</group>
			{/* foreground conifers — near depth layer */}
			<SnowConifer position={[-8.5, 0, 9.5]} height={5.4} sway={Math.sin(t * 0.9) * 0.02} />
			<SnowConifer position={[8.8, 0, 10.5]} height={6.2} sway={Math.sin(t * 0.8 + 2) * 0.022} />
			<SnowConifer position={[6.6, 0, 6.5]} height={4.2} sway={Math.sin(t * 1.1 + 1) * 0.026} />
			{/* snow drifts */}
			{[
				[-5, 0.02, 5, 2.2],
				[4.5, 0.03, 3.4, 2.6],
				[0.5, 0.02, 7.5, 1.8],
				[-8.5, 0.02, 1.5, 2.0],
				[8.2, 0.02, 0.5, 2.4],
			].map(([x, y, z, s], i) => (
				<mesh key={i} position={[x, y, z]} scale={[s, 0.16, s * 0.72]}>
					<sphereGeometry args={[1, 22, 12]} />
					<meshStandardMaterial color="#E9F1FB" roughness={0.98} />
				</mesh>
			))}
			{/* distant thunder flash behind the ridge */}
			<SoftSprite position={[-16, 16, -46]} scale={[26, 18, 1]} color="#E7EEFF" opacity={0.75 * flash} />
			<SnowFall t={t} count={150} wind={1.5} />
			<SnowFall t={t * 1.3} count={44} span={[16, 14, 8]} centre={[0, 6, 12]} size={0.16} wind={2.1} opacity={0.7} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode 2 — frozen_fields: farmers face snow-damaged crops
// ---------------------------------------------------------------------------

const Farmer: React.FC<{position: [number, number, number]; rotY?: number; lantern?: boolean; t?: number}> = ({
	position,
	rotY = 0,
	lantern = false,
	t = 0,
}) => {
	const lean = Math.sin(t * 1.1 + position[0]) * 0.03;
	return (
		<group position={position} rotation={[0, rotY, lean]}>
			<mesh position={[0, 0.42, 0]}>
				<capsuleGeometry args={[0.23, 0.6, 6, 12]} />
				<meshStandardMaterial color="#1A2029" roughness={0.95} />
			</mesh>
			<mesh position={[0, 1.06, 0]}>
				<sphereGeometry args={[0.16, 16, 12]} />
				<meshStandardMaterial color="#151A22" roughness={0.95} />
			</mesh>
			<mesh position={[0, 1.2, 0]}>
				<cylinderGeometry args={[0.24, 0.26, 0.09, 14]} />
				<meshStandardMaterial color="#10141B" roughness={0.9} />
			</mesh>
			{lantern ? (
				<group position={[0.36, 0.55, 0.1]}>
					<mesh>
						<boxGeometry args={[0.14, 0.18, 0.14]} />
						<meshStandardMaterial color="#2B2F36" roughness={0.7} metalness={0.5} />
					</mesh>
					<SoftSprite scale={[0.9, 0.9, 1]} color="#FFC46A" opacity={0.9} />
					<pointLight intensity={9} color="#FFB45C" distance={9} decay={1.8} />
					<GroundGlow position={[0, -0.53, 0.1]} scale={3.4} color="#FFB45C" opacity={0.5 + 0.08 * Math.sin(t * 6)} />
				</group>
			) : null}
		</group>
	);
};

const FrozenFieldsScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const stalks = useMemo(() => {
		const rand = mulberry32(5507);
		return Array.from({length: 120}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 22,
			z: (rand() - 0.5) * 15 + 1,
			h: 0.5 + rand() * 0.45,
			bend: (rand() - 0.5) * 0.7,
			ph: rand() * TWO_PI,
			frost: rand() > 0.6,
		}));
	}, []);
	const patches = useMemo(() => {
		const rand = mulberry32(882);
		return Array.from({length: 16}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 24,
			z: (rand() - 0.5) * 16,
			s: 0.8 + rand() * 2.2,
		}));
	}, []);
	return (
		<>
			<color attach="background" args={['#8FA3BD']} />
			<fog attach="fog" args={['#9DB2CB', 18, 62]} />
			<SkyDome t={t} dark={0.3} cloud={1} sunDir={[0.35, 0.4, -0.8]} sunIntensity={0.3} starOpacity={0} />
			<ambientLight intensity={0.62} color="#C6D5EE" />
			<hemisphereLight args={['#D6E4FF', '#231E19', 1.0]} />
			<directionalLight position={[5, 9, 4]} intensity={0.7} color="#E8F0FF" />
			{/* soil field */}
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[90, 70]} />
				<meshStandardMaterial color="#31291F" roughness={1} />
			</mesh>
			{/* furrow rows */}
			{Array.from({length: 12}, (_, i) => (
				<mesh key={i} position={[0, 0.04, -7 + i * 1.35]} rotation={[-Math.PI / 2, 0, 0]}>
					<planeGeometry args={[34, 0.42]} />
					<meshStandardMaterial color={i % 2 ? '#241E17' : '#3A3125'} roughness={1} />
				</mesh>
			))}
			{patches.map((s) => (
				<mesh key={s.id} position={[s.x, 0.06, s.z]} rotation={[-Math.PI / 2, 0, s.id]} scale={[s.s, s.s * 0.7, 1]}>
					<circleGeometry args={[1, 22]} />
					<meshStandardMaterial color="#C7D5E8" roughness={0.97} />
				</mesh>
			))}
			{/* withered, snow-damaged stalks */}
			{stalks.map((s) => (
				<group key={s.id} position={[s.x, 0, s.z]} rotation={[0, 0, s.bend + Math.sin(t * 1.6 + s.ph) * 0.06]}>
					<mesh position={[0, s.h / 2, 0]}>
						<cylinderGeometry args={[0.016, 0.028, s.h, 5]} />
						<meshStandardMaterial color={s.frost ? '#8B8674' : '#6E5F41'} roughness={1} />
					</mesh>
					<mesh position={[0.04, s.h, 0]} rotation={[0, 0, -0.5]}>
						<boxGeometry args={[0.05, 0.16, 0.03]} />
						<meshStandardMaterial color={s.frost ? '#B9BCB2' : '#7A6A48'} roughness={1} />
					</mesh>
				</group>
			))}
			{/* farmers at the field edge — silhouette-first with one warm lantern */}
			<Farmer position={[1.6, 0, 3.2]} rotY={-0.5} lantern t={t} />
			<Farmer position={[3.3, 0, 2.4]} rotY={-0.9} t={t} />
			{/* fence line + background village silhouettes */}
			{Array.from({length: 8}, (_, i) => (
				<group key={i} position={[-9 + i * 2.4, 0, -6.5]}>
					<mesh position={[0, 0.5, 0]}>
						<boxGeometry args={[0.14, 1, 0.14]} />
						<meshStandardMaterial color="#241E18" roughness={1} />
					</mesh>
					{i < 7 ? (
						<mesh position={[1.2, 0.72, 0]}>
							<boxGeometry args={[2.4, 0.1, 0.08]} />
							<meshStandardMaterial color="#241E18" roughness={1} />
						</mesh>
					) : null}
				</group>
			))}
			{[
				[-7, -16, 1.1],
				[-3.4, -17, 0.9],
				[5.5, -16.5, 1.2],
			].map(([x, z, s], i) => (
				<Cottage key={i} position={[x, 0, z]} scale={s} lit={0.5} t={t} />
			))}
			<SnowConifer position={[-11, 0, -13]} height={5} sway={Math.sin(t) * 0.02} />
			<SnowConifer position={[9.5, 0, -14]} height={6} sway={Math.sin(t + 2) * 0.02} />
			{/* wind-blown snow streaks (secondary motion) */}
			{Array.from({length: 14}, (_, i) => {
				const x = ((t * (3.2 + (i % 4)) + i * 4.7) % 30) - 15;
				return (
					<SoftSprite
						key={i}
						position={[x, 0.4 + ((i * 17) % 23) * 0.07, 1 + ((i * 13) % 11) * 0.5]}
						scale={[1.5 + (i % 3) * 0.6, 0.07, 1]}
						color="#DCE9FA"
						opacity={0.2}
						rotation={0.1}
					/>
				);
			})}
			<SnowFall t={t} count={110} span={[30, 12, 20]} centre={[0, 5, 2]} wind={2.4} size={0.07} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode 3 — tambora_eruption: low-angle blast rising into an aerial ascent
// ---------------------------------------------------------------------------

const EruptionPlume: React.FC<{p: number; t: number}> = ({p, t}) => {
	const puffs = useMemo(() => {
		const rand = mulberry32(1815);
		return Array.from({length: 42}, (_, i) => ({
			id: i,
			seed: rand(),
			off: rand(),
			spread: rand() - 0.5,
			spread2: rand() - 0.5,
			rate: 0.16 + rand() * 0.12,
		}));
	}, []);
	const embers = useMemo(() => {
		const rand = mulberry32(415);
		return Array.from({length: 34}, (_, i) => ({
			id: i,
			vx: (rand() - 0.5) * 5.4,
			vz: (rand() - 0.5) * 4,
			vy: 4.5 + rand() * 6.5,
			delay: rand() * 0.5,
			s: 0.05 + rand() * 0.08,
		}));
	}, []);
	const blast = smoothstep(0.0, 0.045, p) * (1 - smoothstep(0.05, 0.4, p));
	return (
		<group position={[0, 8.1, -4]}>
			{/* hot throat glow */}
			<SoftSprite scale={[7, 5.5, 1]} color="#FF7A2E" opacity={0.55 + 0.3 * blast + 0.08 * Math.sin(t * 9)} />
			<pointLight position={[0, 1.4, 1]} intensity={30 + 170 * blast} color="#FF7A33" distance={44} decay={1.7} />
			{/* convecting ash column */}
			{puffs.map((q) => {
				const life = (q.off + p * q.rate * 6.2) % 1;
				const y = life * 17;
				const spread = (0.7 + life * 6.4) * (0.55 + q.seed * 0.7);
				const x = q.spread * spread * 2.1 + Math.sin(t * 0.9 + q.id) * life * 1.4;
				const z = q.spread2 * spread * 1.5;
				const grow = 1.1 + life * 4.6;
				const heat = Math.max(0, 1 - life * 5.2);
				const fade = (1 - smoothstep(0.78, 1, life)) * smoothstep(0.0, 0.05, p + 0.05);
				return (
					<mesh key={q.id} position={[x, y, z]} scale={[grow, grow * 0.86, grow]}>
						<sphereGeometry args={[1, 18, 14]} />
						<meshStandardMaterial
							color={heat > 0.25 ? '#4E443E' : '#3E3C39'}
							emissive={heat > 0.05 ? '#E85A18' : '#1E1D1B'}
							emissiveIntensity={heat * 1.7}
							roughness={1}
							transparent
							opacity={0.8 * fade}
							depthWrite={life < 0.45}
						/>
					</mesh>
				);
			})}
			{/* umbrella spreading at altitude */}
			<mesh position={[0, 15.5 + Math.sin(t * 0.6) * 0.3, 0]} scale={[9.5 + ease(p) * 4.5, 2.6, 7.5 + ease(p) * 3]}>
				<sphereGeometry args={[1, 26, 18]} />
				<meshStandardMaterial color="#3E3C39" roughness={1} transparent opacity={0.55} depthWrite={false} />
			</mesh>
			{/* ballistic embers */}
			{embers.map((q) => {
				const life = clamp((p - q.delay * 0.14) * 1.7, 0, 1.4);
				const x = q.vx * life * 3.2;
				const z = q.vz * life * 3.2;
				const y = q.vy * life * 3.4 - 9.5 * life * life * 3.2;
				if (y < 0 || life <= 0) return null;
				return (
					<mesh key={q.id} position={[x, y, z]} scale={q.s}>
						<sphereGeometry args={[1, 8, 6]} />
						<meshBasicMaterial color={life < 0.4 ? '#FFD08A' : '#FF8A3C'} transparent opacity={0.95} />
					</mesh>
				);
			})}
		</group>
	);
};

const TamboraScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const rock = useMemo(() => getRockTexture(), []);
	const blast = smoothstep(0.0, 0.05, p) * (1 - smoothstep(0.06, 0.5, p));
	const shock = clamp((p - 0.035) * 9, 0, 1);
	const skyDark = 0.3 + smoothstep(0.1, 0.9, p) * 0.42;
	const ascent = ease(clamp((p - 0.18) / 0.82, 0, 1));
	const cracks = useMemo(
		() =>
			Array.from({length: 6}, (_, i) => ({
				id: i,
				angle: (i / 6) * TWO_PI + 0.4,
				len: 3.4 + (i % 3) * 1.5,
			})),
		[]
	);
	return (
		<>
			<color attach="background" args={['#221A20']} />
			<fog attach="fog" args={['#2C2328', 34, 110]} />
			<SkyDome t={t} dark={skyDark} cloud={1} sunDir={[0.5, 0.18, -0.8]} sunIntensity={0.4} starOpacity={0.4} />
			{/* horizon furnace glow */}
			<SoftSprite position={[0, 5, -46]} scale={[70, 30, 1]} color="#FF6A28" opacity={0.3 + 0.22 * blast} />
			<ambientLight intensity={0.5 + blast * 0.7} color="#D9C4B6" />
			<hemisphereLight args={['#C9A99A', '#171316', 0.85]} />
			<directionalLight position={[7, 10, 5]} intensity={0.55} color="#FFE0C4" />
			<pointLight position={[0, 9, -4]} intensity={16 + 130 * blast} color="#FF7A33" distance={52} decay={1.8} />
			{/* ground plain */}
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[220, 220]} />
				<meshStandardMaterial color="#191513" roughness={1} />
			</mesh>
			{/* flank ridges for depth */}
			{[
				[-26, -26, 12],
				[24, -30, 14],
				[-38, -44, 17],
			].map(([x, z, h], i) => (
				<mesh key={i} position={[x, h / 2 - 1, z]}>
					<coneGeometry args={[h * 0.8, h, 6]} />
					<meshStandardMaterial color="#2E2724" roughness={1} />
				</mesh>
			))}
			{/* the volcano */}
			<group position={[0, 0, -4]}>
				<mesh position={[0, 4, 0]}>
					<coneGeometry args={[7.4, 8.4, 48, 6]} />
					<meshStandardMaterial map={rock} color="#5A5049" roughness={1} metalness={0.04} />
				</mesh>
				{/* snow line remnants hugging the upper flank */}
				<mesh position={[0, 6.55, 0]}>
					<coneGeometry args={[3.0, 3.4, 48, 1]} />
					<meshStandardMaterial color="#B9BEBE" roughness={0.97} transparent opacity={0.7} />
				</mesh>
				{/* crater throat */}
				<mesh position={[0, 8.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
					<circleGeometry args={[1.25, 40]} />
					<meshStandardMaterial
						color="#FF7A2E"
						emissive="#FF5A14"
						emissiveIntensity={1.1 + 0.9 * blast + 0.25 * Math.sin(t * 11)}
						roughness={0.5}
					/>
				</mesh>
				<SoftSprite position={[0, 8.5, 0]} scale={[4.6, 3.4, 1]} color="#FF7A2E" opacity={0.34 + 0.3 * blast} />
				{/* glowing vent dots embedded along the flank (never floating sticks) */}
				{cracks.map((c) =>
					[0, 1, 2].map((k) => {
						const localY = 5.0 + k * 1.05;
						const radiusAt = (7.4 * (8.2 - localY)) / 8.4 + 0.04;
						return (
							<mesh
								key={`${c.id}-${k}`}
								position={[Math.cos(c.angle) * radiusAt, localY, Math.sin(c.angle) * radiusAt]}
							>
								<sphereGeometry args={[0.16 - k * 0.03, 10, 8]} />
								<meshStandardMaterial
									color="#FF7A33"
									emissive="#FF5A14"
									emissiveIntensity={1.4 + 0.7 * Math.sin(t * 7 + c.id + k)}
									roughness={0.6}
								/>
							</mesh>
						);
					})
				)}
				<EruptionPlume p={p} t={t} />
				{/* shockwave ring racing across the plain */}
				{shock < 1 ? (
					<PulseRing
						position={[0, 0.25, 0]}
						radius={2 + shock * 30}
						thickness={0.8 + shock * 2.2}
						color="#FFC98A"
						opacity={(1 - shock) * 0.55}
					/>
				) : null}
			</group>
			{/* falling ash (secondary motion) */}
			{Array.from({length: 40}, (_, i) => {
				const x = ((i * 13.7) % 40) - 20;
				const y = 16 - (((t * (1.4 + (i % 5) * 0.35) + i * 3.1) % 16));
				return (
					<SoftSprite
						key={i}
						position={[x, y, -2 + ((i * 7) % 14)]}
						scale={0.1 + (i % 3) * 0.05}
						color="#8C8378"
						opacity={0.55}
					/>
				);
			})}
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode 4 — failed_harvest: fast push through a frost-bitten field
// ---------------------------------------------------------------------------

const FailedHarvestScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const stalks = useMemo(() => {
		const rand = mulberry32(7742);
		return Array.from({length: 300}, (_, i) => {
			const row = i % 15;
			const col = Math.floor(i / 15);
			return {
				id: i,
				x: -13 + row * 1.85 + (rand() - 0.5) * 0.7,
				z: -8.5 + col * 1.05 + (rand() - 0.5) * 0.5,
				h: 0.6 + rand() * 0.65,
				bend: (rand() - 0.5) * 0.9,
				ph: rand() * TWO_PI,
				dead: rand(),
			};
		});
	}, []);
	const birdP = clamp((p - 0.2) * 1.7, 0, 1.3);
	return (
		<>
			<color attach="background" args={['#8794A6']} />
			<fog attach="fog" args={['#93A0B2', 16, 58]} />
			<SkyDome t={t} dark={0.4} cloud={1} sunDir={[-0.3, 0.35, -0.85]} sunIntensity={0.25} starOpacity={0} />
			<ambientLight intensity={0.6} color="#BFCDE4" />
			<hemisphereLight args={['#CFDCF2', '#221D17', 0.95]} />
			<directionalLight position={[-5, 8, 5]} intensity={0.6} color="#E4ECFA" />
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[90, 70]} />
				<meshStandardMaterial color="#35301F" roughness={1} />
			</mesh>
			{/* frost patches */}
			{Array.from({length: 12}, (_, i) => (
				<mesh
					key={i}
					position={[((i * 29) % 40) - 20, 0.05, ((i * 17) % 26) - 13]}
					rotation={[-Math.PI / 2, 0, i]}
					scale={[1.2 + (i % 3) * 0.8, 0.9 + (i % 2) * 0.6, 1]}
				>
					<circleGeometry args={[1, 20]} />
					<meshStandardMaterial color="#BCCBDE" roughness={0.97} />
				</mesh>
			))}
			{stalks.map((s) => (
				<group key={s.id} position={[s.x, 0, s.z]} rotation={[0, 0, s.bend + Math.sin(t * 1.9 + s.ph) * 0.07]}>
					<mesh position={[0, s.h / 2, 0]}>
						<cylinderGeometry args={[0.015, 0.026, s.h, 5]} />
						<meshStandardMaterial color={s.dead > 0.5 ? '#77663F' : '#5E5433'} roughness={1} />
					</mesh>
					<mesh position={[0.05, s.h, 0]} rotation={[0, 0, -0.62]}>
						<boxGeometry args={[0.055, 0.2, 0.03]} />
						<meshStandardMaterial color="#8B7C4E" roughness={1} />
					</mesh>
				</group>
			))}
			{/* distant treeline for horizon depth */}
			{Array.from({length: 9}, (_, i) => (
				<mesh key={i} position={[-24 + i * 6.2, 1.4, -24 - (i % 3) * 3]}>
					<coneGeometry args={[2.4, 4.4 + (i % 4), 7]} />
					<meshStandardMaterial color="#2B3138" roughness={1} />
				</mesh>
			))}
			{/* low winter sun glow behind the clouds — motivated horizon light */}
			<SoftSprite position={[16, 7, -40]} scale={[38, 20, 1]} color="#D8C6A8" opacity={0.3} />
			{/* distant barn with one warm window — the single motivated accent */}
			<group position={[-6.2, 0, -11.5]}>
				<mesh position={[0, 1.5, 0]}>
					<boxGeometry args={[5.4, 3, 4]} />
					<meshStandardMaterial color="#3A3129" roughness={1} />
				</mesh>
				<mesh position={[0, 3.5, 0]} rotation={[0, Math.PI / 4, 0]}>
					<coneGeometry args={[3.6, 1.7, 4]} />
					<meshStandardMaterial color="#2C2620" roughness={1} />
				</mesh>
				<mesh position={[1.2, 1.5, 2.02]}>
					<planeGeometry args={[0.7, 0.9]} />
					<meshStandardMaterial color="#FFD9A0" emissive="#FFB85C" emissiveIntensity={1.2} roughness={0.7} />
				</mesh>
				<SoftSprite position={[1.2, 1.5, 2.4]} scale={[2.4, 2, 1]} color="#FFB85C" opacity={0.3} />
			</group>
			{/* fence posts whipping past in the foreground */}
			{Array.from({length: 6}, (_, i) => (
				<mesh key={i} position={[-10 + i * 4.4 + p * 2, 0.55, 5.5]}>
					<boxGeometry args={[0.16, 1.1, 0.16]} />
					<meshStandardMaterial color="#221C16" roughness={1} />
				</mesh>
			))}
			{/* crow crossing the frame — cut-on-motion beat */}
			{birdP > 0 && birdP < 1.3 ? (
				<group position={[-9 + birdP * 17, 4.6 - birdP * 1.2, -3]} rotation={[0, 0, Math.sin(t * 14) * 0.3]}>
					<mesh scale={[0.5, 0.06, 0.12]}>
						<sphereGeometry args={[1, 10, 6]} />
						<meshStandardMaterial color="#0E1116" roughness={1} />
					</mesh>
					{[-1, 1].map((k) => (
						<mesh key={k} position={[k * 0.3, 0.06, 0]} rotation={[0, 0, k * (0.5 + Math.sin(t * 16) * 0.5)]}>
							<boxGeometry args={[0.5, 0.04, 0.16]} />
							<meshStandardMaterial color="#0E1116" roughness={1} />
						</mesh>
					))}
				</group>
			) : null}
			{/* tumbling dead leaves */}
			{Array.from({length: 12}, (_, i) => {
				const x = ((t * (2.6 + (i % 3)) + i * 5.3) % 26) - 13;
				return (
					<mesh
						key={i}
						position={[x, 0.5 + ((i * 11) % 19) * 0.14 + Math.sin(t * 3 + i) * 0.3, -1 + ((i * 7) % 9)]}
						rotation={[t * 4 + i, t * 3, i]}
						scale={[0.14, 0.03, 0.1]}
					>
						<boxGeometry args={[1, 1, 1]} />
						<meshStandardMaterial color={i % 2 ? '#6E5F41' : '#4E452E'} roughness={1} />
					</mesh>
				);
			})}
			<SnowFall t={t} count={70} span={[30, 10, 18]} centre={[0, 4, 0]} wind={2.8} size={0.06} opacity={0.7} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode 5 — empty_market: stalls stripped bare, one vendor waiting
// ---------------------------------------------------------------------------

const Stall: React.FC<{x: number; z: number; t: number; seed: number; vendor?: boolean}> = ({x, z, t, seed, vendor = false}) => {
	const sway = Math.sin(t * 1.7 + seed) * 0.05;
	return (
		<group position={[x, 0, z]}>
			{/* frame posts */}
			{[
				[-1.5, -1],
				[1.5, -1],
				[-1.5, 1],
				[1.5, 1],
			].map(([px, pz], i) => (
				<mesh key={i} position={[px, 1.15, pz]}>
					<boxGeometry args={[0.14, 2.3, 0.14]} />
					<meshStandardMaterial color="#2E2620" roughness={1} />
				</mesh>
			))}
			{/* awning */}
			<mesh position={[0, 2.4, 0]} rotation={[0.1, 0, sway * 0.6]}>
				<boxGeometry args={[3.4, 0.1, 2.5]} />
				<meshStandardMaterial color={seed % 2 ? '#5A4A3E' : '#4C5060'} roughness={1} />
			</mesh>
			<mesh position={[0, 2.47, -0.1]} rotation={[0.1, 0, sway * 0.6]}>
				<boxGeometry args={[3.3, 0.06, 2.2]} />
				<meshStandardMaterial color="#DCE7F5" roughness={0.97} />
			</mesh>
			<mesh position={[0, 2.5, 1.15]} rotation={[0.6 + sway, 0, 0]}>
				<boxGeometry args={[3.4, 0.5, 0.06]} />
				<meshStandardMaterial color={seed % 2 ? '#6A584A' : '#5A5F72'} roughness={1} />
			</mesh>
			{/* counter with empty baskets */}
			<mesh position={[0, 0.92, 0.3]}>
				<boxGeometry args={[3.1, 0.14, 1.7]} />
				<meshStandardMaterial color="#3C322A" roughness={1} />
			</mesh>
			{[-1, -0.1, 0.8].map((bx, i) => (
				<group key={i} position={[bx, 1.06, 0.3]}>
					<mesh>
						<cylinderGeometry args={[0.3, 0.24, 0.2, 12]} />
						<meshStandardMaterial color="#4A3B2C" roughness={1} />
					</mesh>
					<mesh position={[0, 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
						<circleGeometry args={[0.27, 14]} />
						<meshStandardMaterial color="#241C14" roughness={1} />
					</mesh>
				</group>
			))}
			{/* one leftover turnover — scarcity */}
			<mesh position={[1.24, 1.14, 0.36]}>
				<sphereGeometry args={[0.1, 12, 10]} />
				<meshStandardMaterial color="#6B4A38" roughness={0.9} />
			</mesh>
			{vendor ? (
				<group position={[0.4, 0, -0.7]} rotation={[0, 0.3, 0]}>
					<mesh position={[0, 0.5, 0]}>
						<capsuleGeometry args={[0.24, 0.66, 6, 12]} />
						<meshStandardMaterial color="#161B23" roughness={0.95} />
					</mesh>
					<mesh position={[0, 1.18, 0]}>
						<sphereGeometry args={[0.16, 14, 10]} />
						<meshStandardMaterial color="#12161D" roughness={0.95} />
					</mesh>
					<mesh position={[0, 1.32, 0]}>
						<cylinderGeometry args={[0.25, 0.27, 0.1, 14]} />
						<meshStandardMaterial color="#0E1218" roughness={0.9} />
					</mesh>
					<group position={[-0.36, 0.5, 0.14]}>
						<SoftSprite scale={[1.1, 1.1, 1]} color="#FFC46A" opacity={0.95} />
						<pointLight intensity={8} color="#FFB45C" distance={8} decay={1.8} />
						<GroundGlow position={[0, -0.48, 0.15]} scale={3.6} color="#FFB45C" opacity={0.5} />
					</group>
				</group>
			) : null}
			{/* hanging sign swinging */}
			<group position={[-1.3, 2.0, 1.3]} rotation={[0, 0, sway * 2.4]}>
				<mesh position={[0, -0.3, 0]}>
					<boxGeometry args={[0.7, 0.5, 0.05]} />
					<meshStandardMaterial color="#26201A" roughness={1} />
				</mesh>
			</group>
		</group>
	);
};

const EmptyMarketScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const facades = useMemo(() => {
		const rand = mulberry32(6621);
		return Array.from({length: 7}, (_, i) => ({
			id: i,
			x: -16 + i * 5.4,
			z: -11 - rand() * 3,
			w: 4.4 + rand() * 2,
			h: 5.5 + rand() * 4,
			lit: rand() > 0.55,
		}));
	}, []);
	return (
		<>
			<color attach="background" args={['#5A6478']} />
			<fog attach="fog" args={['#68738A', 17, 58]} />
			<SkyDome t={t} dark={0.32} cloud={1} sunDir={[0.3, 0.3, -0.85]} sunIntensity={0.4} starOpacity={0} />
			<ambientLight intensity={0.8} color="#C9D6EC" />
			<hemisphereLight args={['#D6E2F4', '#2A2620', 1.15]} />
			<directionalLight position={[6, 9, 4]} intensity={0.8} color="#E8F0FB" />
			{/* snow-dusted cobbets */}
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[90, 70]} />
				<meshStandardMaterial color="#3A3F4A" roughness={1} />
			</mesh>
			{Array.from({length: 10}, (_, i) => (
				<mesh key={i} position={[0, 0.03, -8 + i * 1.7]} rotation={[-Math.PI / 2, 0, 0]}>
					<planeGeometry args={[46, 0.5]} />
					<meshStandardMaterial color={i % 2 ? '#31353F' : '#434853'} roughness={1} />
				</mesh>
			))}
			{Array.from({length: 9}, (_, i) => (
				<mesh
					key={`snow-${i}`}
					position={[((i * 31) % 36) - 18, 0.045, ((i * 19) % 24) - 12]}
					rotation={[-Math.PI / 2, 0, i]}
					scale={[1.7 + (i % 3), 1.2 + (i % 2), 1]}
				>
					<circleGeometry args={[1, 22]} />
					<meshStandardMaterial color="#D8E3F2" roughness={0.97} />
				</mesh>
			))}
			{/* background facades — sparse readable windows, no grille moire */}
			{facades.map((f) => (
				<group key={f.id} position={[f.x, 0, f.z]}>
					<mesh position={[0, f.h / 2, 0]}>
						<boxGeometry args={[f.w, f.h, 3]} />
						<meshStandardMaterial color="#262B36" roughness={1} />
					</mesh>
					{f.lit
						? [-1, 1].map((k) => (
								<mesh key={k} position={[k * f.w * 0.22, f.h * 0.6, 1.52]}>
									<planeGeometry args={[0.66, 0.9]} />
									<meshStandardMaterial color="#FFD9A0" emissive="#FFB85C" emissiveIntensity={1.1} roughness={0.7} />
								</mesh>
						  ))
						: null}
					{f.lit ? <SoftSprite position={[0, f.h * 0.6, 1.9]} scale={[3, 3, 1]} color="#FFB85C" opacity={0.2} /> : null}
				</group>
			))}
			{/* market stalls */}
			<Stall x={-4.6} z={-2.2} t={t} seed={1} />
			<Stall x={0} z={-1.6} t={t} seed={2} vendor />
			<Stall x={4.6} z={-2.4} t={t} seed={3} />
			{/* empty crates stacked at the edge */}
			{[
				[-7.6, 0.3, 0.6],
				[-7.2, 0.9, 0.4],
				[7.8, 0.3, 0.2],
			].map(([x, y, z], i) => (
				<mesh key={i} position={[x, y, z]} rotation={[0, i * 0.7, 0]}>
					<boxGeometry args={[0.8, 0.6, 0.8]} />
					<meshStandardMaterial color="#3A2F26" roughness={1} />
				</mesh>
			))}
			{/* lone street lamp — motivated warm accent with radial pool */}
			<StreetLamp position={[-8.6, 0, 1.5]} height={4.6} withLight intensity={12} />
			{/* wind-tumbled paper across the cobbles */}
			{Array.from({length: 4}, (_, i) => {
				const x = ((t * (2.2 + i * 0.5) + i * 8) % 24) - 12;
				return (
					<mesh
						key={i}
						position={[x, 0.16 + Math.abs(Math.sin(t * 5 + i)) * 0.35, 1.5 + i * 1.4]}
						rotation={[t * 6 + i, t * 4, i]}
						scale={[0.3, 0.02, 0.22]}
					>
						<boxGeometry args={[1, 1, 1]} />
						<meshStandardMaterial color="#B9B2A4" roughness={1} />
					</mesh>
				);
			})}
			<SnowFall t={t} count={60} span={[34, 12, 18]} centre={[0, 5, 0]} wind={2.2} size={0.06} opacity={0.65} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode 6 — globe_aerosol: the veil spreads, distant regions pulse cold
// ---------------------------------------------------------------------------

const GlobeAerosolScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const patches = useMemo(() => {
		const rand = mulberry32(2718);
		// spread outward from Tambora (-8.2, 118) across the hemisphere band
		return Array.from({length: 22}, (_, i) => ({
			id: i,
			lat: -24 + rand() * 62,
			lon: 60 + rand() * 250,
			s: 0.34 + rand() * 0.5,
			ph: rand(),
			order: rand(),
		}));
	}, []);
	const hotspots = useMemo(() => {
		const rand = mulberry32(31415);
		return Array.from({length: 6}, (_, i) => ({
			id: i,
			lat: 24 + rand() * 34,
			lon: [255, 10, 120, 200, 340, 60][i],
			ph: rand() * TWO_PI,
		}));
	}, []);
	const latLon = (lat: number, lon: number, radius: number): [number, number, number] => {
		const a = (lat * Math.PI) / 180;
		const	b = (lon * Math.PI) / 180;
		return [radius * Math.cos(a) * Math.sin(b), radius * Math.sin(a), radius * Math.cos(a) * Math.cos(b)];
	};
	const veil = 0.15 + smoothstep(0.05, 0.75, p) * 0.5;
	return (
		<>
			<color attach="background" args={['#02040A']} />
			<SpaceBackdrop t={t} nebulaOpacity={0.5} />
			<ambientLight intensity={0.4} color="#9FB6D8" />
			<directionalLight position={[-5, 3, 6]} intensity={2.1} color="#FFF4DF" />
			<pointLight position={[6, -2, -4]} intensity={16} color="#3E6FA8" distance={30} />
			<DetailedEarth radius={1.72} rotY={-0.35 + p * 0.55} sunDir={[-0.45, 0.3, 0.8]} sunStrength={1.05} cityStrength={0.3} atmoColor="#5A9BE0" />
			{/* sulfate aerosol veil growing around the planet */}
			<group rotation={[0, -0.35 + p * 0.55, 0]}>
				{patches.map((q) => {
					const born = 0.06 + q.order * 0.5;
					const appear = smoothstep(born, born + 0.16, p);
					if (appear < 0.02) return null;
					const pos = latLon(q.lat, q.lon, 1.82);
					return (
						<SoftSprite
							key={q.id}
							position={pos}
							scale={q.s * (0.9 + appear * 0.9)}
							color="#D8D1C2"
							opacity={appear * (0.5 + 0.12 * Math.sin(t * 1.6 + q.ph * 6))}
						/>
					);
				})}
				{/* cold-blue affected-region pulses appearing in sequence */}
				{hotspots.map((h) => {
					const born = 0.4 + (h.id % 3) * 0.14;
					const appear = smoothstep(born, born + 0.14, p);
					if (appear < 0.02) return null;
					const pos = latLon(h.lat, h.lon, 1.86);
					const pulse = 0.55 + 0.45 * Math.sin(t * 2.6 + h.ph);
					return (
						<group key={h.id}>
							<SoftSprite position={pos} scale={1.05 * pulse} color="#9FCAFF" opacity={appear * 0.9} />
							<SoftSprite position={pos} scale={2.6 * pulse} color="#3E7BD8" opacity={appear * 0.42} />
						</group>
					);
				})}
			</group>
			{/* sun behind the planet — rim light, never a blob on the surface */}
			<SoftSprite position={[-4.6, 2.4, -3.2]} scale={[8, 8, 1]} color="#FFE9C0" opacity={0.4} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode 7 — ash_to_river: the match cut from falling ash to dark water
// ---------------------------------------------------------------------------

const AshToRiverScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const tilt = ease(p);
	const cityLights = useMemo(() => {
		const rand = mulberry32(1802);
		return Array.from({length: 26}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 46,
			y: 1.4 + rand() * 4.4,
			s: 0.24 + rand() * 0.4,
			ph: rand() * TWO_PI,
		}));
	}, []);
	const ripples = useMemo(() => {
		const rand = mulberry32(99);
		return Array.from({length: 7}, (_, i) => ({id: i, x: (rand() - 0.5) * 16, z: -2 - rand() * 9, ph: rand()}));
	}, []);
	return (
		<>
			<color attach="background" args={['#171417']} />
			<fog attach="fog" args={['#241E22', 30, 105]} />
			<SkyDome t={t} dark={0.62} cloud={1} sunDir={[0.2, 0.1, -0.95]} sunIntensity={0.25} starOpacity={0.35} />
			{/* dying volcanic glow on the horizon — continuity from Tambora */}
			<SoftSprite position={[16, 5, -70]} scale={[74, 30, 1]} color="#C2521F" opacity={0.46 * (1 - tilt * 0.7)} />
			<SoftSprite position={[-24, 4, -72]} scale={[44, 18, 1]} color="#8A4A28" opacity={0.3 * (1 - tilt * 0.6)} />
			<ambientLight intensity={0.5} color="#B8AEB6" />
			<hemisphereLight args={['#9EA4B8', '#0A0F16', 0.9]} />
			<directionalLight position={[-4, 8, 6]} intensity={0.5} color="#D8DEEC" />
			{/* the dark river */}
			<WaterSheet
				t={t}
				size={260}
				segments={120}
				amplitude={0.5}
				frequency={0.5}
				y={-1.4}
				deep="#050B14"
				shallow="#123044"
				sunDir={[-0.2, 0.6, -0.7]}
				sunColor="#FFC08A"
				boil={0.35}
			/>
			{/* distant London lights at the horizon */}
			<group position={[0, 0, -78]}>
				{cityLights.map((l) => (
					<SoftSprite
						key={l.id}
						position={[l.x, l.y, 0]}
						scale={l.s * 2.1}
						color="#FFC98A"
						opacity={(0.55 + 0.3 * Math.sin(t * 1.4 + l.ph)) * (0.45 + tilt * 0.55)}
					/>
				))}
				{/* skyline massing so the city reads at the horizon */}
				{[
					[-22, 3.2, 7],
					[-13, 4.6, 6],
					[2, 3.4, 9],
					[11, 5.2, 7],
					[20, 3.6, 6],
				].map(([x, h, w], i) => (
					<mesh key={i} position={[x, h / 2, -3]}>
						<boxGeometry args={[w, h, 5]} />
						<meshStandardMaterial color="#0C0F15" roughness={1} />
					</mesh>
				))}
				{/* clock tower silhouette */}
				<mesh position={[-6, 4.4, -2]}>
					<boxGeometry args={[2.6, 11, 2.6]} />
					<meshStandardMaterial color="#0C0F15" roughness={1} />
				</mesh>
				<mesh position={[-6, 10.6, -2]} rotation={[0, Math.PI / 4, 0]}>
					<coneGeometry args={[2.2, 2.6, 4]} />
					<meshStandardMaterial color="#0C0F15" roughness={1} />
				</mesh>
				<mesh position={[-6, 8.4, -0.66]}>
					<circleGeometry args={[0.7, 24]} />
					<meshStandardMaterial color="#FFD9A0" emissive="#FFB85C" emissiveIntensity={1.3} roughness={0.6} />
				</mesh>
				<SoftSprite position={[-6, 8.4, 0]} scale={[3.4, 3.4, 1]} color="#FFB85C" opacity={0.4} />
			</group>
			{/* falling ash turning into drifting flakes over water */}
			{Array.from({length: 70}, (_, i) => {
				const x = ((i * 11.3) % 44) - 22;
				const fall = (t * (1.8 + (i % 5) * 0.4) + i * 2.7) % 18;
				const y = 15 - fall;
				const density = 1 - smoothstep(0.35, 0.9, p) * 0.75;
				if (y < -1.2) return null;
				return (
					<SoftSprite
						key={i}
						position={[x + Math.sin(t + i) * 0.6, y, -6 + ((i * 13) % 18)]}
						scale={0.1 + (i % 4) * 0.05}
						color={i % 5 === 0 ? '#8E8478' : '#57514C'}
						opacity={0.7 * density}
					/>
				);
			})}
			{/* ash hitting water — soft ripples */}
			{ripples.map((r) => {
				const cyc = (t * 0.55 + r.ph) % 1;
				return (
					<PulseRing
						key={r.id}
						position={[r.x, -1.32, r.z]}
						radius={0.2 + cyc * 1.6}
						thickness={0.07}
						color="#9FC4DE"
						opacity={(1 - cyc) * 0.4 * (1 - tilt * 0.5)}
						rotation={[-Math.PI / 2, 0, 0]}
					/>
				);
			})}
			{/* foreground mooring post for near depth */}
			<mesh position={[1.7, -0.7, 5.4]} rotation={[0, 0, 0.08]}>
				<cylinderGeometry args={[0.2, 0.26, 2.6, 12]} />
				<meshStandardMaterial color="#171A21" roughness={1} />
			</mesh>
			<mesh position={[1.7, 0.62, 5.4]}>
				<sphereGeometry args={[0.26, 14, 10]} />
				<meshStandardMaterial color="#DCE6F2" roughness={0.95} />
			</mesh>
			<DustMotes t={t} count={30} span={[20, 8, 14]} centre={[0, 3, 0]} size={0.05} color="#B9AF9F" opacity={0.35} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode 8 — victorian_london: flight down the foggy river toward the city
// ---------------------------------------------------------------------------

const VictorianLondonScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const skyline = useMemo(() => {
		const rand = mulberry32(1888);
		return Array.from({length: 14}, (_, i) => ({
			id: i,
			x: -26 + i * 4.2 + (rand() - 0.5) * 2,
			z: -46 - rand() * 14,
			w: 3.4 + rand() * 3,
			h: 5 + rand() * 7,
			lit: rand() > 0.5,
		}));
	}, []);
	const lamps = useMemo(
		() =>
			Array.from({length: 6}, (_, i) => ({
				id: i,
				x: i % 2 ? 7.4 : -7.4,
				z: 12 - i * 7,
			})),
		[]
	);
	return (
		<>
			<color attach="background" args={['#141A28']} />
			<fog attach="fog" args={['#232B3E', 26, 95]} />
			<SkyDome t={t} dark={0.72} cloud={1} sunDir={[0.1, 0.16, -0.96]} sunIntensity={0.3} starOpacity={0.3} />
			{/* smog glow over the city */}
			<SoftSprite position={[0, 7, -70]} scale={[90, 34, 1]} color="#6B5A48" opacity={0.42} />
			<ambientLight intensity={0.5} color="#9FAFD0" />
			<hemisphereLight args={['#8CA0C4', '#0A0E16', 0.85]} />
			<directionalLight position={[-5, 9, 7]} intensity={0.45} color="#C6D2E8" />
			{/* river */}
			<WaterSheet
				t={t}
				size={300}
				segments={130}
				amplitude={0.42}
				frequency={0.42}
				y={-1.6}
				deep="#040910"
				shallow="#0F2A3C"
				sunDir={[-0.15, 0.5, -0.8]}
				sunColor="#FFCE96"
				boil={0.3}
			/>
			{/* embankment walls */}
			{[-1, 1].map((k) => (
				<mesh key={k} position={[k * 11.5, -0.7, -18]}>
					<boxGeometry args={[7, 2.2, 130]} />
					<meshStandardMaterial color="#171B24" roughness={1} />
				</mesh>
			))}
			{/* far skyline silhouettes with sparse warm windows */}
			{skyline.map((b) => (
				<group key={b.id} position={[b.x, 0, b.z]}>
					<mesh position={[0, b.h / 2 - 1.6, 0]}>
						<boxGeometry args={[b.w, b.h, 4]} />
						<meshStandardMaterial color="#0E1219" roughness={1} />
					</mesh>
					{b.lit ? (
						<mesh position={[b.w * 0.2, b.h * 0.55, 2.03]}>
							<planeGeometry args={[0.5, 0.7]} />
							<meshStandardMaterial color="#FFD9A0" emissive="#FFB85C" emissiveIntensity={1.15} roughness={0.7} />
						</mesh>
					) : null}
				</group>
			))}
			{/* clock tower anchor */}
			<group position={[-4, 0, -52]}>
				<mesh position={[0, 6, 0]}>
					<boxGeometry args={[3.4, 15, 3.4]} />
					<meshStandardMaterial color="#0C0F16" roughness={1} />
				</mesh>
				<mesh position={[0, 14.4, 0]} rotation={[0, Math.PI / 4, 0]}>
					<coneGeometry args={[2.9, 3.6, 4]} />
					<meshStandardMaterial color="#0C0F16" roughness={1} />
				</mesh>
				<mesh position={[0, 10.6, 1.74]}>
					<circleGeometry args={[1.05, 28]} />
					<meshStandardMaterial color="#FFE6BC" emissive="#FFC470" emissiveIntensity={1.5} roughness={0.5} />
				</mesh>
				<SoftSprite position={[0, 10.6, 2.4]} scale={[5, 5, 1]} color="#FFC470" opacity={0.4} />
			</group>
			{/* arched bridge crossing the river */}
			<group position={[0, 0, -26]}>
				<mesh position={[0, 3.1, 0]}>
					<boxGeometry args={[30, 1.1, 3.4]} />
					<meshStandardMaterial color="#12151C" roughness={1} />
				</mesh>
				{[-8, 0, 8].map((x) => (
					<mesh key={x} position={[x, 0.6, 0]}>
						<boxGeometry args={[1.6, 4, 3]} />
						<meshStandardMaterial color="#12151C" roughness={1} />
					</mesh>
				))}
				{[-4, 4].map((x) => (
					<SoftSprite key={x} position={[x, 2.2, 1.9]} scale={[2.6, 2.2, 1]} color="#FFC98A" opacity={0.34} />
				))}
			</group>
			{/* gas lamps along the embankment — one motivated warm accent family */}
			{lamps.map((l) => (
				<group key={l.id}>
					<StreetLamp position={[l.x, 0.4, l.z]} height={4.4} withLight intensity={11} />
					{/* radial glow pool + water reflection smear */}
					<GroundGlow position={[l.x, 0.48, l.z]} scale={7} color="#FFB45C" opacity={0.5} />
					<SoftSprite
						position={[l.x * 0.55, -1.3, l.z + 1]}
						scale={[1.4, 4.6, 1]}
						color="#FFB45C"
						opacity={0.3 + 0.08 * Math.sin(t * 4 + l.id)}
						rotation={0}
					/>
				</group>
			))}
			{/* a lone boat drifting — secondary motion */}
			<group position={[-3 + Math.sin(t * 0.4) * 1.2, -1.3, -8 - e * 4]} rotation={[0, 0.2, Math.sin(t * 1.4) * 0.03]}>
				<mesh position={[0, 0.1, 0]} scale={[2.3, 0.42, 0.9]}>
					<sphereGeometry args={[1, 18, 12]} />
					<meshStandardMaterial color="#2A2F3A" roughness={0.9} />
				</mesh>
				<mesh position={[-0.4, 0.4, 0]}>
					<boxGeometry args={[1.1, 0.55, 0.8]} />
					<meshStandardMaterial color="#171B23" roughness={1} />
				</mesh>
				<SoftSprite position={[0.7, 0.62, 0]} scale={[0.8, 0.8, 1]} color="#FFC46A" opacity={0.9} />
				<pointLight position={[0.7, 0.7, 0]} intensity={5} color="#FFB45C" distance={8} decay={1.8} />
			</group>
			{/* drifting fog banks */}
			{Array.from({length: 7}, (_, i) => (
				<SoftSprite
					key={i}
					position={[-14 + ((t * (1.1 + i * 0.16) + i * 6) % 32), 1.2 + (i % 3) * 1.5, -14 - i * 6]}
					scale={[13 - i, 4.4, 1]}
					color="#8FA0BE"
					opacity={0.12}
				/>
			))}
			{/* residual ash from the previous shot, fading */}
			{Array.from({length: 26}, (_, i) => {
				const density = 1 - smoothstep(0.0, 0.55, p);
				if (density < 0.04) return null;
				const x = ((i * 13.1) % 40) - 20;
				const y = 13 - ((t * (1.6 + (i % 4) * 0.4) + i * 2.3) % 15);
				return (
					<SoftSprite key={i} position={[x, y, -4 + ((i * 7) % 16)]} scale={0.09 + (i % 3) * 0.04} color="#6A635B" opacity={0.55 * density} />
				);
			})}
			<BokehField t={t} count={16} z={-30} spread={[46, 16]} colors={['#FFC98A', '#8FA0BE', '#5A6E94']} sizeRange={[0.5, 1.6]} opacity={0.14} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: VolcanoSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'snow_village') {
			camera.position.set(0.4 + Math.sin(p * 1.2) * 0.5, 15.5 - e * 8.2, 27 - e * 10.5);
			camera.lookAt(0, 1.4 - e * 0.5, -1.5);
		} else if (mode === 'frozen_fields') {
			camera.position.set(-5.4 + e * 10.4, 2.35 - e * 0.3 + Math.sin(p * Math.PI) * 0.12, 10.2 - e * 1.4);
			camera.lookAt(0.8 + e * 1.6, 1.25, 0.5);
		} else if (mode === 'tambora_eruption') {
			const rise = ease(clamp((p - 0.16) / 0.84, 0, 1));
			camera.position.set(Math.sin(p * 0.9) * 1.2, 2.4 + rise * 13.5, 15.5 + rise * 4.5);
			camera.lookAt(0, 6.6 + rise * 8.4, -4);
		} else if (mode === 'failed_harvest') {
			camera.position.set(-0.4 + e * 1.6, 1.75 - e * 0.3, 10 - e * 6.2);
			camera.lookAt(0.4, 1.05 - e * 0.1, -7);
		} else if (mode === 'empty_market') {
			camera.position.set(-5.2 + e * 10.2, 2.5 - e * 0.35, 8.4 - e * 1.2);
			camera.lookAt(-0.6 + e * 1.4, 1.5, -1.8);
		} else if (mode === 'globe_aerosol') {
			camera.position.set(Math.sin(p * 0.7) * 1.5, 0.7 + e * 0.5, 6.6 - e * 0.9);
			camera.lookAt(0, 0.05, 0);
		} else if (mode === 'ash_to_river') {
			camera.position.set(0.3, 6.4 - e * 3.9, 15 - e * 6.5);
			camera.lookAt(0, 3.6 - e * 3.4, -14 - e * 6);
		} else {
			// victorian_london — forward flight down the river
			camera.position.set(Math.sin(p * 1.1) * 0.6, 3.6 + e * 1.1, 17 - e * 10.5);
			camera.lookAt(0, 4.2 + e * 0.8, -30);
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const VolcanoScene3D: React.FC<VolcanoScene3DProps> = (props) => {
	const {p, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: VolcanoSceneMode = props.sceneMode ?? 'snow_village';
	const bg =
		mode === 'snow_village' || mode === 'frozen_fields' || mode === 'failed_harvest'
			? '#8FA3BD'
			: mode === 'tambora_eruption'
			? '#221A20'
			: mode === 'empty_market'
			? '#39404E'
			: '#05080F';
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.06)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 4, 18], fov: 50, near: 0.1, far: 400}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				{mode === 'snow_village' ? <SnowVillageScene p={p} t={t} /> : null}
				{mode === 'frozen_fields' ? <FrozenFieldsScene p={p} t={t} /> : null}
				{mode === 'tambora_eruption' ? <TamboraScene p={p} t={t} /> : null}
				{mode === 'failed_harvest' ? <FailedHarvestScene p={p} t={t} /> : null}
				{mode === 'empty_market' ? <EmptyMarketScene p={p} t={t} /> : null}
				{mode === 'globe_aerosol' ? <GlobeAerosolScene p={p} t={t} /> : null}
				{mode === 'ash_to_river' ? <AshToRiverScene p={p} t={t} /> : null}
				{mode === 'victorian_london' ? <VictorianLondonScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#F4B544" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
