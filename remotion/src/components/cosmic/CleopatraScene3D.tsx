import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {SpaceBackdrop} from './CosmicScene3D';
import {BokehField, DustMotes, SoftSprite, easeInOut, TWO_PI} from './AtmosphereShared';
import {
	clamp,
	getGlowSpriteTexture,
	getIceTexture,
	getNebulaTexture,
	getOceanGradientTexture,
	getRayTexture,
	getStarTexture,
	mulberry32,
	smoothstep,
} from './textures';

export type CleopatraSceneMode =
	| 'pyramid_timeline'
	| 'pyramid_build'
	| 'alexandria'
	| 'apollo_descent'
	| 'fragments_fly';

export interface CleopatraScene3DProps {
	sceneMode?: CleopatraSceneMode;
	progressStart?: number;
	progressTotal?: number;
	/**0 = first half of a shared path, 0.5 = second half, absent = full path. */
	pathPhase?: number;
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

// ---------------------------------------------------------------------------
// Local textures — sandstone, moon regolith, gold foil, glyph tablets
// ---------------------------------------------------------------------------

const getSandstoneTexture = (): THREE.CanvasTexture => {
	const size = 512;
	const c = document.createElement('canvas');
	c.width = size;
	c.height = size;
	const g = c.getContext('2d')!;
	g.fillStyle = '#C9A059';
	g.fillRect(0, 0, size, size);
	const rand = mulberry32(2560);
	for (let band = 0; band < 26; band++) {
		const y = rand() * size;
		const h = 3 + rand() * 14;
		g.fillStyle = `rgba(${120 + rand() * 70 | 0}, ${90 + rand() * 50 | 0}, ${40 + rand() * 30 | 0}, ${0.12 + rand() * 0.2})`;
		g.fillRect(0, y, size, h);
	}
	for (let i = 0; i < 2600; i++) {
		const v = rand();
		g.fillStyle = v > 0.5 ? 'rgba(255, 230, 180, 0.16)' : 'rgba(80, 55, 25, 0.18)';
		g.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2);
	}
	const tex = new THREE.CanvasTexture(c);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	return tex;
};

const getRegolithTexture = (): THREE.CanvasTexture => {
	const size = 512;
	const c = document.createElement('canvas');
	c.width = size;
	c.height = size;
	const g = c.getContext('2d')!;
	g.fillStyle = '#8E8E8A';
	g.fillRect(0, 0, size, size);
	const rand = mulberry32(1969);
	for (let i = 0; i < 40; i++) {
		const x = rand() * size;
		const y = rand() * size;
		const r = 8 + rand() * 34;
		const grad = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
		grad.addColorStop(0, 'rgba(60, 60, 58, 0.85)');
		grad.addColorStop(0.7, 'rgba(120, 120, 116, 0.55)');
		grad.addColorStop(1, 'rgba(170, 170, 164, 0.35)');
		g.fillStyle = grad;
		g.beginPath();
		g.arc(x, y, r, 0, TWO_PI);
		g.fill();
	}
	for (let i = 0; i < 3200; i++) {
		g.fillStyle = rand() > 0.5 ? 'rgba(220, 220, 214, 0.14)' : 'rgba(40, 40, 38, 0.2)';
		g.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2);
	}
	const tex = new THREE.CanvasTexture(c);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	return tex;
};

const getFoilTexture = (): THREE.CanvasTexture => {
	const size = 256;
	const c = document.createElement('canvas');
	c.width = size;
	c.height = size;
	const g = c.getContext('2d')!;
	g.fillStyle = '#C9A227';
	g.fillRect(0, 0, size, size);
	const rand = mulberry32(69);
	for (let i = 0; i < 90; i++) {
		const x = rand() * size;
		const y = rand() * size;
		const s = 10 + rand() * 40;
		g.fillStyle = rand() > 0.5 ? 'rgba(255, 224, 130, 0.5)' : 'rgba(130, 90, 15, 0.5)';
		g.beginPath();
		g.moveTo(x, y);
		g.lineTo(x + s, y + s * (rand() - 0.5));
		g.lineTo(x + s * (rand() - 0.5), y + s);
		g.closePath();
		g.fill();
	}
	const tex = new THREE.CanvasTexture(c);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	return tex;
};

const glyphCache: Record<string, THREE.CanvasTexture> = {};
const getGlyphTexture = (glyph: string): THREE.CanvasTexture => {
	if (glyphCache[glyph]) return glyphCache[glyph];
	const size = 256;
	const c = document.createElement('canvas');
	c.width = size;
	c.height = size;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, size, size);
	g.fillStyle = '#F6E3B8';
	g.font = 'bold 150px Georgia, serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(glyph, size / 2, size / 2 + 8);
	const tex = new THREE.CanvasTexture(c);
	glyphCache[glyph] = tex;
	return tex;
};

