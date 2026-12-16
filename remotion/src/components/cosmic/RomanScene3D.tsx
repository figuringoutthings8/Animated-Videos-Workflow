import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {
	DustMotes,
	GradientBackdrop,
	SoftSprite,
	easeInOut,
	TWO_PI,
} from './AtmosphereShared';
import {clamp, getGlowSpriteTexture, getRockTexture, mulberry32, smoothstep} from './textures';

export type RomanSceneMode =
	| 'wall_crack'
	| 'concrete_macro'
	| 'lime_clasts'
	| 'mixing_vessel'
	| 'water_crack'
	| 'mineral_repair'
	| 'repair_compare'
	| 'samples_study'
	| 'gear_morph';

export interface RomanScene3DProps {
	sceneMode?: RomanSceneMode;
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

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

let cachedLimestone: THREE.CanvasTexture | null = null;
/** Roman ashlar limestone — warm blocks with fine pitting. */
function getLimestoneTexture(): THREE.CanvasTexture {
	if (cachedLimestone) return cachedLimestone;
	const w = 256;
	const h = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('limestone texture: 2d context unavailable');
	ctx.fillStyle = '#C6B48E';
	ctx.fillRect(0, 0, w, h);
	const rand = mulberry32(79);
	// block courses
	ctx.strokeStyle = 'rgba(96,82,58,0.55)';
	ctx.lineWidth = 3;
	for (let r = 0; r <= 4; r++) {
		const y = (r * h) / 4;
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.lineTo(w, y);
		ctx.stroke();
		const offset = r % 2 ? w / 4 : 0;
		for (let c = 0; c < 3; c++) {
			const x = offset + (c * w) / 3;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x, y + h / 4);
			ctx.stroke();
		}
	}
	// pitting + tonal variation
	for (let i = 0; i < 900; i++) {
		const x = rand() * w;
		const y = rand() * h;
		const g = 150 + rand() * 70;
		ctx.fillStyle = `rgba(${g},${g - 16},${g - 46},${0.08 + rand() * 0.14})`;
		ctx.fillRect(x, y, 1.4 + rand() * 2.6, 1.4 + rand() * 2.6);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.anisotropy = 4;
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedLimestone = texture;
	return texture;
}

let cachedMortar: THREE.CanvasTexture | null = null;
/** Grey-beige lime mortar with embedded aggregate — the interior world. */
function getMortarTexture(): THREE.CanvasTexture {
	if (cachedMortar) return cachedMortar;
	const w = 256;
	const h = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('mortar texture: 2d context unavailable');
	ctx.fillStyle = '#8F887A';
	ctx.fillRect(0, 0, w, h);
	const rand = mulberry32(311);
	for (let i = 0; i < 800; i++) {
		const x = rand() * w;
		const y = rand() * h;
		const g = 118 + rand() * 64;
		ctx.fillStyle = `rgba(${g},${g - 4},${g - 16},${0.1 + rand() * 0.16})`;
		ctx.fillRect(x, y, 1.5 + rand() * 3, 1.5 + rand() * 3);
	}
	for (let i = 0; i < 40; i++) {
		const x = rand() * w;
		const y = rand() * h;
		const r = 4 + rand() * 11;
		const light = rand() > 0.4;
		ctx.fillStyle = light ? 'rgba(196,186,164,0.85)' : 'rgba(122,114,98,0.85)';
		ctx.beginPath();
		ctx.arc(x, y, r, 0, TWO_PI);
		ctx.fill();
		ctx.strokeStyle = 'rgba(70,64,52,0.5)';
		ctx.lineWidth = 1.6;
		ctx.stroke();
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.anisotropy = 4;
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedMortar = texture;
	return texture;
}

let cachedBronze: THREE.CanvasTexture | null = null;
/** Concentric brushed bronze for gear faces. */
function getBronzeTexture(): THREE.CanvasTexture {
	if (cachedBronze) return cachedBronze;
	const w = 256;
	const h = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('bronze texture: 2d context unavailable');
	ctx.fillStyle = '#A87F49';
	ctx.fillRect(0, 0, w, h);
	const rand = mulberry32(146);
	for (let i = 0; i < 260; i++) {
		const a = rand() * TWO_PI;
		const r0 = 8 + rand() * 110;
		ctx.strokeStyle = `rgba(${210 + rand() * 30},${160 + rand() * 40},${90 + rand() * 40},${0.1 + rand() * 0.2})`;
		ctx.lineWidth = 1 + rand() * 2.4;
		ctx.beginPath();
		ctx.arc(w / 2, h / 2, r0, a, a + 0.6 + rand() * 1.6);
		ctx.stroke();
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedBronze = texture;
	return texture;
}

// ---------------------------------------------------------------------------
// Shared geometry helpers
// ---------------------------------------------------------------------------

/** Jagged crack polyline across a surface (2D points in local XY). */
function buildCrack(seed: number, n: number, x0: number, x1: number, y0: number, amp: number) {
	const rand = mulberry32(seed);
	const pts: [number, number][] = [];
	for (let i = 0; i <= n; i++) {
		const f = i / n;
		pts.push([x0 + (x1 - x0) * f, y0 + (rand() - 0.5) * amp * (0.5 + Math.sin(f * Math.PI))]);
	}
	return pts;
}

interface GearProps {
	r: number;
	teeth: number;
	position: [number, number, number];
	spin: number;
	t: number;
	opacity?: number;
	zRot?: number;
}

/** Bronze gear — disk + rim teeth + hub + spokes, spinning at `spin` rad/s. */
const Gear: React.FC<GearProps> = ({r, teeth, position, spin, t, opacity = 1, zRot = 0}) => {
	const bronze = useMemo(() => getBronzeTexture(), []);
	const toothNodes = useMemo(
		() =>
			Array.from({length: teeth}, (_, i) => {
				const a = (i / teeth) * TWO_PI;
				return {a, x: Math.cos(a) * r * 0.97, y: Math.sin(a) * r * 0.97};
			}),
		[teeth, r]
	);
	return (
		<group position={position} rotation={[0, 0, zRot]}>
			<group rotation={[0, 0, t * spin]}>
				<mesh rotation={[Math.PI / 2, 0, 0]}>
					<cylinderGeometry args={[r * 0.84, r * 0.84, r * 0.2, 30]} />
					<meshStandardMaterial
						map={bronze}
						color="#C09258"
						metalness={0.72}
						roughness={0.34}
						emissive="#2A1B0A"
						emissiveIntensity={0.35}
						transparent={opacity < 1}
						opacity={opacity}
					/>
				</mesh>
				{toothNodes.map((n, i) => (
					<mesh key={i} position={[n.x, n.y, 0]} rotation={[0, 0, n.a]}>
						<boxGeometry args={[r * 0.2, r * 0.17, r * 0.2]} />
						<meshStandardMaterial
							color="#B8894E"
							metalness={0.7}
							roughness={0.38}
							emissive="#241706"
							emissiveIntensity={0.3}
							transparent={opacity < 1}
							opacity={opacity}
						/>
					</mesh>
				))}
				{/* spokes */}
				{[0, 1, 2, 3].map((i) => (
					<mesh key={`s${i}`} rotation={[0, 0, (i * Math.PI) / 4]}>
						<boxGeometry args={[r * 1.5, r * 0.1, r * 0.14]} />
						<meshStandardMaterial
							color="#9A7440"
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

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

/** S001 — macro Roman wall; a crack propagates, camera pushes into it. */
const WallCrackScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const limestone = useMemo(() => getLimestoneTexture(), []);
	const crackPts = useMemo(() => buildCrack(88, 9, -7.5, 7.5, 1.5, 1.7), []);
	const segments = useMemo(() => {
		const out: {x: number; y: number; len: number; rot: number; i: number}[] = [];
		for (let i = 0; i < crackPts.length - 1; i++) {
			const [x0, y0] = crackPts[i];
			const [x1, y1] = crackPts[i + 1];
			out.push({
				x: (x0 + x1) / 2,
				y: (y0 + y1) / 2,
				len: Math.hypot(x1 - x0, y1 - y0),
				rot: Math.atan2(y1 - y0, x1 - x0),
				i,
			});
		}
		return out;
	}, [crackPts]);
	const tipF = clamp(p * 1.5, 0, 1) * (segments.length - 1);
	const tipIdx = Math.floor(tipF);
	const tip = segments[Math.min(tipIdx, segments.length - 1)];
	return (
		<>
			<color attach="background" args={['#6E6248']} />
			<fog attach="fog" args={['#6E6248', 16, 46]} />
			<ambientLight intensity={0.6} color="#E8DCC2" />
			<hemisphereLight args={['#F2E6C8', '#3A3226', 0.7]} />
			<directionalLight position={[-9, 7, 8]} intensity={1.15} color="#FFEED0" />
			<directionalLight position={[7, 3, 6]} intensity={0.35} color="#BFD4E0" />
			{/* the wall */}
			<mesh position={[0, 1.4, 0]}>
				<planeGeometry args={[26, 15]} />
				<meshStandardMaterial map={limestone} color="#D8C8A0" roughness={0.96} />
			</mesh>
			{/* wall base shadow band */}
			<mesh position={[0, -5.4, 0.1]}>
				<planeGeometry args={[26, 3]} />
				<meshStandardMaterial color="#4A4234" roughness={1} />
			</mesh>
			{/* propagating crack */}
			{segments.map((s) => {
				const on = smoothstep(s.i / segments.length / 1.5, (s.i / segments.length) / 1.5 + 0.08, p);
				return (
					<mesh key={s.i} position={[s.x, 1.4 + s.y, 0.06]} rotation={[0, 0, s.rot]}>
						<boxGeometry args={[s.len + 0.1, 0.17 - s.i * 0.008, 0.05]} />
						<meshStandardMaterial color="#17130E" roughness={1} transparent opacity={on} />
					</mesh>
				);
			})}
			{/* crack-tip dust puffs */}
			{p < 0.75 && tip ? (
				<SoftSprite
					position={[tip.x, 1.4 + tip.y, 0.5]}
					scale={[1.6, 1.3, 1]}
					color="#CBBE9E"
					opacity={0.5 * (1 - Math.abs(p - tip.i / segments.length / 1.5) * 4)}
				/>
			) : null}
			<SoftSprite position={[-6, 4.6, 1.2]} scale={[6, 4, 1]} color="#FFF2D6" opacity={0.16} />
			<DustMotes t={t} count={30} span={[18, 9, 6]} centre={[0, 1.6, 2.5]} size={0.05} color="#EFE4C8" opacity={0.4} drift={0.5} />
		</>
	);
};

/** S002 — inside the concrete: aggregate stones, pores, white glints ahead. */
const ConcreteMacroScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const mortar = useMemo(() => getMortarTexture(), []);
	const stones = useMemo(() => {
		const rand = mulberry32(412);
		return Array.from({length: 15}, (_, i) => ({
			id: i,
			pos: [(rand() - 0.5) * 15, 0.4 + rand() * 3.2, -1 - rand() * 22] as [number, number, number],
			s: 0.42 + rand() * 0.6,
			rot: [rand() * TWO_PI, rand() * TWO_PI, rand() * TWO_PI] as [number, number, number],
			tone: 0.8 + rand() * 0.5,
		}));
	}, []);
	const glints = useMemo(() => {
		const rand = mulberry32(97);
		return Array.from({length: 11}, (_, i) => ({
			id: i,
			pos: [(rand() - 0.5) * 12, 0.6 + rand() * 3, 4 - rand() * 20] as [number, number, number],
			ph: rand() * TWO_PI,
		}));
	}, []);
	return (
		<>
			<color attach="background" args={['#211D18']} />
			<fog attach="fog" args={['#2A251F', 7, 34]} />
			<ambientLight intensity={0.62} color="#D8CDB8" />
			{/* warm light ahead — the way through */}
			<pointLight position={[0, 1.8, -13]} intensity={30} distance={26} decay={1.6} color="#FFDFA8" />
			<pointLight position={[-2.5, 3.2, 0.5]} intensity={28} distance={22} decay={1.5} color="#FFE8C4" />
			{/* mortar shell: floor, ceiling, back */}
			<mesh position={[0, -0.5, -6]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[30, 40]} />
				<meshStandardMaterial map={mortar} color="#8A8374" roughness={1} />
			</mesh>
			<mesh position={[0, 5.2, -6]} rotation={[Math.PI / 2, 0, 0]}>
				<planeGeometry args={[30, 40]} />
				<meshStandardMaterial map={mortar} color="#7E7768" roughness={1} />
			</mesh>
			<mesh position={[0, 2.3, -22]}>
				<planeGeometry args={[30, 12]} />
				<meshStandardMaterial map={mortar} color="#948C7C" roughness={1} />
			</mesh>
			{/* aggregate stones */}
			{stones.map((s) => (
				<mesh key={s.id} position={s.pos} rotation={s.rot} scale={s.s}>
					<icosahedronGeometry args={[1, 1]} />
					<meshStandardMaterial
						map={mortar}
						color={`rgb(${Math.round(158 * s.tone)},${Math.round(148 * s.tone)},${Math.round(130 * s.tone)})`}
						roughness={0.95}
					/>
				</mesh>
			))}
			{/* white lime-clast glints */}
			{glints.map((g) => (
				<mesh key={g.id} position={g.pos}>
					<sphereGeometry args={[0.14, 12, 10]} />
					<meshStandardMaterial
						color="#FFFDF2"
						emissive="#FFF6DC"
						emissiveIntensity={0.8 + 0.6 * Math.sin(t * 2.4 + g.ph)}
						roughness={0.5}
					/>
				</mesh>
			))}
			<SoftSprite position={[0, 1.8, -12]} scale={[9, 7, 1]} color="#FFE9BE" opacity={0.4} />
			<DustMotes t={t} count={34} span={[14, 5, 26]} centre={[0, 2, -6]} size={0.045} color="#EFE0C0" opacity={0.42} drift={0.7} />
		</>
	);
};

/** S003 — microscopic field: white lime clasts in the mortar; lateral tracking. */
const LimeClastsScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const mortar = useMemo(() => getMortarTexture(), []);
	const clasts = useMemo(() => {
		const rand = mulberry32(505);
		return Array.from({length: 14}, (_, i) => ({
			id: i,
			pos: [(rand() - 0.5) * 17, 0.16 + rand() * 0.2, (rand() - 0.5) * 8] as [number, number, number],
			r: 0.24 + rand() * 0.34,
			ph: rand() * TWO_PI,
			hero: false as boolean,
		}));
	}, []);
	const hero = {pos: [0, 0.42, 0.6] as [number, number, number], r: 0.62};
	return (
		<>
			<color attach="background" args={['#4E483F']} />
			<fog attach="fog" args={['#575046', 10, 34]} />
			<ambientLight intensity={0.62} color="#E4DAC4" />
			<hemisphereLight args={['#F0E6CE', '#2E2A24', 0.8]} />
			<directionalLight position={[4, 9, 6]} intensity={1.0} color="#FFF4DC" />
			{/* mortar ground */}
			<mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[44, 26]} />
				<meshStandardMaterial map={mortar} color="#9A9384" roughness={1} />
			</mesh>
			{/* scattered grey stones for depth */}
			{[[-6.5, -3], [5.4, -3.6], [-3.4, 3.4], [7.6, 2.6]].map(([x, z], i) => (
				<mesh key={i} position={[x, 0.3, z]} rotation={[0.4, i, 0.2]} scale={0.9}>
					<icosahedronGeometry args={[1, 1]} />
					<meshStandardMaterial map={mortar} color="#8E8674" roughness={1} />
				</mesh>
			))}
			{/* lime clasts */}
			{clasts.map((c) => (
				<mesh key={c.id} position={c.pos}>
					<sphereGeometry args={[c.r, 16, 14]} />
					<meshStandardMaterial
						color="#F6F2E4"
						emissive="#FFFDF2"
						emissiveIntensity={0.3 + 0.22 * Math.sin(t * 1.8 + c.ph)}
						roughness={0.55}
					/>
				</mesh>
			))}
			{/* hero clast with pulse ring */}
			<mesh position={hero.pos}>
				<sphereGeometry args={[hero.r, 20, 16]} />
				<meshStandardMaterial color="#FFFCF0" emissive="#FFFBE8" emissiveIntensity={0.55} roughness={0.5} />
			</mesh>
			<mesh position={[hero.pos[0], 0.05, hero.pos[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={1.3 + 0.35 * Math.sin(t * 2.2)}>
				<ringGeometry args={[0.9, 1.0, 64]} />
				<meshBasicMaterial color="#FFF6D8" transparent opacity={0.45 + 0.3 * Math.sin(t * 2.2)} side={THREE.DoubleSide} depthWrite={false} />
			</mesh>
			<pointLight position={[0, 2.2, 1.6]} intensity={9} distance={8} decay={1.7} color="#FFF2D0" />
			<DustMotes t={t} count={24} span={[20, 5, 10]} centre={[0, 1.6, 0]} size={0.04} color="#F2EAD2" opacity={0.4} drift={0.5} />
		</>
	);
};

/** S004 — hot mixing: quicklime, ash and water react in the vessel; orbiting close-up. */
const MixingVesselScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const chunks = useMemo(() => {
		const rand = mulberry32(606);
		return Array.from({length: 7}, (_, i) => ({
			id: i,
			pos: [(rand() - 0.5) * 1.7, 1.35 + rand() * 0.7, (rand() - 0.5) * 1.7] as [number, number, number],
			rot: [rand() * TWO_PI, rand() * TWO_PI, rand() * TWO_PI] as [number, number, number],
			s: 0.26 + rand() * 0.24,
		}));
	}, []);
	const bubbles = useMemo(
		() => Array.from({length: 9}, (_, i) => ({id: i, ph: i / 9, x: (mulberry32(i * 13 + 1)() - 0.5) * 1.6, z: (mulberry32(i * 7 + 3)() - 0.5) * 1.6})),
		[]
	);
	const waterOn = smoothstep(0.1, 0.2, p) * (1 - smoothstep(0.5, 0.62, p));
	const heat = smoothstep(0.3, 0.75, p);
	return (
		<>
			<color attach="background" args={['#241F1A']} />
			<fog attach="fog" args={['#2A241E', 12, 40]} />
			<ambientLight intensity={0.5} color="#E0D4BC" />
			<hemisphereLight args={['#EEDFC4', '#26201A', 0.7]} />
			<directionalLight position={[6, 10, 6]} intensity={0.9} color="#FFEED2" />
			{/* reaction glow inside the vessel */}
			<pointLight position={[0, 1.9, 0]} intensity={8 + heat * 30} distance={16} decay={1.6} color="#FFB45C" />
			<GroundGlow position={[0, 0.03, 0]} scale={9} color="#FFC070" opacity={0.3 + heat * 0.35} />
			{/* work table */}
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<circleGeometry args={[9, 40]} />
				<meshStandardMaterial color="#4A3B2C" roughness={0.95} />
			</mesh>
			{/* vessel */}
			<mesh position={[0, 1.0, 0]}>
				<cylinderGeometry args={[2.0, 1.6, 2.4, 34, 1, true]} />
				<meshStandardMaterial color="#9A5B3E" roughness={0.8} side={THREE.DoubleSide} />
			</mesh>
			<mesh position={[0, 2.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
				<torusGeometry args={[2.0, 0.16, 10, 40]} />
				<meshStandardMaterial color="#7E4830" roughness={0.75} />
			</mesh>
			<mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<circleGeometry args={[1.62, 34]} />
				<meshStandardMaterial color="#5E3826" roughness={0.9} />
			</mesh>
			{/* quicklime chunks + ash mound */}
			{chunks.map((c) => (
				<mesh key={c.id} position={c.pos} rotation={c.rot} scale={c.s}>
					<boxGeometry args={[1, 1, 1]} />
					<meshStandardMaterial color="#F0EBDC" roughness={0.85} emissive="#FFF8E4" emissiveIntensity={0.12 + heat * 0.3} />
				</mesh>
			))}
			<mesh position={[0, 1.15, 0]}>
				<coneGeometry args={[1.3, 1.1, 26]} />
				<meshStandardMaterial color="#7E7A70" roughness={1} />
			</mesh>
			{/* water stream */}
			{waterOn > 0.02 ? (
				<mesh position={[Math.sin(t * 5) * 0.06, 3.6, 0.2]}>
					<cylinderGeometry args={[0.16, 0.22, 3.0, 12]} />
					<meshStandardMaterial
						color="#8FD4E8"
						emissive="#5FA8C0"
						emissiveIntensity={0.4}
						transparent
						opacity={0.75 * waterOn}
						roughness={0.3}
					/>
				</mesh>
			) : null}
			{/* bubbles when reacting */}
			{heat > 0.05
				? bubbles.map((b) => {
						const f = (t * 0.7 + b.ph) % 1;
						return (
							<mesh key={b.id} position={[b.x, 1.5 + f * 1.1, b.z]} scale={(1 - f) * 0.16 + 0.05}>
								<sphereGeometry args={[1, 10, 8]} />
								<meshStandardMaterial
									color="#E8F4F8"
									emissive="#C8ECF4"
									emissiveIntensity={0.5}
									transparent
									opacity={0.8 * heat}
								/>
							</mesh>
						);
				  })
				: null}
			{/* steam + heat shimmer */}
			{[0, 1, 2].map((i) => {
				const f = ((t * 0.45 + i * 0.34) % 1);
				return (
					<SoftSprite
						key={i}
						position={[Math.sin(t * 0.8 + i * 2) * 0.7, 2.6 + f * 2.6, Math.cos(t * 0.6 + i) * 0.5]}
						scale={[2.2 + f * 1.6, 1.9 + f * 1.5, 1]}
						color="#EDE4D2"
						opacity={0.4 * heat * (1 - f)}
					/>
				);
			})}
			<SoftSprite position={[0, 3.2, 0]} scale={[7, 5, 1]} color="#FFD9A0" opacity={0.22 * heat} />
			<DustMotes t={t} count={22} span={[12, 6, 10]} centre={[0, 2.4, 0]} size={0.045} color="#EFE2C6" opacity={0.38} drift={0.6} />
		</>
	);
};

/** S005 — water enters the crack; fragments dissolve; calcium wisps move through. */
const WaterCrackScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const mortar = useMemo(() => getMortarTexture(), []);
	const crackPts = useMemo(() => buildCrack(173, 8, 3.6, -3.6, 1.2, 2.4), []);
	const segments = useMemo(() => {
		const out: {x: number; y: number; len: number; rot: number}[] = [];
		for (let i = 0; i < crackPts.length - 1; i++) {
			const [x0, y0] = crackPts[i];
			const [x1, y1] = crackPts[i + 1];
			out.push({x: (x0 + x1) / 2, y: (y0 + y1) / 2, len: Math.hypot(x1 - x0, y1 - y0), rot: Math.atan2(y1 - y0, x1 - x0)});
		}
		return out;
	}, [crackPts]);
	const fragments = useMemo(() => {
		const rand = mulberry32(232);
		return Array.from({length: 9}, (_, i) => ({
			id: i,
			pos: [(rand() - 0.5) * 2.4, 3.4 - i * 0.75, 0.35 + rand() * 0.4] as [number, number, number],
			s: 0.18 + rand() * 0.16,
			ph: i / 9,
		}));
	}, []);
	return (
		<>
			<color attach="background" args={['#232C33']} />
			<fog attach="fog" args={['#2E3941', 13, 36]} />
			<ambientLight intensity={0.66} color="#C8D8E2" />
			<hemisphereLight args={['#D8ECF4', '#1E242A', 0.75]} />
			<directionalLight position={[2, 10, 6]} intensity={1.1} color="#DFF0F8" />
			<pointLight position={[0, 1.4, 2.4]} intensity={14} distance={12} decay={1.7} color="#9FD8EC" />
			{/* back wall with crack */}
			<mesh position={[0, 1.4, -0.6]}>
				<planeGeometry args={[22, 14]} />
				<meshStandardMaterial map={mortar} color="#B4BEC4" roughness={1} />
			</mesh>
			{segments.map((s, i) => (
				<mesh key={i} position={[s.x, 1.4 + s.y, -0.52]} rotation={[0, 0, s.rot]}>
					<boxGeometry args={[s.len + 0.1, 0.3, 0.05]} />
					<meshStandardMaterial color="#0E1317" roughness={1} />
				</mesh>
			))}
			{/* water ribbon flowing down the crack */}
			{segments.map((s, i) => {
				const flow = (t * 1.4 + i * 0.18) % 1;
				return (
					<SoftSprite
						key={`w${i}`}
						position={[s.x, 1.4 + s.y, -0.3]}
						scale={[1.5, 0.8, 1]}
						color="#8FD8EE"
						opacity={0.55 * (0.4 + 0.6 * Math.sin(flow * Math.PI))}
					/>
				);
			})}
			<mesh position={[0, 1.4, -0.42]} rotation={[0, 0, Math.PI / 2 - 0.32]}>
				<boxGeometry args={[5.8, 0.18, 0.04]} />
				<meshStandardMaterial color="#7CC4DE" emissive="#4E9CB8" emissiveIntensity={0.7} transparent opacity={0.62} />
			</mesh>
			{/* dissolving fragments */}
			{fragments.map((f) => {
				const dissolve = smoothstep(f.ph * 0.7, f.ph * 0.7 + 0.3, p);
				const s = f.s * (1 - dissolve * 0.92);
				return (
					<mesh key={f.id} position={f.pos} scale={Math.max(s, 0.02)} rotation={[f.id, f.id * 0.7, 0]}>
						<boxGeometry args={[1, 1, 1]} />
						<meshStandardMaterial color="#F4F0E2" transparent opacity={1 - dissolve * 0.75} roughness={0.7} />
					</mesh>
				);
			})}
			{/* calcium wisps drifting through the opening */}
			{[0, 1, 2].map((i) => {
				const f = ((t * 0.3 + i * 0.33) % 1);
				return (
					<SoftSprite
						key={`c${i}`}
						position={[Math.sin(t * 0.7 + i * 2.2) * 1.2, 0.6 + f * 3.4, 0.9]}
						scale={[1.9, 1.5, 1]}
						color="#E8F2F6"
						opacity={0.4 * (1 - Math.abs(f - 0.5) * 1.6) * smoothstep(0.15, 0.4, p)}
					/>
				);
			})}
			<DustMotes t={t} count={26} span={[14, 8, 5]} centre={[0, 1.6, 1]} size={0.04} color="#D8E8F0" opacity={0.4} drift={0.8} />
		</>
	);
};

/** S006 — minerals grow and fill the crack; macro pullback as warmth returns. */
const MineralRepairScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const mortar = useMemo(() => getMortarTexture(), []);
	const crackPts = useMemo(() => buildCrack(173, 8, 3.6, -3.6, 1.2, 2.4), []);
	const segments = useMemo(() => {
		const out: {x: number; y: number; len: number; rot: number}[] = [];
		for (let i = 0; i < crackPts.length - 1; i++) {
			const [x0, y0] = crackPts[i];
			const [x1, y1] = crackPts[i + 1];
			out.push({x: (x0 + x1) / 2, y: (y0 + y1) / 2, len: Math.hypot(x1 - x0, y1 - y0), rot: Math.atan2(y1 - y0, x1 - x0)});
		}
		return out;
	}, [crackPts]);
	const crystals = useMemo(() => {
		const rand = mulberry32(414);
		return Array.from({length: 26}, (_, i) => {
			const seg = segments[i % segments.length];
			return {
				id: i,
				pos: [seg.x + (rand() - 0.5) * 0.8, 1.4 + seg.y + (rand() - 0.5) * 0.7, -0.3 + rand() * 0.5] as [number, number, number],
				s: 0.16 + rand() * 0.3,
				rot: [rand() * TWO_PI, rand() * TWO_PI, rand() * TWO_PI] as [number, number, number],
				stagger: (i / 26) * 0.7,
			};
		});
	}, [segments]);
	const heal = smoothstep(0.1, 0.85, p);
	return (
		<>
			<color attach="background" args={['#2C2A24']} />
			<fog attach="fog" args={['#34322A', 11, 34]} />
			<ambientLight intensity={0.5 + heal * 0.3} color="#E4DAC4" />
			<hemisphereLight args={['#F2E8D0', '#26241E', 0.7 + heal * 0.3]} />
			<directionalLight position={[-6, 8, 7]} intensity={0.7 + heal * 0.9} color="#FFEED0" />
			<pointLight position={[0, 1.6, 2.6]} intensity={10 + heal * 14} distance={14} decay={1.6} color="#FFF0CC" />
			{/* wall with the open crack */}
			<mesh position={[0, 1.4, -0.6]}>
				<planeGeometry args={[22, 14]} />
				<meshStandardMaterial map={mortar} color="#948D7C" roughness={1} />
			</mesh>
			{segments.map((s, i) => (
				<mesh key={i} position={[s.x, 1.4 + s.y, -0.52]} rotation={[0, 0, s.rot]}>
					<boxGeometry args={[s.len + 0.1, 0.3 - heal * 0.16, 0.05]} />
					<meshStandardMaterial color="#14120E" roughness={1} transparent opacity={1 - heal * 0.45} />
				</mesh>
			))}
			{/* growing mineral crystals along the crack */}
			{crystals.map((c) => {
				const g = smoothstep(c.stagger, c.stagger + 0.3, heal);
				return (
					<mesh key={c.id} position={c.pos} rotation={c.rot} scale={c.s * g}>
						<octahedronGeometry args={[1, 0]} />
						<meshStandardMaterial
							color="#F2F6EC"
							emissive="#E8F4DC"
							emissiveIntensity={0.35 + 0.3 * Math.sin(t * 2.6 + c.id)}
							roughness={0.4}
							transparent
							opacity={g}
						/>
					</mesh>
				);
			})}
			{/* sparkle pops */}
			{crystals.slice(0, 10).map((c) => {
				const g = smoothstep(c.stagger, c.stagger + 0.3, heal);
				const tw = Math.max(0, Math.sin(t * 3 + c.id * 1.7));
				return (
					<SoftSprite
						key={`s${c.id}`}
						position={c.pos}
						scale={[0.9, 0.9, 1]}
						color="#FFFCE8"
						opacity={g * tw * 0.65}
					/>
				);
			})}
			<SoftSprite position={[-4, 4.4, 1.4]} scale={[7, 5, 1]} color="#FFEFC8" opacity={0.18 + heal * 0.16} />
			<DustMotes t={t} count={26} span={[16, 8, 5]} centre={[0, 1.8, 1]} size={0.045} color="#EFE6CC" opacity={0.4} drift={0.6} />
		</>
	);
};

/** S007 — before/after: cracked panel vs healed panel; macro pullback. */
const RepairCompareScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const limestone = useMemo(() => getLimestoneTexture(), []);
	const crackL = useMemo(() => buildCrack(51, 7, -0.4, 1.8, 0, 1.2), []);
	const segs = useMemo(() => {
		const out: {x: number; y: number; len: number; rot: number}[] = [];
		for (let i = 0; i < crackL.length - 1; i++) {
			const [x0, y0] = crackL[i];
			const [x1, y1] = crackL[i + 1];
			out.push({x: (x0 + x1) / 2, y: (y0 + y1) / 2, len: Math.hypot(x1 - x0, y1 - y0), rot: Math.atan2(y1 - y0, x1 - x0)});
		}
		return out;
	}, [crackL]);
	const revealBoth = smoothstep(0.3, 0.6, p);
	return (
		<>
			<color attach="background" args={['#39332A']} />
			<fog attach="fog" args={['#403A30', 16, 44]} />
			<ambientLight intensity={0.62} color="#E8DDC6" />
			<hemisphereLight args={['#F4EACD', '#2A261F', 0.85]} />
			<directionalLight position={[7, 9, 8]} intensity={1.05} color="#FFF2D8" />
			{/* cracked panel (before) */}
			<group position={[-3.6, 1.5, 0]}>
				<mesh>
					<planeGeometry args={[6.2, 8.4]} />
					<meshStandardMaterial map={limestone} color="#A89A7C" roughness={1} />
				</mesh>
				{segs.map((s, i) => (
					<mesh key={i} position={[s.x, s.y, 0.05]} rotation={[0, 0, s.rot]}>
						<boxGeometry args={[s.len + 0.08, 0.2, 0.05]} />
						<meshStandardMaterial color="#15120D" roughness={1} />
					</mesh>
				))}
			</group>
			{/* healed panel (after) */}
			<group position={[3.6, 1.5, 0]}>
				<mesh>
					<planeGeometry args={[6.2, 8.4]} />
					<meshStandardMaterial map={limestone} color="#DCCCA4" roughness={0.95} />
				</mesh>
				{segs.map((s, i) => (
					<group key={i}>
						<mesh position={[s.x, s.y, 0.05]} rotation={[0, 0, s.rot]}>
							<boxGeometry args={[s.len + 0.08, 0.2, 0.05]} />
							<meshStandardMaterial color="#8A8474" roughness={0.9} />
						</mesh>
						{[0, 1].map((k) => (
							<mesh
								key={k}
								position={[s.x + (k - 0.5) * s.len * 0.5, s.y + (k === 0 ? 0.14 : -0.14), 0.14]}
								rotation={[0.4, 0, s.rot + k]}
								scale={0.22}
							>
								<octahedronGeometry args={[1, 0]} />
								<meshStandardMaterial color="#F6F8EE" emissive="#EAF4DE" emissiveIntensity={0.5} roughness={0.4} />
							</mesh>
						))}
					</group>
				))}
			</group>
			{/* divider glow */}
			<mesh position={[0, 1.5, 0.2]}>
				<planeGeometry args={[0.1, 8.6]} />
				<meshBasicMaterial color="#FFE9B8" transparent opacity={0.5 + 0.3 * Math.sin(t * 2)} />
			</mesh>
			{/* sheen sweeping across both panels */}
			<SoftSprite
				position={[-6 + ((t * 1.6) % 1) * 12, 2.4, 1.6]}
				scale={[3.4, 7, 1]}
				color="#FFF4DC"
				opacity={0.24}
			/>
			<GroundGlow position={[0, 0.04, 2.4]} scale={14} color="#FFDCA0" opacity={0.3} />
			<mesh position={[0, -2.8, 2]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[40, 24]} />
				<meshStandardMaterial color="#453E33" roughness={1} />
			</mesh>
			<DustMotes t={t} count={28} span={[22, 10, 6]} centre={[0, 2, 3]} size={0.05} color="#EFE4C8" opacity={0.4} drift={0.5} />
			{revealBoth < 0.02 ? null : null}
		</>
	);
};

/** S008 — research samples under a scanning light; lateral drift. */
const SamplesStudyScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const mortar = useMemo(() => getMortarTexture(), []);
	const clasts = useMemo(() => {
		const rand = mulberry32(808);
		return Array.from({length: 7}, (_, i) => ({
			id: i,
			pos: [2.4 + (rand() - 0.5) * 0.8, 0.7 + rand() * 1.4, 0.55 + rand() * 0.12] as [number, number, number],
			r: 0.09 + rand() * 0.07,
		}));
	}, []);
	const scanX = Math.sin(t * 0.7) * 4.2;
	return (
		<>
			<color attach="background" args={['#1D1B18']} />
			<GradientBackdrop top="#2E2A24" bottom="#14120F" />
			<fog attach="fog" args={['#221F1B', 14, 40]} />
			<ambientLight intensity={0.72} color="#DAD0BC" />
			<hemisphereLight args={['#E8DCC2', '#17150F', 0.85]} />
			<directionalLight position={[-5, 9, 7]} intensity={1.7} color="#EFE2C8" />
			{/* lab bench */}
			<mesh position={[0, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[34, 20]} />
				<meshStandardMaterial color="#312B24" roughness={0.95} />
			</mesh>
			{/* three core samples */}
			{[
				{x: -2.7, tint: '#8E8778', h: 2.5},
				{x: 0, tint: '#A29A88', h: 2.9},
				{x: 2.7, tint: '#968F80', h: 2.3},
			].map((s, i) => (
				<group key={i} position={[s.x, s.h / 2, 0]}>
					<mesh>
						<cylinderGeometry args={[0.72, 0.72, s.h, 30]} />
						<meshStandardMaterial map={mortar} color={s.tint} roughness={1} />
					</mesh>
					<mesh position={[0, s.h / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
						<circleGeometry args={[0.72, 30]} />
						<meshStandardMaterial map={mortar} color="#B4AC98" roughness={1} />
					</mesh>
					{/* dark crack on sample 1 */}
					{i === 0 ? (
						<mesh position={[0.1, 0.2, 0.71]} rotation={[0, 0, 0.5]}>
							<boxGeometry args={[0.1, 1.9, 0.04]} />
							<meshStandardMaterial color="#14110D" roughness={1} />
						</mesh>
					) : null}
				</group>
			))}
			{/* lime clasts visible on sample 2 */}
			{clasts.map((c) => (
				<mesh key={c.id} position={c.pos}>
					<sphereGeometry args={[c.r, 12, 10]} />
					<meshStandardMaterial color="#F8F4E6" emissive="#FFFDF0" emissiveIntensity={0.35} roughness={0.5} />
				</mesh>
			))}
			{/* scanning light bar */}
			<mesh position={[scanX, 3.8, 0.4]} rotation={[0, 0, 0.12]}>
				<boxGeometry args={[0.5, 0.16, 3.4]} />
				<meshStandardMaterial color="#DCEAF2" emissive="#C8E4F2" emissiveIntensity={3} toneMapped={false} />
			</mesh>
			<pointLight position={[scanX, 3.4, 1.2]} intensity={30} distance={16} decay={1.6} color="#D8ECF8" />
			<SoftSprite position={[scanX, 2.6, 1.4]} scale={[4.6, 4, 1]} color="#D8ECF8" opacity={0.22} />
			{/* backdrop silhouettes */}
			<mesh position={[0, 3.4, -9]}>
				<boxGeometry args={[26, 7, 0.5]} />
				<meshStandardMaterial color="#26221C" roughness={1} />
			</mesh>
			<GroundGlow position={[0, 0.04, 3]} scale={16} color="#C9B892" opacity={0.18} />
			<DustMotes t={t} count={26} span={[20, 8, 8]} centre={[0, 2.4, 1]} size={0.045} color="#E8DCC0" opacity={0.4} drift={0.55} />
		</>
	);
};

/** S009 — concrete particles morph into bronze gears; the Antikythera reveal. */
const GearMorphScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const chunks = useMemo(() => {
		const rand = mulberry32(199);
		return Array.from({length: 14}, (_, i) => ({
			id: i,
			pos: [(rand() - 0.5) * 9, 0.6 + rand() * 3.6, (rand() - 0.5) * 5] as [number, number, number],
			rot: [rand() * TWO_PI, rand() * TWO_PI, rand() * TWO_PI] as [number, number, number],
			s: 0.24 + rand() * 0.4,
			ph: rand(),
		}));
	}, []);
	const morph = smoothstep(0.18, 0.5, p);
	const assembly = smoothstep(0.4, 0.75, p);
	return (
		<>
			<color attach="background" args={['#191410']} />
			<GradientBackdrop top="#2C2318" bottom="#100C08" />
			<fog attach="fog" args={['#1E1812', 14, 44]} />
			<ambientLight intensity={0.5} color="#E2D2B4" />
			<hemisphereLight args={['#EEDFC0', '#141009', 0.65]} />
			<directionalLight position={[6, 9, 8]} intensity={0.9} color="#FFE8C0" />
			<pointLight position={[0, 2.2, 5]} intensity={22} distance={22} decay={1.6} color="#FFC888" />
			<pointLight position={[-5, 3, -2]} intensity={12} distance={16} decay={1.7} color="#C99A5B" />
			{/* concrete chunks fading as bronze emerges */}
			{chunks.map((c) => (
				<mesh
					key={c.id}
					position={c.pos}
					rotation={[c.rot[0] + t * 0.3, c.rot[1] + t * 0.2, c.rot[2]]}
					scale={c.s * (1 - morph * 0.9)}
				>
					<icosahedronGeometry args={[1, 0]} />
					<meshStandardMaterial
						color="#8F887A"
						roughness={1}
						transparent
						opacity={1 - morph * 0.95}
					/>
				</mesh>
			))}
			{/* gear assembly */}
			<Gear r={2.1} teeth={22} position={[0, 2.2, 0]} spin={0.35} t={t} opacity={morph} />
			<Gear r={1.25} teeth={16} position={[2.7, 3.6, 0.4]} spin={-0.58} t={t} opacity={morph} />
			<Gear r={0.95} teeth={13} position={[-2.5, 3.4, 0.3]} spin={-0.74} t={t} opacity={morph} />
			<Gear r={0.8} teeth={12} position={[2.2, 0.9, 0.5]} spin={-0.9} t={t} opacity={morph} />
			<Gear r={0.62} teeth={10} position={[-2.1, 1.1, 0.4]} spin={1.1} t={t} opacity={morph} />
			{/* astronomical ring + pointer */}
			<group position={[0, 2.2, -0.5]} rotation={[0, 0, t * 0.08]}>
				<mesh>
					<torusGeometry args={[3.7, 0.09, 10, 70]} />
					<meshStandardMaterial
						color="#C99A5B"
						metalness={0.7}
						roughness={0.35}
						emissive="#2E1E0A"
						emissiveIntensity={0.4}
						transparent
						opacity={assembly}
					/>
				</mesh>
				{Array.from({length: 24}, (_, i) => {
					const a = (i / 24) * TWO_PI;
					return (
						<mesh key={i} position={[Math.cos(a) * 3.7, Math.sin(a) * 3.7, 0]} rotation={[0, 0, a]}>
							<boxGeometry args={[0.22, 0.07, 0.07]} />
							<meshStandardMaterial
								color="#D8AA6A"
								metalness={0.65}
								roughness={0.4}
								transparent
								opacity={assembly}
							/>
						</mesh>
					);
				})}
			</group>
			<SoftSprite position={[0, 2.4, -3]} scale={[13, 11, 1]} color="#E8B878" opacity={0.3 * assembly} />
			<GroundGlow position={[0, 0.05, 1.5]} scale={16} color="#D8A15A" opacity={0.32 * assembly} />
			<mesh position={[0, -0.05, 1]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[44, 26]} />
				<meshStandardMaterial color="#2A231B" roughness={1} />
			</mesh>
			<DustMotes t={t} count={30} span={[20, 10, 8]} centre={[0, 2.4, 1]} size={0.05} color="#EEDCB8" opacity={0.42} drift={0.6} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rig
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: RomanSceneMode}> = ({p, mode}) => {
	const {camera} = useThreeCamera();
	useFrame(() => {
		const e = ease(p);
		if (mode === 'wall_crack') {
			// extreme macro push-in toward the crack
			camera.position.set(0.4 - e * 0.3, 1.6 - e * 0.2, 8.5 - e * 6.2);
			camera.lookAt(0.2, 1.45, 0);
		} else if (mode === 'concrete_macro') {
			// glide forward through the aggregate world
			camera.position.set(Math.sin(p * 2.4) * 0.5, 1.9 + Math.sin(p * Math.PI) * 0.2, 7.5 - e * 11);
			camera.lookAt(Math.sin(p * 2.4 + 0.5) * 0.6, 1.7, -14);
		} else if (mode === 'lime_clasts') {
			// microscopic lateral tracking shot
			camera.position.set(-4.5 + e * 9, 2.5, 6.4);
			camera.lookAt(-4.5 + e * 9, 0.4, 0);
		} else if (mode === 'mixing_vessel') {
			// rotating close-up orbit
			const a = -0.5 + e * 2.0;
			camera.position.set(Math.sin(a) * 8.6, 3.4 - e * 0.6, Math.cos(a) * 8.6);
			camera.lookAt(0, 1.75, 0);
		} else if (mode === 'water_crack') {
			// follow the water down into the crack
			camera.position.set(0.5 - e * 0.4, 4.4 - e * 1.8, 13.5 - e * 2.5);
			camera.lookAt(0, 2.6 - e * 0.8, -0.4);
		} else if (mode === 'mineral_repair') {
			// macro pullback as the crack heals
			camera.position.set(Math.sin(p * 1.2) * 0.3, 1.9 + e * 0.5, 6.0 + e * 6.5);
			camera.lookAt(0, 1.9, -0.4);
		} else if (mode === 'repair_compare') {
			// truck right: cracked panel -> seam -> healed panel (portrait can't hold both wide)
			camera.position.set(-3.6 + e * 7.2, 2.0, 7.5);
			camera.lookAt(-3.6 + e * 7.2, 1.6, 0);
		} else if (mode === 'samples_study') {
			// lateral drift across the samples
			camera.position.set(-3.2 + e * 6.4, 2.5, 9.6);
			camera.lookAt(-3.2 + e * 6.4, 1.2, 0);
		} else {
			// gear_morph — macro pullback with a slight orbit
			const a = 0.3 - e * 0.55;
			camera.position.set(Math.sin(a) * (3.6 + e * 5.4), 2.0 + e * 0.9, Math.cos(a) * (3.6 + e * 5.4));
			camera.lookAt(0, 2.1, 0);
		}
	});
	return null;
};

// The rig needs useThree's camera; small wrapper to keep imports tidy.
import {useThree} from '@react-three/fiber';
const useThreeCamera = () => useThree();

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const RomanScene3D: React.FC<RomanScene3DProps> = (props) => {
	const {p, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: RomanSceneMode = props.sceneMode ?? 'wall_crack';
	const bg =
		mode === 'wall_crack'
			? '#6E6248'
			: mode === 'concrete_macro'
			? '#211D18'
			: mode === 'lime_clasts'
			? '#4E483F'
			: mode === 'mixing_vessel'
			? '#241F1A'
			: mode === 'water_crack'
			? '#232C33'
			: mode === 'mineral_repair'
			? '#2C2A24'
			: mode === 'repair_compare'
			? '#39332A'
			: mode === 'samples_study'
			? '#1D1B18'
			: '#191410';
	const labelOn =
		mode === 'lime_clasts' ? clamp((p - 0.28) / 0.16, 0, 1) * clamp((0.9 - p) / 0.14, 0, 1) : 0;
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.06)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 2, 9], fov: 50, near: 0.1, far: 400}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				{mode === 'wall_crack' ? <WallCrackScene p={p} t={t} /> : null}
				{mode === 'concrete_macro' ? <ConcreteMacroScene p={p} t={t} /> : null}
				{mode === 'lime_clasts' ? <LimeClastsScene p={p} t={t} /> : null}
				{mode === 'mixing_vessel' ? <MixingVesselScene p={p} t={t} /> : null}
				{mode === 'water_crack' ? <WaterCrackScene p={p} t={t} /> : null}
				{mode === 'mineral_repair' ? <MineralRepairScene p={p} t={t} /> : null}
				{mode === 'repair_compare' ? <RepairCompareScene p={p} t={t} /> : null}
				{mode === 'samples_study' ? <SamplesStudyScene p={p} t={t} /> : null}
				{mode === 'gear_morph' ? <GearMorphScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			{labelOn > 0.01 ? (
				<div
					style={{
						position: 'absolute',
						top: '13%',
						left: 0,
						right: 0,
						textAlign: 'center',
						fontFamily: 'Georgia, "Times New Roman", serif',
						fontSize: 54,
						letterSpacing: 10,
						color: '#FFFDF2',
						textShadow: '0 2px 22px rgba(0,0,0,0.75)',
						opacity: labelOn,
						pointerEvents: 'none',
					}}
				>
					LIME CLASTS
				</div>
			) : null}
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#C99A5B" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
