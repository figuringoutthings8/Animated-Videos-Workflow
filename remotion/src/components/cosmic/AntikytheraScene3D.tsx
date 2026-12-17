import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {
	DustMotes,
	GradientBackdrop,
	SoftSprite,
	StarPoints,
	TWO_PI,
	easeInOut,
} from './AtmosphereShared';
import {clamp, getGlowSpriteTexture, mulberry32, smoothstep} from './textures';

export type AntikytheraSceneMode =
	| 'shipwreck_descent'
	| 'mechanism_reveal'
	| 'divers_tracking'
	| 'exploded_gears'
	| 'celestial_orrery'
	| 'lost_timeline'
	| 'clock_handoff';

export interface AntikytheraScene3DProps {
	sceneMode?: AntikytheraSceneMode;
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

/** Flat radial light pool — glow sprite on a surface, never a hard additive quad. */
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
			<meshBasicMaterial map={tex} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
		</mesh>
	);
};

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

let cachedBronze: THREE.CanvasTexture | null = null;
/** Concentric brushed bronze for gear faces. */
function getBronzeTexture(): THREE.CanvasTexture {
	if (cachedBronze) return cachedBronze;
	const w = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = w;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('bronze texture: 2d context unavailable');
	ctx.fillStyle = '#A87F49';
	ctx.fillRect(0, 0, w, w);
	const rand = mulberry32(311);
	for (let i = 0; i < 260; i++) {
		const a = rand() * TWO_PI;
		const r0 = 8 + rand() * 110;
		ctx.strokeStyle = `rgba(${210 + rand() * 30},${160 + rand() * 40},${90 + rand() * 40},${0.1 + rand() * 0.2})`;
		ctx.lineWidth = 1 + rand() * 2.4;
		ctx.beginPath();
		ctx.arc(w / 2, w / 2, r0, a, a + 0.6 + rand() * 1.6);
		ctx.stroke();
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedBronze = texture;
	return texture;
}

let cachedPatina: THREE.CanvasTexture | null = null;
/** Verdigris-patinated bronze — oxidised teal blotches over warm metal. */
function getPatinaTexture(): THREE.CanvasTexture {
	if (cachedPatina) return cachedPatina;
	const w = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = w;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('patina texture: 2d context unavailable');
	ctx.fillStyle = '#8A6B3E';
	ctx.fillRect(0, 0, w, w);
	const rand = mulberry32(97);
	for (let i = 0; i < 210; i++) {
		const x = rand() * w;
		const y = rand() * w;
		const r = 6 + rand() * 30;
		const g = ctx.createRadialGradient(x, y, 0, x, y, r);
		const teal = rand() > 0.35;
		g.addColorStop(0, teal ? 'rgba(78,142,131,0.55)' : 'rgba(64,102,96,0.4)');
		g.addColorStop(1, 'rgba(78,142,131,0)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, TWO_PI);
		ctx.fill();
	}
	for (let i = 0; i < 340; i++) {
		const x = rand() * w;
		const y = rand() * w;
		ctx.fillStyle = `rgba(${170 + rand() * 60},${130 + rand() * 40},${70 + rand() * 30},${0.08 + rand() * 0.16})`;
		ctx.fillRect(x, y, 1.5 + rand() * 3, 1.5 + rand() * 3);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedPatina = texture;
	return texture;
}

let cachedSeabed: THREE.CanvasTexture | null = null;
/** Rippled grey-gold seabed sand. */
function getSeabedTexture(): THREE.CanvasTexture {
	if (cachedSeabed) return cachedSeabed;
	const w = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = w;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('seabed texture: 2d context unavailable');
	ctx.fillStyle = '#4A4C46';
	ctx.fillRect(0, 0, w, w);
	const rand = mulberry32(53);
	for (let y = 0; y < w; y += 7) {
		ctx.strokeStyle = `rgba(${96 + rand() * 40},${94 + rand() * 36},${80 + rand() * 30},${0.25 + rand() * 0.3})`;
		ctx.lineWidth = 2 + rand() * 3;
		ctx.beginPath();
		for (let x = 0; x <= w; x += 16) {
			const yy = y + Math.sin(x * 0.06 + y) * 3.5;
			if (x === 0) ctx.moveTo(x, yy);
			else ctx.lineTo(x, yy);
		}
		ctx.stroke();
	}
	for (let i = 0; i < 500; i++) {
		ctx.fillStyle = `rgba(${70 + rand() * 60},${68 + rand() * 56},${56 + rand() * 46},${0.2 + rand() * 0.35})`;
		ctx.fillRect(rand() * w, rand() * w, 1 + rand() * 2.6, 1 + rand() * 2.6);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.repeat.set(4, 4);
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedSeabed = texture;
	return texture;
}

// ---------------------------------------------------------------------------
// Shared parts
// ---------------------------------------------------------------------------

interface GearProps {
	r: number;
	teeth: number;
	position: [number, number, number];
	spin: number;
	t: number;
	opacity?: number;
	zRot?: number;
	patina?: number;
}

/** Bronze gear — disk + rim teeth + hub + spokes, spinning at `spin` rad/s. */
const Gear: React.FC<GearProps> = ({r, teeth, position, spin, t, opacity = 1, zRot = 0, patina = 0}) => {
	const bronze = useMemo(() => getBronzeTexture(), []);
	const patinaTex = useMemo(() => getPatinaTexture(), []);
	const toothNodes = useMemo(
		() =>
			Array.from({length: teeth}, (_, i) => {
				const a = (i / teeth) * TWO_PI;
				return {a, x: Math.cos(a) * r * 0.97, y: Math.sin(a) * r * 0.97};
			}),
		[teeth, r]
	);
	const faceMap = patina > 0.5 ? patinaTex : bronze;
	return (
		<group position={position} rotation={[0, 0, zRot]}>
			<group rotation={[0, 0, t * spin]}>
				<mesh rotation={[Math.PI / 2, 0, 0]}>
					<cylinderGeometry args={[r * 0.84, r * 0.84, r * 0.2, 30]} />
					<meshStandardMaterial
						map={faceMap}
						color={patina > 0.5 ? '#7FA79A' : '#C09258'}
						metalness={0.72}
						roughness={patina > 0.5 ? 0.62 : 0.34}
						emissive={patina > 0.5 ? '#12312B' : '#2A1B0A'}
						emissiveIntensity={0.35}
						transparent={opacity < 1}
						opacity={opacity}
					/>
				</mesh>
				{toothNodes.map((n, i) => (
					<mesh key={i} position={[n.x, n.y, 0]} rotation={[0, 0, n.a]}>
						<boxGeometry args={[r * 0.2, r * 0.17, r * 0.2]} />
						<meshStandardMaterial
							color={patina > 0.5 ? '#6E978B' : '#B8894E'}
							metalness={0.7}
							roughness={0.38}
							emissive={patina > 0.5 ? '#0E2A25' : '#241706'}
							emissiveIntensity={0.3}
							transparent={opacity < 1}
							opacity={opacity}
						/>
					</mesh>
				))}
				{[0, 1, 2, 3].map((i) => (
					<mesh key={`s${i}`} rotation={[0, 0, (i * Math.PI) / 4]}>
						<boxGeometry args={[r * 1.5, r * 0.1, r * 0.14]} />
						<meshStandardMaterial
							color={patina > 0.5 ? '#5D8377' : '#9A7440'}
							metalness={0.65}
							roughness={0.42}
							transparent={opacity < 1}
							opacity={opacity}
						/>
					</mesh>
				))}
				<mesh rotation={[Math.PI / 2, 0, 0]}>
					<cylinderGeometry args={[r * 0.2, r * 0.2, r * 0.26, 18]} />
					<meshStandardMaterial color="#5E4526" metalness={0.6} roughness={0.5} transparent={opacity < 1} opacity={opacity} />
				</mesh>
			</group>
		</group>
	);
};

/** Rising bubble column. */
const Bubbles: React.FC<{count: number; seed: number; x: number; z: number; t: number; spread?: number; speed?: number; scale?: number}> = ({
	count,
	seed,
	x,
	z,
	t,
	spread = 1.6,
	speed = 0.28,
	scale = 1,
}) => {
	const nodes = useMemo(() => {
		const rand = mulberry32(seed);
		return Array.from({length: count}, (_, i) => ({
			id: i,
			ox: (rand() - 0.5) * spread,
			ph: rand(),
			s: (0.04 + rand() * 0.08) * scale,
			sw: 0.3 + rand() * 0.7,
		}));
	}, [count, seed, spread, scale]);
	return (
		<>
			{nodes.map((n) => {
				const f = (t * speed + n.ph) % 1;
				const y = -2 + f * 11;
				const wob = Math.sin((t + n.ph * 9) * 2.2) * 0.3 * n.sw;
				return (
					<mesh key={n.id} position={[x + n.ox + wob, y, z]}>
						<sphereGeometry args={[n.s, 10, 10]} />
						<meshStandardMaterial color="#BFE8F8" transparent opacity={0.34 * (1 - Math.abs(f - 0.5) * 0.6)} roughness={0.1} metalness={0.05} />
					</mesh>
				);
			})}
		</>
	);
};

/** Volumetric light shaft — additive gradient plane, never a hard rectangle. */
const LightShaft: React.FC<{position: [number, number, number]; rotation?: [number, number, number]; w: number; h: number; opacity: number; color?: string}> = ({
	position,
	rotation = [0, 0, 0],
	w,
	h,
	opacity,
	color = '#9FC6E8',
}) => {
	const tex = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 64;
		c.height = 256;
		const ctx = c.getContext('2d');
		if (!ctx) return null;
		const g = ctx.createLinearGradient(0, 0, 0, 256);
		g.addColorStop(0, 'rgba(255,255,255,0.95)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, 64, 256);
		const t2 = new THREE.CanvasTexture(c);
		t2.colorSpace = THREE.SRGBColorSpace;
		return t2;
	}, []);
	if (!tex) return null;
	return (
		<mesh position={position} rotation={rotation}>
			<planeGeometry args={[w, h]} />
			<meshBasicMaterial map={tex} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
		</mesh>
	);
};

/** Hard-hat sponge diver — copper helmet + canvas suit + hose, silhouette-first. */
const Diver: React.FC<{position: [number, number, number]; facing: 1 | -1; phase: number; t: number; scale?: number}> = ({
	position,
	facing,
	phase,
	t,
	scale = 1,
}) => {
	const bob = Math.sin(t * 1.4 + phase * TWO_PI) * 0.18;
	const kick = Math.sin(t * 2.2 + phase * TWO_PI);
	return (
		<group position={[position[0], position[1] + bob, position[2]]} scale={scale} rotation={[0, facing === 1 ? 0 : Math.PI, -0.12 * facing]}>
			{/* copper helmet */}
			<mesh position={[0, 0.62, 0]}>
				<sphereGeometry args={[0.34, 18, 18]} />
				<meshStandardMaterial color="#B07A3C" metalness={0.85} roughness={0.3} emissive="#3A2410" emissiveIntensity={0.3} />
			</mesh>
			{/* faceplate */}
			<mesh position={[0.18 * facing, 0.62, 0.16]} rotation={[0, facing === 1 ? 0.6 : Math.PI - 0.6, 0]}>
				<circleGeometry args={[0.15, 18]} />
				<meshStandardMaterial color="#F2E6C8" emissive="#F2E6C8" emissiveIntensity={0.55} roughness={0.2} />
			</mesh>
			{/* helmet collar */}
			<mesh position={[0, 0.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
				<torusGeometry args={[0.3, 0.06, 8, 22]} />
				<meshStandardMaterial color="#8A5F2E" metalness={0.8} roughness={0.4} />
			</mesh>
			{/* body */}
			<mesh position={[0, -0.1, 0]} rotation={[0, 0, 0.1 * facing]}>
				<capsuleGeometry args={[0.3, 0.62, 6, 14]} />
				<meshStandardMaterial color="#2E3338" roughness={0.92} />
			</mesh>
			{/* lead boots */}
			<mesh position={[-0.06 * facing, -0.72, 0.05]}>
				<boxGeometry args={[0.24, 0.2, 0.3]} />
				<meshStandardMaterial color="#1E2124" roughness={0.8} metalness={0.4} />
			</mesh>
			{/* arm reaching forward */}
			<mesh position={[0.34 * facing, 0.02 + kick * 0.06, 0.12]} rotation={[0, 0, -0.9 * facing]}>
				<capsuleGeometry args={[0.09, 0.5, 4, 10]} />
				<meshStandardMaterial color="#33383D" roughness={0.9} />
			</mesh>
			{/* air hose arcing to the surface */}
			<mesh position={[-0.16 * facing, 0.58, -0.06]} rotation={[0.62, 0, 0.95 * facing]}>
				<torusGeometry args={[0.75, 0.045, 8, 26, Math.PI * 1.1]} />
				<meshStandardMaterial color="#7A4A2A" roughness={0.85} />
			</mesh>
			{/* weight belt */}
			<mesh position={[0, -0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
				<torusGeometry args={[0.31, 0.055, 8, 20]} />
				<meshStandardMaterial color="#15181B" roughness={0.7} metalness={0.5} />
			</mesh>
		</group>
	);
};

/** Broken hull ribs of a Roman merchant ship. */
const HullRibs: React.FC<{opacity?: number}> = ({opacity = 1}) => {
	const ribs = useMemo(
		() =>
			Array.from({length: 7}, (_, i) => ({
				x: -7.5 + i * 2.5,
				h: 2.4 + ((i * 37) % 5) * 0.42,
				lean: ((i % 3) - 1) * 0.16,
			})),
		[]
	);
	return (
		<group>
			{ribs.map((r, i) => (
				<group key={i} position={[r.x, 0, -2 - (i % 2) * 1.4]} rotation={[0, 0, r.lean]}>
					<mesh position={[0, r.h / 2, 0]}>
						<boxGeometry args={[0.34, r.h, 0.5]} />
						<meshStandardMaterial color="#241D15" roughness={0.96} transparent={opacity < 1} opacity={opacity} />
					</mesh>
					<mesh position={[0, r.h - 0.2, 0]} rotation={[0, 0, 0.35]}>
						<boxGeometry args={[0.3, 1.1, 0.44]} />
						<meshStandardMaterial color="#2A2218" roughness={0.95} transparent={opacity < 1} opacity={opacity} />
					</mesh>
				</group>
			))}
			{/* fallen planking */}
			{[0, 1, 2].map((i) => (
				<mesh key={`p${i}`} position={[-4 + i * 4.2, 0.22, 1.6 + (i % 2)]} rotation={[0, 0.5 + i * 0.7, Math.PI / 2]}>
					<boxGeometry args={[0.3, 5.4, 0.16]} />
					<meshStandardMaterial color="#2C2318" roughness={0.96} transparent={opacity < 1} opacity={opacity} />
				</mesh>
			))}
		</group>
	);
};

/** Amphora scatter on the seabed. */
const Amphorae: React.FC = () => {
	const pots = useMemo(() => {
		const rand = mulberry32(12);
		return Array.from({length: 6}, (_, i) => ({
			id: i,
			x: -6 + rand() * 12,
			z: -1 + rand() * 5,
			rot: rand() * TWO_PI,
			tilt: i % 2 === 0 ? Math.PI / 2.2 : 0.35,
			s: 0.8 + rand() * 0.5,
		}));
	}, []);
	return (
		<>
			{pots.map((a) => (
				<group key={a.id} position={[a.x, 0.34 * a.s, a.z]} rotation={[a.tilt, a.rot, 0]} scale={a.s}>
					<mesh>
						<latheGeometry
							args={[
								[
									new THREE.Vector2(0.02, -0.5),
									new THREE.Vector2(0.16, -0.42),
									new THREE.Vector2(0.3, -0.1),
									new THREE.Vector2(0.26, 0.24),
									new THREE.Vector2(0.12, 0.42),
									new THREE.Vector2(0.1, 0.52),
									new THREE.Vector2(0.14, 0.56),
								],
								18,
							]}
						/>
						<meshStandardMaterial color="#5C4633" roughness={0.95} />
					</mesh>
				</group>
			))}
		</>
	);
};

/** The corroded mechanism — stacked gear plates, half-buried hero. */
const MechanismBlock: React.FC<{p: number; t: number; glow?: number}> = ({p, t, glow = 0}) => {
	const patina = useMemo(() => getPatinaTexture(), []);
	return (
		<group position={[0, 0.5, 0]} rotation={[0.12, 0.4 + p * 0.1, -0.06]}>
			{/* backing plate */}
			<mesh rotation={[Math.PI / 2, 0, 0]}>
				<cylinderGeometry args={[1.5, 1.5, 0.3, 26]} />
				<meshStandardMaterial map={patina} color="#5E8276" metalness={0.6} roughness={0.68} emissive="#16352D" emissiveIntensity={0.25} />
			</mesh>
			<Gear r={1.05} teeth={22} position={[0.25, 0.32, 0.1]} spin={0.32} t={t} patina={1} />
			<Gear r={0.62} teeth={14} position={[-0.72, 0.3, 0.42]} spin={-0.54} t={t} patina={1} />
			<Gear r={0.42} teeth={10} position={[0.9, 0.3, -0.5]} spin={0.82} t={t} patina={1} />
			{/* encrustation nodules */}
			{useMemo(() => {
				const rand = mulberry32(77);
				return Array.from({length: 16}, (_, i) => {
					const a = rand() * TWO_PI;
					const r = 0.3 + rand() * 1.25;
					return {id: i, x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.05 + rand() * 0.085};
				});
			}, []).map((n) => (
				<mesh key={n.id} position={[n.x, 0.48, n.z]}>
					<sphereGeometry args={[n.s, 8, 8]} />
					<meshStandardMaterial color="#5D6E5F" roughness={1} />
				</mesh>
			))}
			{/* gold glint — the reveal accent */}
			{glow > 0.01 ? <GroundGlow position={[0, 0.05, 0.4]} scale={4.2} color="#E8B865" opacity={0.5 * glow} /> : null}
		</group>
	);
};

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

/** S001 — slow underwater descent onto the crushed mechanism in the dark. */
const ShipwreckDescentScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const seabed = useMemo(() => getSeabedTexture(), []);
	const e = ease(p);
	return (
		<>
			<color attach="background" args={['#071522']} />
			<fog attach="fog" args={['#071522', 12, 58]} />
			<ambientLight intensity={0.55} color="#3E6A8E" />
			<hemisphereLight args={['#2E5B80', '#0A1118', 0.9]} />
			<directionalLight position={[-4, 14, 5]} intensity={1.4} color="#BFE0F6" />
			<pointLight position={[0, 4.5, 4]} intensity={42} distance={26} decay={2} color="#E8B865" />
			{/* seabed */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
				<planeGeometry args={[80, 80]} />
				<meshStandardMaterial map={seabed} color="#6E7670" roughness={1} />
			</mesh>
			<HullRibs opacity={0.96} />
			<Amphorae />
			{/* hero mechanism */}
			<MechanismBlock p={p} t={t} glow={smoothstep(0.45, 0.85, p)} />
			{/* light shafts from the surface */}
			<LightShaft position={[-3.5, 7.5, -3]} rotation={[0, 0, 0.18]} w={3.4} h={17} opacity={0.3 + 0.06 * Math.sin(t * 0.7)} />
			<LightShaft position={[4.5, 8, -5]} rotation={[0, 0, -0.22]} w={2.6} h={17} opacity={0.24 + 0.06 * Math.sin(t * 0.6 + 2)} />
			<LightShaft position={[0.6, 8.5, 1]} rotation={[0, 0, 0.05]} w={4.4} h={18} opacity={0.14} />
			{/* marine snow */}
			<DustMotes count={120} seed={4} color="#BFDCEA" size={0.05} opacity={0.5}  t={t} />
			{/* bubbles */}
			<Bubbles count={9} seed={31} x={-1.4} z={0.8} t={t} />
			<Bubbles count={6} seed={57} x={2.6} z={-1.6} t={t} speed={0.22} scale={0.8} />
			<GradientBackdrop top="#0B2438" bottom="#040C14" />
		</>
	);
};

/** S002 — push-in on the corroded bronze; sediment drifts, gold glint appears. */
const MechanismRevealScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const seabed = useMemo(() => getSeabedTexture(), []);
	const e = ease(p);
	return (
		<>
			<color attach="background" args={['#061119']} />
			<fog attach="fog" args={['#061119', 8, 42]} />
			<ambientLight intensity={0.5} color="#38607E" />
			<hemisphereLight args={['#284F6E', '#070D12', 0.8]} />
			<directionalLight position={[-6, 11, 6]} intensity={1.05} color="#CDE6F8" />
			<spotLight position={[2.5, 7, 5]} angle={0.5} penumbra={0.7} intensity={60} distance={32} decay={2} color="#F4D9A0" />
			<pointLight position={[0.8, 2.2, 2.4]} intensity={18} distance={13} decay={2} color="#E8B865" />
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[60, 60]} />
				<meshStandardMaterial map={seabed} color="#5E655F" roughness={1} />
			</mesh>
			<MechanismBlock p={p} t={t} glow={smoothstep(0.3, 0.7, p)} />
			{/* sediment motes kicked up around the artifact */}
			<DustMotes count={150} seed={9} color="#A9C6D6" size={0.045} opacity={0.55}  t={t} />
			<Bubbles count={5} seed={91} x={1.2} z={1.4} t={t} speed={0.24} scale={0.7} />
			<LightShaft position={[1.5, 6.5, -0.5]} rotation={[0, 0, -0.12]} w={3.6} h={15} opacity={0.2} />
			<GradientBackdrop top="#0A1E2E" bottom="#04090F" />
		</>
	);
};

/** S003 — 1901 sponge divers tracking laterally along the wreck. */
const DiversTrackingScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const seabed = useMemo(() => getSeabedTexture(), []);
	const e = ease(p);
	return (
		<>
			<color attach="background" args={['#081826']} />
			<fog attach="fog" args={['#081826', 11, 44]} />
			<ambientLight intensity={0.55} color="#40708F" />
			<hemisphereLight args={['#31607E', '#0A1219', 0.9]} />
			<directionalLight position={[-5, 13, 6]} intensity={1.4} color="#C9E4F6" />
			<pointLight position={[0, 5, 5]} intensity={34} distance={24} decay={2} color="#E8C078" />
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[70, 70]} />
				<meshStandardMaterial map={seabed} color="#646B65" roughness={1} />
			</mesh>
			<HullRibs opacity={0.9} />
			{/* the divers, swimming left to right */}
			<Diver position={[-1.2 + e * 2.2, 2.2, 1.5]} facing={1} phase={0} t={t} scale={1.06} />
			<Diver position={[-2.9 + e * 2.4, 1.35, -0.6]} facing={1} phase={0.42} t={t} scale={0.86} />
			{/* their bubble trails */}
			<Bubbles count={8} seed={21} x={-1.0 + e * 2.2} z={1.5} t={t} speed={0.4} scale={0.85} />
			<Bubbles count={6} seed={45} x={-2.7 + e * 2.4} z={-0.6} t={t} speed={0.36} scale={0.7} />
			{/* net snagged on bronze — the discovery */}
			<mesh position={[2.6, 0.5, 1.2]} rotation={[0.3, 0.4, 0.1]}>
				<boxGeometry args={[1.7, 0.5, 1.3]} />
				<meshStandardMaterial color="#7C6A46" roughness={0.95} wireframe />
			</mesh>
			<Gear r={0.5} teeth={12} position={[2.5, 0.85, 1.3]} spin={0.4} t={t} patina={1} />
			<Amphorae />
			<GroundGlow position={[0, 0.06, 1]} scale={13} color="#2E5B80" opacity={0.5} />
			<DustMotes count={110} seed={13} color="#B7D4E4" size={0.05} opacity={0.5}  t={t} />
			<LightShaft position={[-2, 8, -2]} rotation={[0, 0, 0.14]} w={3.2} h={17} opacity={0.2} />
			<LightShaft position={[5, 8, -4]} rotation={[0, 0, -0.16]} w={2.6} h={16} opacity={0.16} />
			<GradientBackdrop top="#0D2739" bottom="#050D15" />
		</>
	);
};

/** S005 — exploded view: the gear stack separates into layers and keeps turning. */
const ExplodedGearsScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const gap = 0.6 + e * 1.8;
	const layers = useMemo(
		() => [
			{r: 2.0, teeth: 30, spin: 0.22, y: 0, patina: 0},
			{r: 1.45, teeth: 22, spin: -0.34, y: 1, patina: 1},
			{r: 1.0, teeth: 16, spin: 0.5, y: 2, patina: 0},
			{r: 0.66, teeth: 11, spin: -0.78, y: 3, patina: 1},
		],
		[]
	);
	return (
		<>
			<color attach="background" args={['#0A1420']} />
			<fog attach="fog" args={['#0A1420', 10, 46]} />
			<ambientLight intensity={0.4} color="#41688A" />
			<hemisphereLight args={['#335E80', '#0B1218', 0.65]} />
			<directionalLight position={[-7, 10, 8]} intensity={1.15} color="#FFF0D2" />
			<directionalLight position={[6, 3, -5]} intensity={0.4} color="#7FA8CE" />
			<pointLight position={[0, 3.5, 5]} intensity={26} distance={26} decay={2} color="#E8B865" />
			{/* assembly frame posts */}
			{[-3.1, 3.1].map((x) => (
				<mesh key={x} position={[x, 3.1, 0]}>
					<boxGeometry args={[0.24, 9.0, 0.24]} />
					<meshStandardMaterial color="#3E4A56" metalness={0.7} roughness={0.5} />
				</mesh>
			))}
			{/* exploded gear stack */}
			{layers.map((L) => (
				<Gear key={L.y} r={L.r} teeth={L.teeth} position={[0, 0.6 + L.y * gap, 0]} spin={L.spin} t={t} patina={L.patina} zRot={L.y * 0.35} />
			))}
			{/* inscription rings — glowing dial ticks on the plate face */}
			{[0, 1, 2, 3].map((i) => (
				<mesh key={`ring${i}`} position={[0, 0.6 + i * gap, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
				<ringGeometry args={[layers[i].r * 0.86, layers[i].r * 0.9, 48, 1, 0, TWO_PI * (0.25 + 0.7 * smoothstep(0.15 + i * 0.12, 0.45 + i * 0.12, p))]} />
					<meshBasicMaterial color="#F2CE86" transparent opacity={0.85} side={THREE.DoubleSide} />
				</mesh>
			))}
			<DustMotes count={90} seed={17} color="#C9DCEA" size={0.04} opacity={0.45}  t={t} />
			<GroundGlow position={[0, 0.06, 0]} scale={11} color="#2E5B80" opacity={0.5} />
			<GradientBackdrop top="#12283C" bottom="#060D14" />
		</>
	);
};

/** S007 — gears drive a miniature Sun and Moon; an eclipse crosses the dial. */
const CelestialOrreryScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	// moon sweeps across the sun face between p=0.55..0.85
	const moonF = smoothstep(0.5, 0.85, p);
	const sunPos: [number, number, number] = [0, 5.4, -2];
	const moonPos: [number, number, number] = [-3.4 + moonF * 3.4, 5.4, -1.2];
	const eclipse = smoothstep(0.62, 0.75, p) * (1 - smoothstep(0.86, 0.98, p));
	return (
		<>
			<color attach="background" args={['#04070F']} />
			<fog attach="fog" args={['#04070F', 16, 60]} />
			<ambientLight intensity={0.3} color="#33506E" />
			<directionalLight position={[-4, 9, 6]} intensity={0.7} color="#C9DCF2" />
			<pointLight position={[0, 5.4, -1.4]} intensity={44} distance={30} decay={2} color="#FFD98E" />
			<pointLight position={[0, 1.4, 3]} intensity={18} distance={16} decay={2} color="#E8B865" />
			<StarPoints count={420} seed={5} innerR={60 - 16} outerR={60} size={0.16} opacity={0.9} />
			{/* gear train driving the orrery */}
			<Gear r={1.9} teeth={28} position={[-2.2, 0.55, 1.2]} spin={0.3} t={t} patina={0} />
			<Gear r={1.15} teeth={17} position={[2.0, 0.5, 1.3]} spin={-0.5} t={t} patina={1} />
			<Gear r={0.75} teeth={12} position={[-1.8, 0.5, 1.4]} spin={0.75} t={t} patina={0} />
			{/* vertical drive shaft to the celestial arm */}
			<mesh position={[-2.2, 3, 1.2]}>
				<cylinderGeometry args={[0.09, 0.09, 5, 12]} />
				<meshStandardMaterial color="#8A6B3E" metalness={0.8} roughness={0.4} />
			</mesh>
			{/* the arm */}
			<group rotation={[0, 0, e * 0.3 - 0.15]}>
				<mesh position={[0, 5.4, -1.6]} rotation={[Math.PI / 2, 0, 0]}>
					<boxGeometry args={[6.4, 0.14, 0.14]} />
					<meshStandardMaterial color="#9A7440" metalness={0.75} roughness={0.4} />
				</mesh>
				{/* Sun */}
				<mesh position={sunPos}>
					<sphereGeometry args={[0.95, 24, 24]} />
					<meshBasicMaterial color={eclipse > 0.55 ? '#E8A44C' : '#FFD98E'} />
				</mesh>
				<mesh position={sunPos}>
					<sphereGeometry args={[1.25, 24, 24]} />
					<meshBasicMaterial color="#FFC46B" transparent opacity={0.3 * (1 - eclipse * 0.75)} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
				{/* Moon */}
				<mesh position={moonPos}>
					<sphereGeometry args={[0.52, 20, 20]} />
					<meshStandardMaterial color="#C9CFCF" roughness={0.9} emissive="#3A4046" emissiveIntensity={0.35} />
				</mesh>
				{/* Earth */}
				<mesh position={[3.6, 5.4, -1.6]}>
					<sphereGeometry args={[0.6, 20, 20]} />
					<meshStandardMaterial color="#3E6FA0" roughness={0.7} emissive="#16324E" emissiveIntensity={0.5} />
				</mesh>
			</group>
			{/* eclipse shadow cone toward Earth */}
			{eclipse > 0.02 ? (
				<mesh position={[1.7, 5.4, -1.5]} rotation={[0, 0, -Math.PI / 2]}>
					<coneGeometry args={[0.5, 3.6, 18, 1, true]} />
					<meshBasicMaterial color="#02040A" transparent opacity={0.7 * eclipse} side={THREE.DoubleSide} depthWrite={false} />
				</mesh>
			) : null}
			{/* corona flash at full coverage */}
			{eclipse > 0.6 ? <SoftSprite position={[0, 5.4, -1.8]} scale={3.6} color="#FFE9B8" opacity={(eclipse - 0.6) * 1.6} /> : null}
			<GroundGlow position={[-2.2, 0.08, 1.2]} scale={10} color="#E8B865" opacity={0.4} />
			<DustMotes count={70} seed={23} color="#9Fbed4" size={0.035} opacity={0.35}  t={t} />
			<GradientBackdrop top="#060B16" bottom="#02040A" />
		</>
	);
};

/** S009 — the mechanism dissolves into a glowing timeline with missing sections; pull back. */
const LostTimelineScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const gearOpacity = clamp(1 - p * 1.6, 0.08, 1);
	// timeline segments with gaps (the lost centuries)
	const segs = useMemo(
		() => [
			{x0: -4.6, x1: -2.6, y: 4.6, era: 'GREECE'},
			{x0: -2.1, x1: -0.4, y: 3.4, era: 'ROME'},
			{x0: 0.6, x1: 2.6, y: 2.2, era: 'SILENCE'},
			{x0: 3.1, x1: 4.7, y: 1.0, era: '1901'},
		],
		[]
	);
	return (
		<>
			<color attach="background" args={['#050B16']} />
			<fog attach="fog" args={['#050B16', 14, 52]} />
			<ambientLight intensity={0.36} color="#3A5C82" />
			<hemisphereLight args={['#2C5074', '#060A10', 0.6]} />
			<directionalLight position={[-5, 11, 7]} intensity={0.85} color="#D8E8F8" />
			<pointLight position={[0, 3, 5]} intensity={38} distance={30} decay={2} color="#E8B865" />
			{/* ghosted mechanism receding behind the timeline */}
			<group position={[0, 2.2, -3]} scale={1.15} rotation={[0.2, 0.5, 0]}>
				<Gear r={1.7} teeth={26} position={[0, 0, 0]} spin={0.25} t={t} patina={1} opacity={gearOpacity} />
				<Gear r={1.05} teeth={16} position={[1.6, 0.6, 0.3]} spin={-0.42} t={t} patina={0} opacity={gearOpacity * 0.9} />
				<Gear r={0.7} teeth={11} position={[-1.5, -0.5, 0.4]} spin={0.6} t={t} patina={1} opacity={gearOpacity * 0.85} />
			</group>
			{/* glowing timeline segments building with the narration */}
			{segs.map((s, i) => {
				const on = smoothstep(0.12 + i * 0.16, 0.34 + i * 0.16, p);
				const mid = (s.x0 + s.x1) / 2;
				const len = (s.x1 - s.x0) * on;
				return (
					<group key={s.era} position={[mid, s.y, 0]}>
						<mesh>
							<boxGeometry args={[len, 0.3, 0.3]} />
							<meshStandardMaterial color="#E8B865" emissive="#E8B865" emissiveIntensity={1.5} transparent opacity={0.95} />
						</mesh>
						{/* endpoint nodes */}
						<mesh position={[len / 2, 0, 0]}>
							<sphereGeometry args={[0.24, 14, 14]} />
							<meshBasicMaterial color="#FFE9B8" />
						</mesh>
						<mesh position={[-len / 2, 0, 0]}>
							<sphereGeometry args={[0.18, 14, 14]} />
							<meshBasicMaterial color="#F2CE86" />
						</mesh>
						{/* the missing gap after this segment — dashed ghost */}
						<mesh position={[(s.x1 - s.x0) / 2 + 0.45, 0, 0]}>
							<boxGeometry args={[0.55, 0.1, 0.1]} />
							<meshBasicMaterial color="#5E7FA8" transparent opacity={0.5 * (1 - on * 0.5)} />
						</mesh>
					</group>
				);
			})}
			{/* era markers — small gold diamonds above each segment */}
			{segs.map((s, i) => {
				const on = smoothstep(0.2 + i * 0.16, 0.4 + i * 0.16, p);
				return (
					<mesh key={`l${s.era}`} position={[(s.x0 + s.x1) / 2, s.y + 0.62, 0]} rotation={[0, 0, Math.PI / 4]}>
						<boxGeometry args={[0.34 * on, 0.34 * on, 0.12]} />
						<meshStandardMaterial color="#F2CE86" emissive="#E8B865" emissiveIntensity={1.2} />
					</mesh>
				);
			})}
			{/* pulse rings travelling down the line */}
			<PulseRingLocal position={[-4 + e * 8.4, 3.4, 0.4]} radius={0.8 + 0.3 * Math.sin(t * 3)} color="#F2CE86" opacity={0.55} facing />
			<DustMotes count={110} seed={29} color="#AFCBE0" size={0.04} opacity={0.45}  t={t} />
			<GroundGlow position={[0, 0.05, 1]} scale={14} color="#24486C" opacity={0.55} />
			<GradientBackdrop top="#0B1B30" bottom="#03060C" />
		</>
	);
};

/** Local pulse ring (PulseRing has no scale prop — animate radius here). */
const PulseRingLocal: React.FC<{position: [number, number, number]; radius: number; color: string; opacity: number; facing?: boolean}> = ({
	position,
	radius,
	color,
	opacity,
	facing = false,
}) => (
	<mesh position={position} rotation={facing ? [0, 0, 0] : [-Math.PI / 2, 0, 0]}>
		<ringGeometry args={[radius * 0.72, radius, 44]} />
		<meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
	</mesh>
);

/** S011 — the gear becomes a clock; hands sweep, archive pulse, handoff to EP10. */
const ClockHandoffScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const faceTex = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 512;
		c.height = 512;
		const ctx = c.getContext('2d');
		if (!ctx) return null;
		ctx.fillStyle = '#0C1522';
		ctx.fillRect(0, 0, 512, 512);
		// radial minute ticks
		for (let i = 0; i < 60; i++) {
			const a = (i / 60) * TWO_PI - Math.PI / 2;
			const big = i % 5 === 0;
			const r0 = big ? 200 : 222;
			ctx.strokeStyle = big ? '#F2CE86' : '#7C93AC';
			ctx.lineWidth = big ? 7 : 3;
			ctx.beginPath();
			ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
			ctx.lineTo(256 + Math.cos(a) * 244, 256 + Math.sin(a) * 244);
			ctx.stroke();
		}
		// roman-ish hour marks
		ctx.fillStyle = '#E8D5A8';
		ctx.font = 'bold 44px Georgia, serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		['XII', 'III', 'VI', 'IX'].forEach((label, i) => {
			const a = (i / 4) * TWO_PI - Math.PI / 2;
			ctx.fillText(label, 256 + Math.cos(a) * 160, 256 + Math.sin(a) * 160);
		});
		const tex = new THREE.CanvasTexture(c);
		tex.colorSpace = THREE.SRGBColorSpace;
		return tex;
	}, []);
	const minuteA = -Math.PI / 2 + t * 3.4;
	const hourA = -Math.PI / 2 + t * 0.55 + p * 1.2;
	return (
		<>
			<color attach="background" args={['#070C15']} />
			<fog attach="fog" args={['#070C15', 12, 44]} />
			<ambientLight intensity={0.4} color="#3E5F82" />
			<hemisphereLight args={['#31587A', '#080C12', 0.6]} />
			<directionalLight position={[-5, 8, 9]} intensity={1.05} color="#FFF2D8" />
			<pointLight position={[0, 0, 5]} intensity={30} distance={26} decay={2} color="#E8B865" />
			<StarPoints count={260} seed={11} innerR={55 - 16} outerR={55} size={0.14} opacity={0.75} />
			{/* the great gear rim behind the clock face */}
			<Gear r={3.3} teeth={44} position={[0, 0.4, -1.2]} spin={0.16} t={t} patina={0} />
			{/* clock face */}
			<mesh position={[0, 0.4, 0]}>
				<circleGeometry args={[2.7, 64]} />
				<meshStandardMaterial map={faceTex ?? undefined} color="#E9EDF2" roughness={0.55} metalness={0.2} emissive="#0E1B2C" emissiveIntensity={0.4} />
			</mesh>
			{/* hands */}
			<mesh position={[0, 0.4, 0.1]} rotation={[0, 0, minuteA]}>
				<boxGeometry args={[2.1, 0.09, 0.06]} />
				<meshStandardMaterial color="#F2CE86" emissive="#E8B865" emissiveIntensity={1.1} metalness={0.7} roughness={0.3} />
			</mesh>
			<mesh position={[0, 0.4, 0.14]} rotation={[0, 0, hourA]}>
				<boxGeometry args={[1.4, 0.13, 0.06]} />
				<meshStandardMaterial color="#FFE9B8" emissive="#E8B865" emissiveIntensity={0.9} metalness={0.7} roughness={0.3} />
			</mesh>
			<mesh position={[0, 0.4, 0.2]}>
				<sphereGeometry args={[0.16, 14, 14]} />
				<meshStandardMaterial color="#E8B865" emissive="#E8B865" emissiveIntensity={1.3} />
			</mesh>
			{/* archive pulse rings expanding on the beat */}
			<PulseRingLocal position={[0, 0.4, -0.55]} radius={2.9 + ((t * 1.4) % 1) * 2.4} color="#F2CE86" opacity={0.5 * (1 - ((t * 1.4) % 1))} facing />
			<PulseRingLocal position={[0, 0.4, -0.7]} radius={2.9 + (((t * 1.4) + 0.5) % 1) * 2.4} color="#9FC6E8" opacity={0.35 * (1 - (((t * 1.4) + 0.5) % 1))} facing />
			{/* gold halo behind the face */}
			<SoftSprite position={[0, 0.4, -1.6]} scale={9.5} color="#E8B865" opacity={0.32 + 0.1 * Math.sin(t * 2)} />
			<DustMotes count={90} seed={41} color="#C9DCEA" size={0.04} opacity={0.4}  t={t} />
			<GroundGlow position={[0, -3.4, 0]} scale={12} color="#2E5B80" opacity={0.5} />
			<GradientBackdrop top="#0D1E33" bottom="#04070D" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rig
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: AntikytheraSceneMode}> = ({p, mode}) => {
	const {camera} = useThree();
	useFrame(() => {
		const e = ease(p);
		if (mode === 'shipwreck_descent') {
			// slow descent from mid-water down to the crushed mechanism
			camera.position.set(0.6 - e * 0.5, 9.5 - e * 7.2, 14.5 - e * 5.8);
			camera.lookAt(0, 1.7 - e * 0.8, 0);
		} else if (mode === 'mechanism_reveal') {
			// push-in toward the corroded bronze
			camera.position.set(2.6 - e * 1.5, 2.7 - e * 0.8, 7.4 - e * 3.1);
			camera.lookAt(0, 1.0, 0.2);
		} else if (mode === 'divers_tracking') {
			// lateral tracking shot alongside the divers
			camera.position.set(-4.6 + e * 8.8, 3.1, 8.6);
			camera.lookAt(-4.6 + e * 8.8, 2.0, 0);
		} else if (mode === 'exploded_gears') {
			// slight orbit while the stack explodes apart
			const a = -0.42 + e * 0.84;
			camera.position.set(Math.sin(a) * (12.6 - e * 1.4), 3.4 + e * 1.4, Math.cos(a) * (12.6 - e * 1.4));
			camera.lookAt(0, 3.3, 0);
		} else if (mode === 'celestial_orrery') {
			// tilt up from the gear train to the sky
			camera.position.set(0.4, 2.0 + e * 1.6, 9.6 - e * 1.8);
			camera.lookAt(0, 3.2 + e * 2.0, -1.6);
		} else if (mode === 'lost_timeline') {
			// pull back through the layers of time
			camera.position.set(0.3, 2.9 - e * 0.3, 6.8 + e * 8.4);
			camera.lookAt(0, 2.6, -1);
		} else {
			// clock_handoff — direct push into the clock face
			camera.position.set(0, 0.6, 12.6 - e * 2.2);
			camera.lookAt(0, 0.5, 0);
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

const bgFor = (mode: AntikytheraSceneMode): string => {
	switch (mode) {
		case 'shipwreck_descent':
			return '#071522';
		case 'mechanism_reveal':
			return '#061119';
		case 'divers_tracking':
			return '#081826';
		case 'exploded_gears':
			return '#0A1420';
		case 'celestial_orrery':
			return '#04070F';
		case 'lost_timeline':
			return '#050B16';
		default:
			return '#070C15';
	}
};

export const AntikytheraScene3D: React.FC<AntikytheraScene3DProps> = (props) => {
	const {p, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: AntikytheraSceneMode = props.sceneMode ?? 'shipwreck_descent';
	return (
		<AbsoluteFill style={{backgroundColor: bgFor(mode), filter: 'contrast(1.05) saturate(1.06)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 2, 10], fov: 50, near: 0.1, far: 400}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				{mode === 'shipwreck_descent' ? <ShipwreckDescentScene p={p} t={t} /> : null}
				{mode === 'mechanism_reveal' ? <MechanismRevealScene p={p} t={t} /> : null}
				{mode === 'divers_tracking' ? <DiversTrackingScene p={p} t={t} /> : null}
				{mode === 'exploded_gears' ? <ExplodedGearsScene p={p} t={t} /> : null}
				{mode === 'celestial_orrery' ? <CelestialOrreryScene p={p} t={t} /> : null}
				{mode === 'lost_timeline' ? <LostTimelineScene p={p} t={t} /> : null}
				{mode === 'clock_handoff' ? <ClockHandoffScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#E8B865" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