/** Cleopatra profile silhouette (billboard) — papyrus-gold queen with crown. */
const getCleopatraSilhouette = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 384;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 256, 384);
	g.fillStyle = '#0A0710';
	// shoulders / robe
	g.beginPath();
	g.moveTo(28, 384);
	g.quadraticCurveTo(40, 268, 128, 258);
	g.quadraticCurveTo(216, 268, 228, 384);
	g.closePath();
	g.fill();
	// neck + head
	g.beginPath();
	g.moveTo(112, 262);
	g.lineTo(108, 214);
	g.quadraticCurveTo(84, 196, 88, 158);
	g.quadraticCurveTo(92, 118, 132, 112);
	g.quadraticCurveTo(176, 108, 184, 152);
	g.quadraticCurveTo(192, 186, 170, 204); // brow
	g.lineTo(178, 222); // nose tip
	g.quadraticCurveTo(170, 232, 158, 230); // lips
	g.quadraticCurveTo(162, 246, 150, 258);
	g.lineTo(128, 264);
	g.closePath();
	g.fill();
	// royal crown (clepselma-inspired)
	g.fillStyle = '#0A0710';
	g.beginPath();
	g.moveTo(96, 122);
	g.lineTo(88, 66);
	g.lineTo(128, 44);
	g.lineTo(172, 62);
	g.lineTo(178, 120);
	g.closePath();
	g.fill();
	// crown band accent
	g.fillStyle = '#E8B84B';
	g.fillRect(94, 116, 86, 10);
	// hair fall
	g.fillStyle = '#0A0710';
	g.beginPath();
	g.moveTo(88, 150);
	g.quadraticCurveTo(64, 210, 74, 268);
	g.lineTo(104, 262);
	g.quadraticCurveTo(94, 206, 102, 162);
	g.closePath();
	g.fill();
	const tex = new THREE.CanvasTexture(c);
	return tex;
};

// ---------------------------------------------------------------------------
// Shared sub-components
// ---------------------------------------------------------------------------

/** Flat radial light pool — glow sprite on ground, never a hard additive quad. */
const GroundGlow: React.FC<{
	position: [number, number, number];
	scale: number;
	color: string;
	opacity: number;
}> = ({position, scale, color, opacity}) => {
	const tex = useMemo(() => getGlowSpriteTexture(), []);
	return (
		<mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[scale, scale]} />
			<meshBasicMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
		</mesh>
	);
};

/** Soft radial billboard sprite. */
const Glow: React.FC<{
	position: [number, number, number];
	scale: number;
	color: string;
	opacity: number;
}> = ({position, scale, color, opacity}) => {
	const tex = useMemo(() => getGlowSpriteTexture(), []);
	return (
		<sprite position={position} scale={[scale, scale, 1]}>
			<spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
		</sprite>
	);
};

/** Stylized Great Pyramid — 4-sided cone on a stepped base. */
const Pyramid: React.FC<{
	position: [number, number, number];
	height: number;
	base: number;
	color?: string;
	roughness?: number;
}> = ({position, height, base, color = '#C9A059'}) => {
	const tex = useMemo(() => getSandstoneTexture(), []);
	return (
		<group position={position}>
			<mesh position={[0, height / 2, 0]}>
				<coneGeometry args={[base * 0.72, height, 4, 1]} />
				<meshStandardMaterial map={tex} color={color} roughness={0.92} metalness={0.02} />
			</mesh>
			<mesh position={[0, -0.35, 0]}>
				<boxGeometry args={[base * 1.5, 0.7, base * 1.5]} />
				<meshStandardMaterial map={tex} color="#A8843F" roughness={0.95} />
			</mesh>
		</group>
	);
};

/** Apollo lunar module — gold foil descent stage + legs + ascent stage. */
const LunarModule: React.FC<{
	position: [number, number, number];
	scale?: number;
}> = ({position, scale = 1}) => {
	const foil = useMemo(() => getFoilTexture(), []);
	return (
		<group position={position} scale={scale}>
			{/* descent stage */}
			<mesh>
				<cylinderGeometry args={[1.5, 1.7, 1.4, 8]} />
				<meshStandardMaterial map={foil} color="#D9AE3F" roughness={0.5} metalness={0.65} />
			</mesh>
			{/* ascent stage */}
			<mesh position={[0, 1.6, 0]}>
				<cylinderGeometry args={[1.05, 1.3, 1.9, 8]} />
				<meshStandardMaterial color="#C8C4B8" roughness={0.6} metalness={0.5} />
			</mesh>
			<mesh position={[0, 2.75, 0]}>
				<boxGeometry args={[1.5, 0.5, 1.3]} />
				<meshStandardMaterial color="#9E9A8E" roughness={0.7} metalness={0.4} />
			</mesh>
			{/* nozzle */}
			<mesh position={[0, -1.1, 0]}>
				<cylinderGeometry args={[0.32, 0.55, 0.9, 10]} />
				<meshStandardMaterial color="#4A4741" roughness={0.85} metalness={0.55} />
			</mesh>
			{/* legs — grouped so pads sit exactly at the strut feet */}
			{[
				[1, 1],
				[1, -1],
				[-1, 1],
				[-1, -1],
			].map(([sx, sz], i) => (
				<group key={i} position={[sx * 1.2, -0.5, sz * 1.2]} rotation={[0, Math.atan2(-sz, sx), 0]}>
					<mesh position={[0.62, -1.05, 0]} rotation={[0, 0, 0.55]}>
						<cylinderGeometry args={[0.09, 0.09, 2.3, 6]} />
						<meshStandardMaterial color="#B8B4A8" roughness={0.6} metalness={0.5} />
					</mesh>
					<mesh position={[1.2, -2.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
						<cylinderGeometry args={[0.45, 0.5, 0.16, 10]} />
						<meshStandardMaterial color="#D9D5C8" roughness={0.75} />
					</mesh>
				</group>
			))}
		</group>
	);
};

// ---------------------------------------------------------------------------
// Mode scenes
// ---------------------------------------------------------------------------

/**
 * `pyramid_timeline` — the impossible-timeline sandwich: Great Pyramid at the
 * far end, Cleopatra's silhouette at the middle node, Apollo's LM at the near
 * end, all pinned to one glowing gold ribbon. Camera trucks the ribbon so the
 * "closer to the Moon" fact reads spatially.
 */
const PyramidTimelineScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sand = useMemo(() => getSandstoneTexture(), []);
	const cleoTex = useMemo(() => getCleopatraSilhouette(), []);
	const e = ease(p);
	const ribbonPulse = 0.72 + Math.sin(t * 2.2) * 0.14;
	return (
		<>
			<ambientLight intensity={0.5} color="#C9B48F" />
			<directionalLight position={[-18, 14, 8]} intensity={1.15} color="#FFD9A0" />
			<pointLight position={[0, 4, 6]} intensity={40} distance={40} decay={2} color="#F4B544" />
			{/* desert floor */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]}>
				<planeGeometry args={[240, 120]} />
				<meshStandardMaterial map={sand} color="#937444" roughness={1} emissive="#3A2A12" emissiveIntensity={0.35} />
			</mesh>
			{/* glowing timeline ribbon along X */}
			<mesh position={[0, 0.12, 0]}>
				<boxGeometry args={[40, 0.16, 1.6]} />
				<meshStandardMaterial
					color="#8A6A22"
					emissive="#F4B544"
					emissiveIntensity={ribbonPulse}
					roughness={0.35}
					metalness={0.6}
				/>
			</mesh>
			<GroundGlow position={[0, -0.3, 0]} scale={70} color="#F4B544" opacity={0.22} />
			{/* distant dunes — layered depth */}
			<mesh position={[-30, -3.2, -34]} rotation={[0, 0.4, 0]} scale={[1, 0.24, 1]}>
				<sphereGeometry args={[16, 18, 12]} />
				<meshStandardMaterial color="#8A6E42" roughness={1} />
			</mesh>
			<mesh position={[26, -3.6, -40]} rotation={[0, -0.3, 0]} scale={[1, 0.2, 1]}>
				<sphereGeometry args={[20, 18, 12]} />
				<meshStandardMaterial color="#7A6038" roughness={1} />
			</mesh>
			{/* node A — Great Pyramid (2560 BCE) */}
			<group position={[-13, 0, -5]}>
				<Pyramid position={[0, 0, 0]} height={13} base={16} />
				<Glow position={[0, 7.5, 3]} scale={12} color="#F4B544" opacity={0.35 + Math.sin(t * 1.6) * 0.08} />
			</group>
			{/* node B — Cleopatra silhouette (69 BCE) */}
			<group position={[0, 0, 0]}>
				<mesh position={[0, 3.6, 0]}>
					<planeGeometry args={[4.4, 6.6]} />
					<meshBasicMaterial map={cleoTex} transparent depthWrite={false} />
				</mesh>
				<Glow position={[0, 4.4, -1.4]} scale={9} color="#E8B84B" opacity={0.5 + Math.sin(t * 2 + 1) * 0.1} />
				<GroundGlow position={[0, -0.32, 0]} scale={9} color="#E8B84B" opacity={0.4} />
			</group>
			{/* node C — Apollo LM (1969 CE) */}
			<group position={[13, 2.6, 0]}>
				<LunarModule position={[0, 0, 0]} scale={0.85} />
				<Glow position={[0, -1.8, 0]} scale={7} color="#CFE3FF" opacity={0.3 + Math.sin(t * 1.9 + 2) * 0.08} />
			</group>
			<GroundGlow position={[13, -0.3, 0]} scale={10} color="#CFE3FF" opacity={0.35} />
			{/* era markers rising above nodes */}
			{[
				{pos: [-13, 11.5, -5] as [number, number, number], d: 0.05},
				{pos: [0, 8.6, 0] as [number, number, number], d: 0.3},
				{pos: [13, 8.4, 0] as [number, number, number], d: 0.55},
			].map((m, i) => {
				const s = smoothstep(m.d, m.d + 0.16, p) * (1 - smoothstep(0.9, 1, p));
				if (s < 0.03) return null;
				return <SoftSprite key={i} position={m.pos} scale={1.6 * s} color="#FFE9B0" opacity={0.85 * s} />;
			})}
			{/* dust + bokeh life */}
			<DustMotes t={t} count={26} span={[56, 14, 16]} color="#E8C88A" opacity={0.2} />
			<BokehField t={t} count={14} z={-26} spread={[70, 18]} colors={['#F4B544', '#8FA0BE', '#E8B84B']} sizeRange={[0.5, 1.5]} opacity={0.12} />
		</>
	);
};

/**
 * `pyramid_build` — dawn over Giza: the stepped core rises, loose blocks fly
 * up the ramp into place, capstone descends at the end. One orbiting crane-shot
 * camera + continuous block motion.
 */
const PyramidBuildScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sand = useMemo(() => getSandstoneTexture(), []);
	const e = ease(p);
	const blocks = useMemo(() => {
		const rand = mulberry32(2560);
		return Array.from({length: 16}, (_, i) => ({
			id: i,
			lane: (rand() - 0.5) * 2,
			phase: rand(),
			s: 0.8 + rand() * 0.7,
			sp: 0.7 + rand() * 0.9,
		}));
	}, []);
	const levels = 9;
	return (
		<>
			<ambientLight intensity={0.62} color="#E8C79A" />
			<directionalLight position={[-16, 16, 22]} intensity={1.45} color="#FFD9A0" />
			<directionalLight position={[18, 9, -12]} intensity={0.5} color="#8FA0BE" />
			<pointLight position={[-6, 9, 16]} intensity={50} distance={50} decay={2} color="#FFC08A" />
			{/* ground */}
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[220, 160]} />
				<meshStandardMaterial map={sand} color="#A8874F" roughness={1} emissive="#40300F" emissiveIntensity={0.3} />
			</mesh>
			<GroundGlow position={[0, -0.3, 0]} scale={64} color="#FFB45C" opacity={0.22} />
			{/* stepped pyramid core */}
			<group position={[0, 0, -6]}>
				{Array.from({length: levels}, (_, i) => {
					const k = 1 - i / (levels + 2.4);
					const full = 16 * k;
					const y = i * 1.55 + 0.75;
					const build = smoothstep(i * 0.045, i * 0.045 + 0.3, p);
					const drop = (1 - build) * 4;
					return (
						<mesh key={i} position={[0, y + drop, 0]} rotation={[0, Math.PI / 4, 0]}>
							<boxGeometry args={[full, 1.55, full]} />
							<meshStandardMaterial map={sand} color={i > levels - 3 ? '#D9B36A' : '#C9A059'} roughness={0.95} />
						</mesh>
					);
				})}
				{/* capstone descends at the end */}
				{(() => {
					const cap = smoothstep(0.62, 0.9, p);
					return (
						<mesh position={[0, levels * 1.55 + 0.8 + (1 - cap) * 7, 0]} rotation={[0, Math.PI / 4, 0]}>
							<coneGeometry args={[2.1, 2.4, 4, 1]} />
							<meshStandardMaterial color="#F0D489" roughness={0.5} metalness={0.35} emissive="#8A6A22" emissiveIntensity={0.25} />
						</mesh>
					);
				})()}
			</group>
			{/* construction ramp */}
			<mesh position={[10.5, 2.6, 2]} rotation={[0, -0.42, -0.42]}>
				<boxGeometry args={[22, 1.1, 4.4]} />
				<meshStandardMaterial map={sand} color="#A8843F" roughness={1} />
			</mesh>
			{/* floating blocks climbing the ramp path */}
			{blocks.map((b) => {
				const local = (p * b.sp + b.phase) % 1;
				const rise = ease(clamp(local * 1.4, 0, 1));
				const x = 12 - rise * 11 + b.lane * 1.4;
				const y = 0.6 + rise * 9.4 + Math.sin(t * b.sp * 4 + b.phase * 8) * 0.24;
				const z = 2.4 - rise * 7 + b.lane * 1.6;
				return (
					<mesh key={b.id} position={[x, y, z]} rotation={[b.phase * 2 + t * b.sp * 0.6, b.phase * 6, b.phase]}>
						<boxGeometry args={[b.s * 1.6, b.s, b.s * 1.3]} />
						<meshStandardMaterial map={sand} color="#D9B36A" roughness={0.92} />
					</mesh>
				);
			})}
			{/* low sun + horizon glow */}
			<Glow position={[-20, 9, -48]} scale={54} color="#FFB45C" opacity={0.8} />
			<Glow position={[-20, 9, -48]} scale={20} color="#FFF3CE" opacity={0.9} />
			<DustMotes t={t} count={30} span={[54, 16, 30]} color="#E8C88A" opacity={0.24} />
			<BokehField t={t} count={12} z={-30} spread={[60, 16]} colors={['#FFD98C', '#F4B544', '#8FA0BE']} sizeRange={[0.4, 1.3]} opacity={0.12} />
		</>
	);
};

/**
 * `alexandria` — golden dusk in Cleopatra's capital: Pharos lighthouse beam
 * sweeps, felucca sails drift, the queen stands backlit at the balustrade.
 * Camera tracks laterally past the colonnade toward her silhouette.
 */
const AlexandriaScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const cleoTex = useMemo(() => getCleopatraSilhouette(), []);
	const water = useMemo(() => getOceanGradientTexture(), []);
	const ray = useMemo(() => getRayTexture(), []);
	const sails = useMemo(() => {
		const rand = mulberry32(69);
		return Array.from({length: 5}, (_, i) => ({id: i, x: -3 + rand() * 14, z: -12 - rand() * 26, ph: rand()}));
	}, []);
	return (
		<>
			<ambientLight intensity={0.55} color="#C9A059" />
			<directionalLight position={[-14, 10, 16]} intensity={1.2} color="#FFCF9A" />
			<pointLight position={[2, 5, 6]} intensity={55} distance={44} decay={2} color="#F4B544" />
			{/* quay under the camera, harbor beyond */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, 6]}>
				<planeGeometry args={[140, 16]} />
				<meshStandardMaterial color="#9A7E52" roughness={1} emissive="#2E2210" emissiveIntensity={0.35} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, -32]}>
				<planeGeometry args={[140, 64]} />
				<meshStandardMaterial map={water} color="#44567A" roughness={0.3} metalness={0.35} emissive="#22304E" emissiveIntensity={0.5} />
			</mesh>
			{/* colonnade — right edge, receding */}
			{Array.from({length: 6}, (_, i) => (
				<mesh key={i} position={[2.5 + i * 2.1, 3.4, 1 - i * 2.3]}>
					<cylinderGeometry args={[0.5, 0.58, 7.6, 10]} />
					<meshStandardMaterial color="#CBB27A" roughness={0.9} emissive="#3A2E16" emissiveIntensity={0.3} />
				</mesh>
			))}
			<mesh position={[7.8, 7.4, -5]} rotation={[0, -0.74, 0]}>
				<boxGeometry args={[18, 1.2, 3.4]} />
				<meshStandardMaterial color="#B89A62" roughness={0.9} />
			</mesh>
			{/* Pharos lighthouse far across the harbor (left of Cleopatra) */}
			<group position={[-14, 0, -46]}>
				<mesh position={[0, 4, 0]}>
					<boxGeometry args={[5, 8, 5]} />
					<meshStandardMaterial color="#D9C69A" roughness={0.85} emissive="#3A301C" emissiveIntensity={0.3} />
				</mesh>
				<mesh position={[0, 10.4, 0]}>
					<cylinderGeometry args={[1.7, 2.2, 5, 8]} />
					<meshStandardMaterial color="#E8D6AC" roughness={0.85} />
				</mesh>
				<mesh position={[0, 14.2, 0]}>
					<cylinderGeometry args={[1, 1.4, 2.6, 8]} />
					<meshStandardMaterial color="#D9C69A" roughness={0.85} />
				</mesh>
				<Glow position={[0, 16, 0]} scale={8} color="#FFE9B0" opacity={0.85 + Math.sin(t * 3) * 0.1} />
				<mesh position={[0, 16, 0]} rotation={[0, t * 0.5, 0]}>
					<planeGeometry args={[36, 2.6]} />
					<meshBasicMaterial map={ray} color="#FFD98C" transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
				</mesh>
			</group>
			{/* felucca sails drifting on the water */}
			{sails.map((s) => {
				const x = s.x + Math.sin(t * 0.3 + s.ph * 6) * 1.6;
				const z = s.z + Math.cos(t * 0.24 + s.ph * 5) * 1.2;
				return (
					<group key={s.id} position={[x, -0.2, z]}>
						<mesh position={[0, 2.4, 0]} rotation={[0, 0.4, 0]}>
							<coneGeometry args={[1.4, 4.8, 3, 1]} />
							<meshStandardMaterial color="#F2E8D2" roughness={0.9} emissive="#5A4E38" emissiveIntensity={0.4} />
						</mesh>
						<mesh position={[0, 0.2, 0]}>
							<boxGeometry args={[4, 0.7, 1.4]} />
							<meshStandardMaterial color="#5A4630" roughness={1} />
						</mesh>
					</group>
				);
			})}
			{/* Cleopatra — backlit silhouette, left third */}
			<group position={[-2.6, 0, -1]}>
				<mesh position={[0, 3.3, 0]}>
					<planeGeometry args={[4.2, 6.3]} />
					<meshBasicMaterial map={cleoTex} transparent depthWrite={false} />
				</mesh>
				<Glow position={[0, 4.3, -1.8]} scale={11} color="#F4B544" opacity={0.6 + Math.sin(t * 1.8) * 0.1} />
				<GroundGlow position={[0, -0.4, 0]} scale={9} color="#F4B544" opacity={0.4} />
			</group>
			{/* dusk sky glow on the horizon (right) + stars appearing */}
			<Glow position={[24, 8, -74]} scale={64} color="#E8A04B" opacity={0.65} />
			<Glow position={[24, 8, -74]} scale={26} color="#FFD98C" opacity={0.5} />
			<BokehField t={t} count={18} z={-50} spread={[70, 26]} colors={['#F4B544', '#FFD98C', '#8FA0BE']} sizeRange={[0.4, 1.4]} opacity={0.14} />
			<DustMotes t={t} count={22} span={[40, 12, 30]} centre={[0, 4, -8]} color="#E8C88A" opacity={0.2} />
		</>
	);
};

/**
 * `apollo_descent` — Sea of Tranquility: the LM descends from black sky, RCS
 * puffs fire, then a radial dust ring blooms at touchdown. Low hero camera,
 * earth crescent watching.
 */
const ApolloDescentScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const regolith = useMemo(() => getRegolithTexture(), []);
	const e = ease(p);
	const landY = 16 - e * 13.6;
	const touched = p > 0.86;
	const dust = touched ? smoothstep(0.86, 1, p) : 0;
	const rcs = Math.sin(t * 9) > 0.82 ? 1 : 0;
	return (
		<>
			<ambientLight intensity={0.42} color="#C4CEDD" />
			<directionalLight position={[12, 18, 6]} intensity={1.45} color="#FFF6E8" />
			<pointLight position={[0, 6, 8]} intensity={40} distance={36} decay={2} color="#CFE3FF" />
			{/* regolith floor */}
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[300, 300]} />
				<meshStandardMaterial map={regolith} color="#B4B4AE" roughness={1} emissive="#1C1C1A" emissiveIntensity={0.4} />
			</mesh>
			{/* distant crater rims */}
			{[
				[-30, -60, 26],
				[44, -80, 34],
				[-70, -110, 44],
			].map(([x, z, r], i) => (
				<mesh key={i} position={[x, -0.6, z]} rotation={[-Math.PI / 2, 0, 0]}>
					<ringGeometry args={[r * 0.82, r, 26]} />
					<meshStandardMaterial color="#7E7E78" roughness={1} />
				</mesh>
			))}
			{/* earth crescent */}
			<Glow position={[-14, 21, -78]} scale={13} color="#9CC4FF" opacity={0.9} />
			<Glow position={[-14, 21, -78]} scale={30} color="#3E6FBE" opacity={0.4} />
			{/* lunar module descending */}
			<LunarModule position={[0, landY, 0]} scale={1.15} />
			<Glow position={[0, landY - 2.4, 0]} scale={6} color="#FFE9B0" opacity={0.35} />
			{/* RCS puffs */}
			{rcs ? (
				<>
					<SoftSprite position={[1.9, landY + 1.8, 0]} scale={1.4} color="#E8ECF2" opacity={0.7} />
					<SoftSprite position={[-1.9, landY + 1.4, 0.4]} scale={1.2} color="#E8ECF2" opacity={0.6} />
				</>
			) : null}
			{/* touchdown dust ring — radial, never a hard quad */}
			{dust > 0.02
				? Array.from({length: 12}, (_, i) => {
						const a = (i / 12) * TWO_PI + 0.3;
						const r = 3 + dust * 16;
						return (
							<SoftSprite
								key={i}
								position={[Math.cos(a) * r, 0.4 + dust * 1.4, Math.sin(a) * r]}
								scale={3 + dust * 7}
								color="#B8B4A8"
								opacity={0.5 * (1 - dust * 0.55)}
							/>
						);
				  })
				: null}
			{/* faint stars via backdrop + bokeh */}
			<BokehField t={t} count={14} z={-70} spread={[110, 40]} colors={['#FFFFFF', '#CFE3FF', '#8FA0BE']} sizeRange={[0.3, 1.1]} opacity={0.16} />
			<DustMotes t={t} count={14} span={[40, 12, 30]} color="#D8DCE4" opacity={0.14} />
		</>
	);
};

/**
 * `fragments_fly` — loop handoff: calendar stones and math glyph tablets rush
 * past the camera toward a bright symbol portal (Σ, π, ≈, ≠, ÷) — Season 3's
 * "mathematical symbols" teaser.
 */
const FragmentsFlyScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sand = useMemo(() => getSandstoneTexture(), []);
	const glyphs = useMemo(() => ['Σ', 'π', '≈', '≠', '÷', '+', '×', '='], []);
	const shards = useMemo(() => {
		const rand = mulberry32(3100);
		return Array.from({length: 36}, (_, i) => ({
			id: i,
			laneX: (rand() - 0.5) * 34,
			laneY: (rand() - 0.5) * 22,
			z0: -78 + rand() * 70,
			sp: 6 + rand() * 10,
			rot: rand() * TWO_PI,
			spin: (rand() - 0.5) * 2.4,
			glyph: rand() > 0.4 ? glyphs[Math.floor(rand() * glyphs.length)] : null,
			s: 0.8 + rand() * 1.6,
		}));
	}, [glyphs]);
	const portal = smoothstep(0.45, 1, p);
	return (
		<>
			<ambientLight intensity={0.55} color="#C9B48F" />
			<directionalLight position={[6, 10, 14]} intensity={1.1} color="#FFE9B0" />
			<pointLight position={[0, 0, -40]} intensity={140} distance={90} decay={2} color="#F4B544" />
			{/* void backdrop */}
			<mesh position={[0, 0, -95]}>
				<planeGeometry args={[280, 200]} />
				<meshBasicMaterial color="#06070F" />
			</mesh>
			{/* nebula haze */}
			<mesh position={[0, 0, -92]}>
				<planeGeometry args={[240, 170]} />
				<meshBasicMaterial color="#2A1E3A" transparent opacity={0.5} />
			</mesh>
			{/* portal — bright radial glow with orbiting glyphs */}
			<Glow position={[0, 0, -60]} scale={40 * (0.6 + portal * 0.8)} color="#F4B544" opacity={0.6 + portal * 0.4} />
			<Glow position={[0, 0, -60]} scale={16 * (0.6 + portal)} color="#FFF6E8" opacity={0.7 + portal * 0.3} />
			{/* radial rays from the portal */}
			{Array.from({length: 6}, (_, i) => {
				const a = (i / 6) * TWO_PI + t * 0.14;
				const r = 15 + portal * 9;
				return (
					<mesh key={`ray${i}`} position={[Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, -59]} rotation={[0, 0, a]}>
						<planeGeometry args={[r * 1.5, 0.5 + portal * 0.5]} />
						<meshBasicMaterial color="#FFE9B0" transparent opacity={(0.1 + portal * 0.14)} depthWrite={false} blending={THREE.AdditiveBlending} />
					</mesh>
				);
			})}
			{glyphs.slice(0, 6).map((g, i) => {
				const a = (i / 6) * TWO_PI + t * (0.5 + portal * 0.9);
				const r = 10 - portal * 3.4;
				const tex = getGlyphTexture(g);
				return (
					<mesh key={g} position={[Math.cos(a) * r, Math.sin(a) * r, -58]} rotation={[0, 0, a]}>
						<planeGeometry args={[3.6, 3.6]} />
						<meshBasicMaterial map={tex} transparent opacity={0.5 + portal * 0.5} depthWrite={false} />
					</mesh>
				);
			})}
			{/* flying stone shards / tablets */}
			{shards.map((sh) => {
				const z = sh.z0 + ((t * sh.sp + p * 30) % 95);
				const zz = z > 25 ? z - 95 : z;
				const fade = smoothstep(-70, -50, zz) * (1 - smoothstep(10, 24, zz));
				if (fade < 0.03) return null;
				return (
					<mesh
						key={sh.id}
						position={[sh.laneX, sh.laneY, zz]}
						rotation={
							sh.glyph
								? [0, 0, Math.sin(t * 0.8 + sh.rot) * 0.28]
								: [sh.rot + t * sh.spin, sh.rot * 1.7 + t * sh.spin * 0.7, sh.rot]
						}
					>
						{sh.glyph ? (
							<planeGeometry args={[sh.s * 2.4, sh.s * 2.4]} />
						) : (
							<boxGeometry args={[sh.s * 2.2, sh.s * 1.5, sh.s * 0.4]} />
						)}
						{sh.glyph ? (
							<meshBasicMaterial map={getGlyphTexture(sh.glyph)} transparent opacity={fade} depthWrite={false} side={THREE.DoubleSide} />
						) : (
							<meshStandardMaterial map={sand} color="#C9A059" roughness={0.95} transparent opacity={fade} />
						)}
					</mesh>
				);
			})}
			<DustMotes t={t} count={24} span={[50, 30, 70]} color="#E8C88A" opacity={0.2} />
			<BokehField t={t} count={16} z={-50} spread={[70, 40]} colors={['#F4B544', '#FFE9B0', '#8FA0BE']} sizeRange={[0.4, 1.4]} opacity={0.14} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: CleopatraSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'pyramid_timeline') {
			// truck the ribbon: pyramid → Cleopatra → LM (portrait: pair-framing passes)
			camera.position.set(-26 + e * 52, 6.8 - e * 1.6 + Math.sin(p * Math.PI) * 0.5, 40 - e * 10);
			camera.lookAt(-11 + e * 22, 4.2, -2);
		} else if (mode === 'pyramid_build') {
			// orbit-crane down toward the capstone
			const a = -0.55 + e * 0.95;
			camera.position.set(Math.sin(a) * 30, 15 - e * 6.5, Math.cos(a) * 30 - 3);
			camera.lookAt(0, 7.5 + e * 2.5, -6);
		} else if (mode === 'alexandria') {
			// harbor-axis track: Cleopatra left, colonnade right, lighthouse beyond
			camera.position.set(1.6 - e * 3.4, 4.3 - e * 0.7, 12.5 - e * 5);
			camera.lookAt(0.6 - e * 3, 3.5, -6);
		} else if (mode === 'apollo_descent') {
			// low hero angle, pull back as the LM settles
			camera.position.set(0.4 + Math.sin(p * 1.3) * 0.5, 2.6 + e * 1.6, 15 + e * 5.5);
			camera.lookAt(0, 6.5 - e * 3.2, 0);
		} else {
			// fragments_fly — forward dolly through the shard field
			camera.position.set(Math.sin(p * 1.4) * 1.6, Math.cos(p * 1.1) * 1.1, 20 - e * 26);
			camera.lookAt(0, 0, -60);
		}
	});
	return null;
};

// Top-level composition
// ---------------------------------------------------------------------------

export const CleopatraScene3D: React.FC<CleopatraScene3DProps> = (props) => {
	const {p: pRaw, t} = useShotTiming();
	// Consecutive same-mode shots each play a half of the shared path so the
	// pair reads as two distinct continuous moves (no jump at the cut).
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: CleopatraSceneMode = props.sceneMode ?? 'pyramid_timeline';
	const bg =
		mode === 'pyramid_build'
			? '#3A2830'
			: mode === 'alexandria'
			? '#160F24'
			: mode === 'apollo_descent'
			? '#000000'
			: mode === 'fragments_fly'
			? '#05060F'
			: '#0A0812';
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.06)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 4, 18], fov: 50, near: 0.1, far: 500}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				{mode === 'pyramid_timeline' ? (
					<>
						<SpaceBackdrop t={t} />
						<PyramidTimelineScene p={p} t={t} />
					</>
				) : null}
				{mode === 'pyramid_build' ? <PyramidBuildScene p={p} t={t} /> : null}
				{mode === 'alexandria' ? <AlexandriaScene p={p} t={t} /> : null}
				{mode === 'apollo_descent' ? (
					<>
						<SpaceBackdrop t={t} />
						<ApolloDescentScene p={p} t={t} />
					</>
				) : null}
				{mode === 'fragments_fly' ? <FragmentsFlyScene p={p} t={t} /> : null}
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
