import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {BokehField, DustMotes, SoftSprite, StarPoints, easeInOut} from './AtmosphereShared';
import {clamp, mulberry32, smoothstep} from './textures';

export type MarsSceneMode =
	| 'damaged_landing'
	| 'helmet_closeup'
	| 'atmosphere_orbit'
	| 'co2_swarm'
	| 'cold_tracking'
	| 'water_phase'
	| 'mars_rotate'
	| 'venus_emerge';

export interface MarsScene3DProps {
	sceneMode?: MarsSceneMode;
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
const TWO_PI = Math.PI * 2;

// ---------------------------------------------------------------------------
// Palette — survival thriller: rusty red, black, cold blue + series gold
// ---------------------------------------------------------------------------

const VOID = '#0A0C10';
const RUST = '#C96A38';
const RUST_HI = '#E08A50';
const RUST_DEEP = '#8A4426';
const SKY_DAY = '#C9905A';
const SKY_TOP = '#3A2432';
const COLD = '#6FA8DC';
const COLD_DEEP = '#3E6FA8';
const ICE = '#CFE8F8';
const GOLD = '#F5B942';
const GOLD_HI = '#FFD980';
const SILVER = '#C9D2E0';
const WHITE = '#F5F7FF';
const ALARM = '#FF5A4A';

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

const getMarsTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 256;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 256);
	grad.addColorStop(0, '#C96A38');
	grad.addColorStop(0.5, '#E08A50');
	grad.addColorStop(1, '#A85430');
	g.fillStyle = grad;
	g.fillRect(0, 0, 512, 256);
	const rand = mulberry32(23);
	for (let i = 0; i < 90; i++) {
		const x = rand() * 512;
		const y = rand() * 256;
		const r = 2 + rand() * 9;
		g.fillStyle = rand() > 0.5 ? 'rgba(140,66,36,0.5)' : 'rgba(240,170,120,0.35)';
		g.beginPath();
		g.arc(x, y, r, 0, TWO_PI);
		g.fill();
	}
	for (let i = 0; i < 8; i++) {
		g.strokeStyle = 'rgba(120,56,30,0.3)';
		g.lineWidth = 3 + rand() * 5;
		g.beginPath();
		const y0 = rand() * 256;
		g.moveTo(0, y0);
		g.bezierCurveTo(170, y0 + rand() * 40 - 20, 340, y0 + rand() * 40 - 20, 512, y0);
		g.stroke();
	}
	return new THREE.CanvasTexture(c);
};

/** Earth — deep blue oceans, green landmasses, polar caps. */
const getEarthTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.fillStyle = '#1B4E8C';
	g.fillRect(0, 0, 512, 256);
	const rand = mulberry32(7);
	g.fillStyle = '#2E7A4E';
	for (let i = 0; i < 14; i++) {
		const x = rand() * 512;
		const y = 40 + rand() * 176;
		const rx = 18 + rand() * 54;
		const ry = 12 + rand() * 34;
		g.beginPath();
		g.ellipse(x, y, rx, ry, rand() * TWO_PI, 0, TWO_PI);
		g.fill();
	}
	g.fillStyle = 'rgba(245,247,255,0.85)';
	g.fillRect(0, 0, 512, 14);
	g.fillRect(0, 244, 512, 12);
	g.fillStyle = 'rgba(255,255,255,0.5)';
	for (let i = 0; i < 16; i++) {
		g.beginPath();
		g.ellipse(rand() * 512, rand() * 256, 22 + rand() * 30, 5 + rand() * 7, 0, 0, TWO_PI);
		g.fill();
	}
	return new THREE.CanvasTexture(c);
};

/** Venus — cream-yellow toxic cloud bands. */
const getVenusTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 256;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 256);
	grad.addColorStop(0, '#E8C878');
	grad.addColorStop(0.4, '#F2DCA0');
	grad.addColorStop(0.7, '#E8B865');
	grad.addColorStop(1, '#D9A455');
	g.fillStyle = grad;
	g.fillRect(0, 0, 512, 256);
	const rand = mulberry32(31);
	for (let i = 0; i < 22; i++) {
		g.strokeStyle = `rgba(255,244,214,${0.14 + rand() * 0.22})`;
		g.lineWidth = 5 + rand() * 14;
		const y0 = rand() * 256;
		g.beginPath();
		g.moveTo(0, y0);
		g.bezierCurveTo(150, y0 + rand() * 30 - 15, 340, y0 + rand() * 30 - 15, 512, y0 + rand() * 20 - 10);
		g.stroke();
	}
	return new THREE.CanvasTexture(c);
};

/** Mars terrain — rust soil with rocks and frost-free cracks. */
const getGroundTexture = (seed = 5): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 512;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 512, 512);
	grad.addColorStop(0, '#A85430');
	grad.addColorStop(0.5, '#C96A38');
	grad.addColorStop(1, '#93452A');
	g.fillStyle = grad;
	g.fillRect(0, 0, 512, 512);
	const rand = mulberry32(seed);
	for (let i = 0; i < 340; i++) {
		const x = rand() * 512;
		const y = rand() * 512;
		const r = 1 + rand() * 7;
		g.fillStyle = rand() > 0.45 ? 'rgba(90,42,24,0.5)' : 'rgba(230,160,110,0.32)';
		g.beginPath();
		g.arc(x, y, r, 0, TWO_PI);
		g.fill();
	}
	for (let i = 0; i < 40; i++) {
		g.strokeStyle = 'rgba(70,32,18,0.35)';
		g.lineWidth = 1 + rand() * 2.5;
		g.beginPath();
		const x0 = rand() * 512;
		const y0 = rand() * 512;
		g.moveTo(x0, y0);
		g.lineTo(x0 + rand() * 70 - 35, y0 + rand() * 70 - 35);
		g.stroke();
	}
	return new THREE.CanvasTexture(c);
};

/** Frost variant for the cold shot. */
const getFrostTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 512;
	const g = c.getContext('2d')!;
	g.fillStyle = '#8A5440';
	g.fillRect(0, 0, 512, 512);
	const rand = mulberry32(11);
	for (let i = 0; i < 260; i++) {
		const x = rand() * 512;
		const y = rand() * 512;
		const r = 2 + rand() * 12;
		g.fillStyle = rand() > 0.4 ? 'rgba(207,232,248,0.5)' : 'rgba(160,110,84,0.4)';
		g.beginPath();
		g.arc(x, y, r, 0, TWO_PI);
		g.fill();
	}
	for (let i = 0; i < 26; i++) {
		g.strokeStyle = 'rgba(224,242,255,0.55)';
		g.lineWidth = 2;
		const x0 = rand() * 512;
		const y0 = rand() * 512;
		g.beginPath();
		g.moveTo(x0, y0);
		for (let k = 0; k < 4; k++) {
			g.lineTo(x0 + (rand() - 0.5) * 46, y0 + (rand() - 0.5) * 46);
		}
		g.stroke();
	}
	return new THREE.CanvasTexture(c);
};

/** Astronaut visor — Mars horizon reflection + stars. */
const getVisorTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 256);
	grad.addColorStop(0, '#0C1424');
	grad.addColorStop(0.5, '#14203A');
	grad.addColorStop(0.74, '#3A2A28');
	grad.addColorStop(0.9, '#8A5438');
	grad.addColorStop(1, '#C97848');
	g.fillStyle = grad;
	g.fillRect(0, 0, 256, 256);
	const rand = mulberry32(9);
	for (let i = 0; i < 60; i++) {
		g.fillStyle = `rgba(245,247,255,${0.3 + rand() * 0.6})`;
		g.beginPath();
		g.arc(rand() * 256, rand() * 170, 0.6 + rand() * 1.5, 0, TWO_PI);
		g.fill();
	}
	g.fillStyle = 'rgba(240,200,150,0.5)';
	g.beginPath();
	g.ellipse(190, 210, 60, 26, -0.2, 0, TWO_PI);
	g.fill();
	g.fillStyle = 'rgba(245,247,255,0.55)';
	g.beginPath();
	g.ellipse(70, 54, 32, 15, -0.6, 0, TWO_PI);
	g.fill();
	return new THREE.CanvasTexture(c);
};

/** Mars sky backdrop — dusty butterscotch gradient. */
const getMarsSkyTexture = (night = false): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 64;
	c.height = 512;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 512);
	if (night) {
		grad.addColorStop(0, '#070A14');
		grad.addColorStop(0.6, '#141A2E');
		grad.addColorStop(1, '#2A3048');
	} else {
		grad.addColorStop(0, SKY_TOP);
		grad.addColorStop(0.55, '#7A4A44');
		grad.addColorStop(0.86, SKY_DAY);
		grad.addColorStop(1, '#E8B078');
	}
	g.fillStyle = grad;
	g.fillRect(0, 0, 64, 512);
	return new THREE.CanvasTexture(c);
};

/** Round soft sprite texture for glows. */
const getGlowTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 128;
	c.height = 128;
	const g = c.getContext('2d')!;
	const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
	grad.addColorStop(0, 'rgba(255,255,255,1)');
	grad.addColorStop(0.4, 'rgba(255,255,255,0.42)');
	grad.addColorStop(1, 'rgba(255,255,255,0)');
	g.fillStyle = grad;
	g.fillRect(0, 0, 128, 128);
	return new THREE.CanvasTexture(c);
};

/** Text sprite (single in-scene label). */
const getTextTexture = (label: string, color: string, bg: string): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 128;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 256, 128);
	g.fillStyle = bg;
	g.beginPath();
	g.roundRect(10, 26, 236, 76, 18);
	g.fill();
	g.strokeStyle = color;
	g.lineWidth = 4;
	g.stroke();
	g.fillStyle = color;
	g.font = 'bold 52px Arial';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(label, 128, 66);
	return new THREE.CanvasTexture(c);
};

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

const Glow: React.FC<{position: [number, number, number]; scale: number | [number, number, number]; color: string; opacity: number}> = ({position, scale, color, opacity}) => (
	<SoftSprite position={position} scale={scale} color={color} opacity={Math.max(0, Math.min(1, opacity))} />
);

const SkyBackdrop: React.FC<{tex: THREE.CanvasTexture; z?: number; y?: number; h?: number}> = ({tex, z = -120, y = 30, h = 170}) => (
	<mesh position={[0, y, z]}>
		<planeGeometry args={[460, h]} />
		<meshBasicMaterial map={tex} depthWrite={false} />
	</mesh>
);

/** Mars terrain plane. */
const MarsGround: React.FC<{tex: THREE.CanvasTexture; y?: number; size?: number}> = ({tex, y = -1.6, size = 320}) => (
	<mesh position={[0, y, -40]} rotation={[-Math.PI / 2, 0, 0]}>
		<planeGeometry args={[size, size]} />
		<meshStandardMaterial map={tex} roughness={0.96} metalness={0.04} />
	</mesh>
);

/** Scattered rocks with slow parallax life. */
const Rocks: React.FC<{t: number; seed?: number; count?: number; z?: number}> = ({t, seed = 3, count = 14, z = -10}) => {
	const rocks = useMemo(() => {
		const rand = mulberry32(seed);
		return Array.from({length: count}, () => ({
			x: (rand() - 0.5) * 90,
			y: -1.5 + rand() * 0.3,
			z: z - rand() * 55,
			s: 0.5 + rand() * 2.4,
			r: rand() * TWO_PI,
		}));
	}, [count, seed, z]);
	return (
		<>
			{rocks.map((r, i) => (
				<mesh key={i} position={[r.x, r.y, r.z]} rotation={[r.r * 0.4, r.r, r.r * 0.3]} scale={r.s}>
					<icosahedronGeometry args={[1, 0]} />
					<meshStandardMaterial color={i % 3 === 0 ? RUST_DEEP : '#7A3E24'} roughness={1} flatShading />
				</mesh>
			))}
		</>
	);
};

/** Distant ridge silhouettes. */
const Ridges: React.FC<{color?: string; z?: number}> = ({color = '#4A2830', z = -95}) => (
	<>
		{[[-70, 16, 46], [-24, 22, 60], [30, 14, 50], [76, 19, 44]].map(([x, h, w], i) => (
			<mesh key={i} position={[x, -1.6 + h / 2 - 4, z - i * 6]} scale={[w / 14, h / 10, 1]}>
				<coneGeometry args={[7, 10, 5]} />
				<meshBasicMaterial color={color} />
			</mesh>
		))}
	</>
);

/** Streaming red ground dust — the shot's ambient life. */
const DustRibbons: React.FC<{t: number; count?: number; color?: string; y?: number; speed?: number; opacity?: number}> = ({t, count = 7, color = RUST_HI, y = -1.1, speed = 1, opacity = 0.3}) => (
	<>
		{Array.from({length: count}, (_, i) => {
			const span = 70;
			const drift = ((i * 17 + t * speed * (2.4 + (i % 3) * 0.9)) % span) - span / 2;
			const yy = y + (i % 4) * 0.5 + Math.sin(t * 1.2 + i) * 0.18;
			return (
				<mesh key={i} position={[drift, yy, -8 - (i % 5) * 9]} rotation={[0, 0, 0.05 + (i % 2) * 0.04]}>
					<planeGeometry args={[16 + (i % 3) * 8, 0.5 + (i % 3) * 0.3]} />
					<meshBasicMaterial color={color} transparent opacity={opacity * (0.6 + 0.4 * Math.sin(t * 1.7 + i * 2))} depthWrite={false} />
				</mesh>
			);
		})}
	</>
);

/** Damaged lander — tilted descent stage with blinking hazard beacon. */
const Lander: React.FC<{t: number; position: [number, number, number]; rotation?: [number, number, number]; scale?: number; damage?: number}> = ({t, position, rotation = [0, 0, 0], scale = 1, damage = 1}) => {
	const blink = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 3);
	return (
		<group position={position} rotation={rotation} scale={scale}>
			<mesh position={[0, 1.5, 0]}>
				<boxGeometry args={[3.4, 2.2, 3.4]} />
				<meshStandardMaterial color="#B8BECB" roughness={0.5} metalness={0.65} />
			</mesh>
			<mesh position={[0, 2.9, 0]} rotation={[0, Math.PI / 4, 0]}>
				<octahedronGeometry args={[1.5, 0]} />
				<meshStandardMaterial color="#C2C9D6" roughness={0.45} metalness={0.55} flatShading emissive="#3A4252" emissiveIntensity={0.45} />
			</mesh>
			<mesh position={[0, 0.3, 0]}>
				<boxGeometry args={[2.4, 0.5, 2.4]} />
				<meshStandardMaterial color="#6E7686" roughness={0.7} metalness={0.4} />
			</mesh>
			{[[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]].map(([x, z], i) => (
				<group key={i}>
					<mesh position={[x * 1.35, 0.1, z * 1.35]} rotation={[z > 0 ? 0.5 : -0.5, 0, x > 0 ? -0.5 : 0.5]}>
						<cylinderGeometry args={[0.12, 0.12, 2.2, 6]} />
						<meshStandardMaterial color="#9AA2B1" roughness={0.6} metalness={0.5} />
					</mesh>
					<mesh position={[x * 1.7, -0.85, z * 1.7]}>
						<cylinderGeometry args={[0.5, 0.6, 0.22, 10]} />
						<meshStandardMaterial color="#7C8494" roughness={0.7} metalness={0.4} />
					</mesh>
				</group>
			))}
			{/* hatch */}
			<mesh position={[0, 1.4, 1.72]}>
				<boxGeometry args={[1.1, 1.5, 0.12]} />
				<meshStandardMaterial color="#565E6E" roughness={0.6} metalness={0.5} />
			</mesh>
			{/* damage: scorch + torn panel */}
			<mesh position={[1.72, 1.7, -0.4]} rotation={[0, Math.PI / 2, 0.3]}>
				<planeGeometry args={[1.4, 1.6]} />
				<meshStandardMaterial color="#2A2018" roughness={1} />
			</mesh>
			<mesh position={[1.76, 1.2, 0.5]} rotation={[0, Math.PI / 2, -0.4]}>
				<planeGeometry args={[0.7, 0.9]} />
				<meshBasicMaterial color="#14100C" />
			</mesh>
			{/* hazard beacon */}
			<mesh position={[0, 3.85, 0]}>
				<sphereGeometry args={[0.24, 12, 10]} />
				<meshBasicMaterial color={ALARM} />
			</mesh>
			<Glow position={[0, 3.85, 0]} scale={2.6 + blink * 1.4} color={ALARM} opacity={0.35 + blink * 0.5} />
			{/* gold hull accents */}
			<mesh position={[0, 2.2, 1.73]}>
				<planeGeometry args={[2.2, 0.3]} />
				<meshBasicMaterial color={GOLD} />
			</mesh>
			{damage > 0 ? <Glow position={[1.9, 1.6, 0]} scale={1.6} color="#FF7A4A" opacity={0.22 * blink} /> : null}
		</group>
	);
};

/** Procedural astronaut — reuse EP15 proportions, suit-tear + alarm light for EP16. */
const Astronaut: React.FC<{
	t: number;
	position?: [number, number, number];
	rotation?: [number, number, number];
	scale?: number;
	alert?: number;
	pose?: 'stand' | 'float';
}> = ({t, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, alert = 0, pose = 'stand'}) => {
	const visorTex = useMemo(() => getVisorTexture(), []);
	const sway = pose === 'stand' ? Math.sin(t * 0.9) * 0.03 : Math.sin(t * 0.8) * 0.05;
	const breathe = 1 + Math.sin(t * 1.6) * 0.012;
	const alarm = 0.4 + 0.6 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 3);
	const legRot = pose === 'stand' ? 0 : 0.35;
	return (
		<group position={position} rotation={[rotation[0] + sway * 0.5, rotation[1] + sway, rotation[2] + sway * 0.4]} scale={scale}>
			{/* torso */}
			<mesh position={[0, -1.15, 0]} scale={[1, breathe, 1]}>
				<capsuleGeometry args={[0.55, 1.05, 6, 16]} />
				<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
			</mesh>
			{/* chest pack */}
			<mesh position={[0, -1.1, 0.5]}>
				<boxGeometry args={[0.7, 0.55, 0.3]} />
				<meshStandardMaterial color={SILVER} roughness={0.4} metalness={0.5} />
			</mesh>
			<Glow position={[0.18, -1.05, 0.68]} scale={0.5} color={alert > 0 ? ALARM : GOLD} opacity={(0.55 + 0.45 * alarm) * (0.6 + alert * 0.6)} />
			{/* suit tear (damage) */}
			{alert > 0 ? (
				<>
					<mesh position={[-0.3, -1.3, 0.52]} rotation={[0, 0, 0.5]}>
						<planeGeometry args={[0.34, 0.5]} />
						<meshBasicMaterial color="#23262E" />
					</mesh>
					<Glow position={[-0.3, -1.3, 0.6]} scale={0.9} color={ALARM} opacity={0.24 * alarm} />
				</>
			) : null}
			{/* arms */}
			<mesh position={[-1.0, -1.15, 0.05]} rotation={[0, 0, 1.05 + Math.sin(t * 0.8) * 0.12]}>
				<capsuleGeometry args={[0.17, 0.95, 4, 10]} />
				<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
			</mesh>
			<mesh position={[1.0, -1.15, 0.05]} rotation={[0, 0, -1.05 - Math.sin(t * 0.8 + 1) * 0.12]}>
				<capsuleGeometry args={[0.17, 0.95, 4, 10]} />
				<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
			</mesh>
			{/* legs */}
			<mesh position={[-0.34, -2.1, 0]} rotation={[0.25 + legRot, 0, 0.1]}>
				<capsuleGeometry args={[0.2, 0.8, 4, 10]} />
				<meshStandardMaterial color="#DDE3EE" roughness={0.55} />
			</mesh>
			<mesh position={[0.34, -2.1, 0]} rotation={[-0.2 + legRot, 0, -0.1]}>
				<capsuleGeometry args={[0.2, 0.8, 4, 10]} />
				<meshStandardMaterial color="#DDE3EE" roughness={0.55} />
			</mesh>
			{/* helmet */}
			<mesh position={[0, 0.28, 0]}>
				<sphereGeometry args={[0.78, 32, 24]} />
				<meshStandardMaterial color="#E8EDF5" roughness={0.2} metalness={0.8} emissive="#8A94A8" emissiveIntensity={0.14} />
			</mesh>
			<mesh position={[0, 0.26, 0.2]}>
				<sphereGeometry args={[0.64, 32, 24]} />
				<meshStandardMaterial map={visorTex} roughness={0.12} metalness={0.35} emissive="#0C1830" emissiveIntensity={0.5} />
			</mesh>
			<Glow position={[0.4, 0.6, 0.7]} scale={1.1} color={WHITE} opacity={0.5} />
			{alert > 0 ? <Glow position={[-0.6, 0.1, 0.6]} scale={2.0 + alarm} color={ALARM} opacity={0.3 * alarm} /> : null}
		</group>
	);
};

/** Diatomic molecule sprite pair (CO2 = linear red-grey-red, O2 = blue pair). */
const Molecule: React.FC<{position: [number, number, number]; scale: number; co2?: boolean; rotation?: [number, number, number]}> = ({position, scale, co2 = true, rotation = [0, 0, 0]}) => (
	<group position={position} rotation={rotation} scale={scale}>
		{co2 ? (
			<>
				<mesh position={[-0.5, 0, 0]}>
					<sphereGeometry args={[0.34, 12, 10]} />
					<meshStandardMaterial color={ALARM} roughness={0.4} emissive="#7A1A12" emissiveIntensity={0.5} />
				</mesh>
				<mesh position={[0, 0, 0]}>
					<sphereGeometry args={[0.3, 12, 10]} />
					<meshStandardMaterial color="#4A4E58" roughness={0.5} metalness={0.3} />
				</mesh>
				<mesh position={[0.5, 0, 0]}>
					<sphereGeometry args={[0.34, 12, 10]} />
					<meshStandardMaterial color={ALARM} roughness={0.4} emissive="#7A1A12" emissiveIntensity={0.5} />
				</mesh>
			</>
		) : (
			<>
				<mesh position={[-0.28, 0, 0]}>
					<sphereGeometry args={[0.32, 12, 10]} />
					<meshStandardMaterial color={COLD} roughness={0.35} emissive={COLD_DEEP} emissiveIntensity={0.6} />
				</mesh>
				<mesh position={[0.28, 0, 0]}>
					<sphereGeometry args={[0.32, 12, 10]} />
					<meshStandardMaterial color={COLD} roughness={0.35} emissive={COLD_DEEP} emissiveIntensity={0.6} />
				</mesh>
			</>
		)}
	</group>
);

// ---------------------------------------------------------------------------
// Mode scenes — each carries one eased camera-anchored staging + secondary life
// ---------------------------------------------------------------------------

/** S001 — wide cinematic reveal: damaged lander + astronaut on the plain, red dust. */
const DamagedLandingScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getMarsSkyTexture(), []);
	const ground = useMemo(() => getGroundTexture(5), []);
	const sun = useMemo(() => getGlowTexture(), []);
	return (
		<>
			<SkyBackdrop tex={sky} y={34} h={190} />
			<mesh position={[52, 34, -110]}>
				<planeGeometry args={[40, 40]} />
				<meshBasicMaterial map={sun} color="#FFD9A0" transparent opacity={0.85} depthWrite={false} />
			</mesh>
			<Ridges />
			<MarsGround tex={ground} />
			<Rocks t={t} />
			<Lander t={t} position={[5.2, -0.7, -14]} rotation={[0.06, -0.5, -0.1]} scale={1.6} />
			<Astronaut t={t} position={[-3.0, 1.9, -2.2]} rotation={[0, 0.55, 0]} scale={1.6} alert={1} />
			<DustRibbons t={t} count={8} />
			<DustMotes t={t} count={22} span={[60, 16, 44]} color={RUST_HI} size={0.14} opacity={0.5} centre={[0, 1, -14]} />
			{/* dust devil far off */}
			<mesh position={[-34, 4 + Math.sin(t * 0.5) * 0.6, -70]} rotation={[0, 0, 0.12]}>
				<cylinderGeometry args={[0.7, 1.8, 16, 8, 1, true]} />
				<meshBasicMaterial color={RUST_HI} transparent opacity={0.22 + 0.08 * Math.sin(t * 2)} side={THREE.DoubleSide} depthWrite={false} />
			</mesh>
			<directionalLight position={[46, 30, -30]} intensity={1.45} color="#FFE0B8" />
			<directionalLight position={[-18, 10, 26]} intensity={0.4} color={COLD} />
			<ambientLight intensity={0.62} color="#D8B098" />
		</>
	);
};

/** S002 — helmet close-up: alarm glow, dust wisps, visor reflecting the plain. */
const HelmetCloseupScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getMarsSkyTexture(), []);
	const alarm = 0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 3);
	return (
		<>
			<SkyBackdrop tex={sky} y={6} h={120} z={-60} />
			<Ridges color="#5A3038" z={-52} />
			<mesh position={[0, -7, -30]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[180, 180]} />
				<meshStandardMaterial color="#A85430" roughness={1} />
			</mesh>
			<group position={[0, -0.4 + Math.sin(t * 0.9) * 0.06, 0]}>
				<Astronaut t={t} position={[0, 0, 0]} rotation={[0, Math.sin(t * 0.35) * 0.1, 0]} scale={2.6} alert={1} />
			</group>
			<DustRibbons t={t} count={5} y={0.4} speed={1.7} opacity={0.24} />
			<DustMotes t={t} count={26} span={[26, 18, 14]} color="#E8B088" size={0.12} opacity={0.55} centre={[0, 1, -2]} />
			{/* alarm rim pulses on the helmet */}
			<Glow position={[-1.7, 1.9, 1.4]} scale={4 + alarm * 2.2} color={ALARM} opacity={0.3 * alarm} />
			<directionalLight position={[14, 10, 16]} intensity={1.35} color="#FFE8CC" />
			<directionalLight position={[-12, 4, 6]} intensity={0.55} color={ALARM} />
			<ambientLight intensity={0.66} color="#C8A898" />
		</>
	);
};

/** S003 — orbital comparison: thin Mars shell vs thick Earth shell + gauges. */
const AtmosphereOrbitScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const marsTex = useMemo(() => getMarsTexture(), []);
	const earthTex = useMemo(() => getEarthTexture(), []);
	const marsPulse = 1 + Math.sin(t * 1.4) * 0.012;
	const earthPulse = 1 + Math.sin(t * 1.4 + 1) * 0.03;
	const sweep = ease(clamp(p * 1.4, 0, 1));
	return (
		<>
			<StarPoints count={1100} seed={12} innerR={60} outerR={200} size={0.85} opacity={0.95} />
			<Glow position={[-70, 40, -150]} scale={130} color="#1A2A5E" opacity={0.5} />
			<Glow position={[80, -30, -160]} scale={110} color="#3A2450" opacity={0.4} />

			{/* Mars — small, thin shell */}
			<group position={[-10.5, 1.2, -14]}>
				<mesh rotation={[0.2, t * 0.12, 0.1]}>
					<sphereGeometry args={[6.4, 64, 44]} />
					<meshStandardMaterial map={marsTex} roughness={0.95} emissive="#2E1208" emissiveIntensity={0.3} />
				</mesh>
				<mesh scale={1.045 * marsPulse}>
					<sphereGeometry args={[6.4, 48, 32]} />
					<meshBasicMaterial color={RUST_HI} transparent opacity={0.16} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
				{/* thin shell ring highlight */}
				<mesh scale={1.075}>
					<sphereGeometry args={[6.4, 48, 32]} />
					<meshBasicMaterial color="#FFB088" transparent opacity={0.1 + 0.05 * Math.sin(t * 2)} side={THREE.BackSide} depthWrite={false} />
				</mesh>
			</group>

			{/* Earth — bigger, thick shell */}
			<group position={[11, -0.8, -20]} scale={1.5}>
				<mesh rotation={[0.3, t * 0.1, 0.05]}>
					<sphereGeometry args={[6.4, 64, 44]} />
					<meshStandardMaterial map={earthTex} roughness={0.7} emissive="#0C2C58" emissiveIntensity={0.35} />
				</mesh>
				<mesh scale={1.12 * earthPulse}>
					<sphereGeometry args={[6.4, 48, 32]} />
					<meshBasicMaterial color={COLD} transparent opacity={0.2} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
				<mesh scale={1.24 * earthPulse}>
					<sphereGeometry args={[6.4, 48, 32]} />
					<meshBasicMaterial color="#9FD8F2" transparent opacity={0.1} side={THREE.BackSide} depthWrite={false} />
				</mesh>
			</group>

			{/* pressure gauge arcs — Mars barely moves, Earth sweeps full */}
			<group position={[-10.5, 10.4, -12]}>
				<mesh rotation={[0, 0, 0]}>
					<torusGeometry args={[4.4, 0.22, 8, 64, Math.PI]} />
					<meshBasicMaterial color="#3A4252" />
				</mesh>
				<mesh rotation={[0, 0, Math.PI * (1 - 0.012 * sweep)]}>
					<torusGeometry args={[4.4, 0.3, 8, 24, Math.PI * 0.014 * sweep + 0.001]} />
					<meshBasicMaterial color={ALARM} />
				</mesh>
				<mesh position={[Math.cos(Math.PI * (1 - 0.012 * sweep)) * 4.4, Math.sin(Math.PI * (1 - 0.012 * sweep)) * 4.4, 0.2]} scale={0.5}>
					<sphereGeometry args={[0.6, 12, 10]} />
					<meshBasicMaterial color={ALARM} />
				</mesh>
			</group>
			<group position={[11, 11.6, -18]}>
				<mesh>
					<torusGeometry args={[5.2, 0.24, 8, 64, Math.PI]} />
					<meshBasicMaterial color="#3A4252" />
				</mesh>
				<mesh rotation={[0, 0, Math.PI * (1 - sweep)]}>
					<torusGeometry args={[5.2, 0.34, 8, 64, Math.PI * Math.max(sweep, 0.01)]} />
					<meshBasicMaterial color={COLD} />
				</mesh>
				<mesh position={[Math.cos(Math.PI * (1 - sweep)) * 5.2, Math.sin(Math.PI * (1 - sweep)) * 5.2, 0.2]} scale={0.55}>
					<sphereGeometry args={[0.6, 12, 10]} />
					<meshBasicMaterial color={ICE} />
				</mesh>
			</group>

			{/* comparison bar under Mars: 1% tick */}
			<group position={[-10.5, -6.4, -12]}>
				<mesh>
					<boxGeometry args={[9, 0.5, 0.2]} />
					<meshBasicMaterial color="#2A3040" />
				</mesh>
				<mesh position={[-4.5 + 0.09 * sweep, 0, 0.15]}>
					<boxGeometry args={[Math.max(0.18 * sweep, 0.1), 0.5, 0.2]} />
					<meshBasicMaterial color={ALARM} />
				</mesh>
			</group>

			<DustMotes t={t} count={14} span={[70, 40, 30]} color="#8FA8D8" size={0.08} opacity={0.3} centre={[0, 0, -20]} />
			<directionalLight position={[30, 18, 30]} intensity={1.4} color="#FFFFFF" />
			<directionalLight position={[-24, -8, 12]} intensity={0.4} color="#7F9CC4" />
			<ambientLight intensity={0.5} color="#5A6A8A" />
		</>
	);
};

/** S004 — CO2 swarm: molecules crowd the astronaut, scarce O2 drifts past. */
const Co2SwarmScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getMarsSkyTexture(), []);
	const labelTex = useMemo(() => getTextTexture('CO₂', '#FFD9CE', 'rgba(40,16,12,0.85)'), []);
	const mol = useMemo(() => {
		const rand = mulberry32(17);
		return Array.from({length: 26}, (_, i) => ({
			seedX: (rand() - 0.5) * 34,
			seedY: rand() * 12 - 2,
			seedZ: -4 - rand() * 26,
			sp: 0.4 + rand() * 0.9,
			ph: rand() * TWO_PI,
			s: 0.5 + rand() * 0.5,
			co2: i < 21,
		}));
	}, []);
	const o2 = useMemo(() => {
		const rand = mulberry32(41);
		return Array.from({length: 5}, () => ({
			seedX: (rand() - 0.5) * 30,
			seedY: rand() * 10 - 1,
			seedZ: -4 - rand() * 24,
			sp: 0.5 + rand() * 0.7,
			ph: rand() * TWO_PI,
			s: 0.55 + rand() * 0.35,
		}));
	}, []);
	const labelIn = smoothstep(0.35, 0.55, p) * (1 - smoothstep(0.9, 1, p) * 0.4);
	return (
		<>
			<SkyBackdrop tex={sky} y={14} h={150} z={-90} />
			<Ridges color="#4A2830" z={-70} />
			<mesh position={[0, -4.6, -20]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[220, 220]} />
				<meshStandardMaterial color="#A85430" roughness={1} />
			</mesh>
			<Astronaut t={t} position={[0, 1.5, 0]} rotation={[0, Math.sin(t * 0.4) * 0.12, 0]} scale={1.7} alert={1} />
			{mol.map((m, i) => {
				const drift = t * m.sp;
				const x = m.seedX + Math.sin(drift + m.ph) * 2.4;
				const y = m.seedY + Math.cos(drift * 0.8 + m.ph) * 1.6;
				const z = m.seedZ + Math.sin(drift * 0.6 + m.ph * 2) * 2;
				return <Molecule key={`c${i}`} position={[x, y, z]} scale={m.s} co2 rotation={[m.ph + drift * 0.5, drift * 0.7, 0]} />;
			})}
			{o2.map((m, i) => {
				const drift = t * m.sp;
				const x = m.seedX + Math.sin(drift + m.ph) * 3.2;
				const y = m.seedY + Math.cos(drift + m.ph) * 2.2;
				return <Molecule key={`o${i}`} position={[x, y, m.seedZ]} scale={m.s} co2={false} rotation={[0, drift, drift * 0.4]} />;
			})}
			{/* label sprite — the shot's single text element */}
			<mesh position={[0, 6.4, -2]} scale={[4.4 * labelIn, 2.2 * labelIn, 1]}>
				<planeGeometry args={[1, 1]} />
				<meshBasicMaterial map={labelTex} transparent opacity={labelIn} depthWrite={false} />
			</mesh>
			<DustRibbons t={t} count={4} y={-3.6} opacity={0.2} />
			<directionalLight position={[20, 16, 18]} intensity={1.3} color="#FFE0B8" />
			<directionalLight position={[-14, 6, 8]} intensity={0.5} color={ALARM} />
			<ambientLight intensity={0.6} color="#C8A088" />
		</>
	);
};

/** S007 — surface-level tracking across the frozen plain, day drifting to night. */
const ColdTrackingScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const frost = useMemo(() => getFrostTexture(), []);
	const skyDay = useMemo(() => getMarsSkyTexture(false), []);
	const skyNight = useMemo(() => getMarsSkyTexture(true), []);
	const night = smoothstep(0.45, 0.95, p);
	const twinkle = (i: number) => 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(t * 2.2 + i * 1.7)), 2);
	return (
		<>
			<SkyBackdrop tex={skyDay} y={30} h={190} />
			<mesh position={[0, 30, -119]}>
				<planeGeometry args={[460, 190]} />
				<meshBasicMaterial map={skyNight} transparent opacity={night} depthWrite={false} />
			</mesh>
			<StarPoints count={700} seed={21} innerR={70} outerR={200} size={0.8} opacity={night * 0.95} />
			<Ridges color="#3A2834" z={-95} />
			<mesh position={[0, -1.6, -40]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[320, 320]} />
				<meshStandardMaterial map={frost} roughness={0.9} metalness={0.05} />
			</mesh>
			{/* frost patches catching light */}
			{[[-16, -6], [-4, -14], [9, -9], [20, -18], [-26, -20]].map(([x, z], i) => (
				<mesh key={i} position={[x, -1.52, z]} rotation={[-Math.PI / 2, 0, i]}>
					<circleGeometry args={[2.4 + (i % 3), 20]} />
					<meshStandardMaterial color={ICE} roughness={0.25} metalness={0.1} transparent opacity={0.65} emissive={COLD_DEEP} emissiveIntensity={0.12 + twinkle(i) * 0.12} />
				</mesh>
			))}
			<Rocks t={t} seed={9} count={12} z={-14} />
			{/* foreground rock parallax */}
			<mesh position={[-10 + Math.sin(t * 0.4) * 0.2, -0.6, 6]} rotation={[0.2, 0.7, 0.1]} scale={2.6}>
				<icosahedronGeometry args={[1, 0]} />
				<meshStandardMaterial color="#6E3824" roughness={1} flatShading />
			</mesh>
			{/* low ground fog bands */}
			{[0, 1, 2].map((i) => (
				<mesh key={i} position={[-8 + i * 10 + Math.sin(t * 0.5 + i) * 2, -0.9 + i * 0.3, -16 - i * 8]} rotation={[0, 0, 0]}>
					<planeGeometry args={[34, 2.4]} />
					<meshBasicMaterial color={ICE} transparent opacity={0.1 + 0.05 * Math.sin(t + i)} depthWrite={false} />
				</mesh>
			))}
			{/* cold breath vapor puffs near camera */}
			{[0, 1].map((i) => (
				<Glow key={i} position={[6 - i * 12, -0.4, 2]} scale={[6 + Math.sin(t * 0.9 + i) * 1.4, 3, 1]} color={ICE} opacity={0.14 + 0.06 * Math.sin(t * 1.3 + i)} />
			))}
			<directionalLight position={[30, 14, -24]} intensity={1.2 - night * 0.8} color="#FFE0B8" />
			<directionalLight position={[-16, 10, 14]} intensity={0.35 + night * 0.3} color={COLD} />
			<ambientLight intensity={0.55 - night * 0.28} color="#B8A098" />
		</>
	);
};

/** S008 — macro: droplet freezes into a crystal, then sublimates to vapor. */
const WaterPhaseScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const ground = useMemo(() => getGroundTexture(8), []);
	const freeze = smoothstep(0.12, 0.5, p);
	const sublimate = smoothstep(0.55, 0.95, p);
	const dropSquash = 1 - freeze * 0.35;
	const crystalS = freeze * (1 - sublimate * 0.62);
	const vapor = sublimate;
	return (
		<>
			{/* macro stage: big rock surface */}
			<mesh position={[0, -3.2, -6]} rotation={[-Math.PI / 2 + 0.16, 0, 0]}>
				<planeGeometry args={[120, 90]} />
				<meshStandardMaterial map={ground} roughness={0.95} />
			</mesh>
			<mesh position={[-14, -1.6, -26]} rotation={[0, 0.5, 0]} scale={[10, 4, 7]}>
				<icosahedronGeometry args={[1, 1]} />
				<meshStandardMaterial color="#7A3E24" roughness={1} flatShading />
			</mesh>
			<mesh position={[16, -2, -30]} rotation={[0, -0.4, 0]} scale={[12, 5, 8]}>
				<icosahedronGeometry args={[1, 1]} />
				<meshStandardMaterial color="#8A4426" roughness={1} flatShading />
			</mesh>

			{/* water droplet → ice crystal */}
			<group position={[0, -1.4 + (1 - freeze) * 0.1, 0]}>
				{/* liquid droplet (surface tension blob) */}
				<mesh scale={[1.15 * dropSquash * (1 - sublimate), 1 * dropSquash * (1 - sublimate), 1.15 * dropSquash * (1 - sublimate)]}>
					<sphereGeometry args={[1.5, 32, 24]} />
					<meshPhysicalMaterial color="#9FE0F8" roughness={0.04} metalness={0.05} transmission={0.15} thickness={0.6} transparent opacity={0.96} emissive="#3A8AB8" emissiveIntensity={0.55} />
				</mesh>
				<Glow position={[0, -0.4, 0.8]} scale={2.2} color="#BFE8FF" opacity={0.4 * (1 - freeze)} />
				{/* ice crystal — growing octahedron cluster */}
				<mesh scale={crystalS} rotation={[0, t * 0.5, 0.2]}>
					<octahedronGeometry args={[2.1, 0]} />
					<meshStandardMaterial color={ICE} roughness={0.15} metalness={0.1} transparent opacity={0.92} emissive={COLD_DEEP} emissiveIntensity={0.35} flatShading />
				</mesh>
				{[0, 1, 2, 3].map((i) => (
					<mesh key={i} scale={crystalS * 0.55} position={[Math.cos((i / 4) * TWO_PI + t * 0.4) * 1.7, Math.sin(i * 2.1) * 0.7, Math.sin((i / 4) * TWO_PI + t * 0.4) * 1.7]} rotation={[t * 0.6 + i, i, 0]}>
						<octahedronGeometry args={[1, 0]} />
						<meshStandardMaterial color="#E8F4FF" roughness={0.2} transparent opacity={0.85} emissive={COLD} emissiveIntensity={0.25} flatShading />
					</mesh>
				))}
				{/* sparkle highlights while frozen */}
				<Glow position={[0.9, 1.1, 0.9]} scale={1.6 + Math.sin(t * 6) * 0.5} color="#FFFFFF" opacity={0.5 * freeze * (1 - sublimate)} />
				{/* sublimation vapor wisps rising */}
				{vapor > 0.02
					? [0, 1, 2, 3, 4].map((i) => {
							const rise = ((t * 0.7 + i * 0.37) % 1);
							return (
								<Glow
									key={i}
									position={[(i - 2) * 0.9 + Math.sin(t + i) * 0.5, 0.6 + rise * 6.5, (i % 3) - 1]}
									scale={[2.2 + rise * 3, 2.6 + rise * 3.4, 1]}
									color="#D8ECF8"
									opacity={vapor * (1 - rise) * 0.75}
								/>
							);
					  })
					: null}
			</group>

			<DustMotes t={t} count={14} span={[40, 20, 30]} color="#E8C8A0" size={0.1} opacity={0.35} centre={[0, 2, -12]} />
			<directionalLight position={[12, 16, 14]} intensity={1.4} color="#FFF0DC" />
			<directionalLight position={[-14, 6, 4]} intensity={0.6} color={COLD} />
			<ambientLight intensity={0.55} color="#C0A898" />
		</>
	);
};

/** S009 — Mars rotates away, colony lights glinting on the surface. */
const MarsRotateScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const marsTex = useMemo(() => getMarsTexture(), []);
	const colony = useMemo(() => {
		const rand = mulberry32(66);
		return Array.from({length: 9}, () => ({
			lat: (rand() - 0.5) * 1.2,
			lon: rand() * TWO_PI,
			s: 0.5 + rand() * 0.8,
		}));
	}, []);
	const drift = ease(p);
	return (
		<>
			<StarPoints count={1300} seed={33} innerR={50} outerR={190} size={0.9} opacity={1} />
			<Glow position={[-60, 30, -140]} scale={120} color="#1A2A5E" opacity={0.45} />
			<group position={[-2 - drift * 12, 0.5 - drift * 2, -26 - drift * 6]} scale={1 - drift * 0.18}>
				<mesh rotation={[0.25, t * 0.16 + p * 1.1, 0.12]}>
					<sphereGeometry args={[11, 96, 64]} />
					<meshStandardMaterial map={marsTex} roughness={0.95} emissive="#2E1208" emissiveIntensity={0.3} />
				</mesh>
				<mesh scale={1.03}>
					<sphereGeometry args={[11, 48, 32]} />
					<meshBasicMaterial color={RUST_HI} transparent opacity={0.15} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
				{/* colony habitat domes + lights on the surface */}
				{colony.map((c, i) => {
					const x = Math.cos(c.lon) * 11.05;
					const z = Math.sin(c.lon) * 11.05;
					const y = c.lat * 7;
					const facing = Math.cos(c.lon + t * 0.16 + p * 1.1) > -0.2;
					if (!facing) return null;
					const blink = 0.5 + 0.5 * Math.sin(t * 3 + i * 2);
					return (
						<group key={i} position={[x, y, z]}>
							<mesh scale={c.s}>
								<sphereGeometry args={[0.4, 12, 8, 0, TWO_PI, 0, Math.PI / 2]} />
								<meshStandardMaterial color="#D8E0EC" roughness={0.3} emissive={GOLD} emissiveIntensity={0.5} />
							</mesh>
							<Glow position={[0, 0.2, 0.4]} scale={1.6 + blink} color={GOLD} opacity={0.4 + blink * 0.4} />
						</group>
					);
				})}
			</group>
			{/* thin trajectory streak */}
			<mesh position={[6, 6, -30]} rotation={[0, 0, -0.4]}>
				<planeGeometry args={[26, 0.16]} />
				<meshBasicMaterial color={GOLD} transparent opacity={0.35 + 0.2 * Math.sin(t * 2)} depthWrite={false} />
			</mesh>
			<directionalLight position={[26, 14, 22]} intensity={1.45} color="#FFFFFF" />
			<directionalLight position={[-20, -6, 10]} intensity={0.35} color="#7F9CC4" />
			<ambientLight intensity={0.45} color="#4A5670" />
		</>
	);
};

/** S010 — planetary match cut: Mars exits, Venus emerges (loop hook to EP17). */
const VenusEmergeScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const marsTex = useMemo(() => getMarsTexture(), []);
	const venusTex = useMemo(() => getVenusTexture(), []);
	const flareTex = useMemo(() => getGlowTexture(), []);
	const e = ease(p);
	const marsX = 4 + e * 30;
	const marsY = 1 - e * 8;
	const venusIn = smoothstep(0.18, 0.7, p);
	return (
		<>
			<StarPoints count={1400} seed={44} innerR={50} outerR={200} size={0.95} opacity={1} />
			<Glow position={[-70, -20, -150]} scale={130} color="#2A1A4A" opacity={0.45} />

			{/* distant sun — small, warm, fully in frame */}
			<mesh position={[-26, 34, -150]}>
				<planeGeometry args={[16, 16]} />
				<meshBasicMaterial map={flareTex} color="#FFD9A0" transparent opacity={0.8} depthWrite={false} />
			</mesh>
			<mesh position={[-26, 34, -149]}>
				<planeGeometry args={[5, 5]} />
				<meshBasicMaterial color="#FFF6DC" transparent opacity={0.95} depthWrite={false} />
			</mesh>

			{/* Venus emerging — banded, hostile, big rim */}
			{venusIn > 0.015 ? (
			<group position={[2 - e * 2, -1 + venusIn * 1.5, -46 + venusIn * 10]} scale={0.4 + venusIn * 1.05}>
				<mesh rotation={[0.2, t * 0.1 + 1.4, 0.1]}>
					<sphereGeometry args={[12, 96, 64]} />
					<meshStandardMaterial map={venusTex} roughness={0.85} emissive="#5A4020" emissiveIntensity={0.35} />
				</mesh>
				<mesh scale={1.06}>
					<sphereGeometry args={[12, 48, 32]} />
					<meshBasicMaterial color="#FFE8B0" transparent opacity={0.2} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
				<Glow position={[-6, 6, 10]} scale={26} color="#FFF0C8" opacity={0.35 * venusIn} />
			</group>
			) : null}

			{/* Mars rotating out of frame (foreground, exits right) */}
			<group position={[marsX, marsY, -22]} scale={1.15}>
				<mesh rotation={[0.2, t * 0.14 + 2.2, 0.14]}>
					<sphereGeometry args={[11, 96, 64]} />
					<meshStandardMaterial map={marsTex} roughness={0.95} emissive="#2E1208" emissiveIntensity={0.3} />
				</mesh>
				<mesh scale={1.03}>
					<sphereGeometry args={[11, 48, 32]} />
					<meshBasicMaterial color={RUST_HI} transparent opacity={0.15} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
			</group>

			{/* cosmic whoosh streaks */}
			{[0, 1, 2, 3, 4].map((i) => {
				const sx = ((t * (18 + i * 6) + i * 40) % 140) - 70;
				return (
					<mesh key={i} position={[sx, 14 - i * 7, -60 - i * 8]} rotation={[0, 0, -0.12]}>
						<planeGeometry args={[16 + i * 4, 0.14]} />
						<meshBasicMaterial color={i % 2 ? GOLD : '#FFFFFF'} transparent opacity={0.3} depthWrite={false} />
					</mesh>
				);
			})}

			<directionalLight position={[-30, 20, 30]} intensity={1.5} color="#FFF4E0" />
			<directionalLight position={[24, -8, 14]} intensity={0.45} color={COLD} />
			<ambientLight intensity={0.5} color="#5A6280" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: MarsSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'damaged_landing') {
			// wide reveal: start low behind foreground, rise + push in
			camera.position.set(-6 + e * 5, 1.2 + e * 4.4, 34 - e * 12);
			camera.lookAt(1.5, 1.8 + e * 0.4, -12);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.018;
		} else if (mode === 'helmet_closeup') {
			// slow push into the helmet
			camera.position.set(Math.sin(p * 1.4) * 0.35, 1.4 - e * 0.15, 12.5 - e * 8.2);
			camera.lookAt(0, 1.15, 0);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.012;
		} else if (mode === 'atmosphere_orbit') {
			// orbital arc around the pair
			const a = -0.34 + e * 0.68;
			camera.position.set(Math.sin(a) * 40, 6 + Math.sin(p * Math.PI) * 3, Math.cos(a) * 40 - 6);
			camera.lookAt(0, 0.6, -16);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.02;
		} else if (mode === 'co2_swarm') {
			// gentle orbit around the crowded astronaut
			const a = 0.4 - e * 0.8;
			camera.position.set(Math.sin(a) * 17, 2.8 + Math.sin(p * Math.PI) * 1.0, Math.cos(a) * 17 - 2);
			camera.lookAt(0, 1.2, -1);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.016;
		} else if (mode === 'cold_tracking') {
			// surface-level lateral truck with parallax
			camera.position.set(-16 + e * 24, 1.4 + Math.sin(p * Math.PI) * 0.5, 17);
			camera.lookAt(-6 + e * 16, 0.4, -14);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.022;
		} else if (mode === 'water_phase') {
			// slow macro push onto the droplet
			camera.position.set(2.2 - e * 1.5, 2.6 - e * 1.4, 12 - e * 4.6);
			camera.lookAt(0, -0.7, 0);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.01;
		} else if (mode === 'mars_rotate') {
			// pull back as the planet turns away
			camera.position.set(0, 2 + e * 3, 34 + e * 14);
			camera.lookAt(-2 - e * 6, 0.5, -24);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.015;
		} else {
			// venus_emerge — continuing arc onto Venus (match cut)
			camera.position.set(-4 + e * 5, 3 - e * 1.5, 44 - e * 10);
			camera.lookAt(2 - e * 2, -0.5, -40);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.02;
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const MarsScene3D: React.FC<MarsScene3DProps> = (props) => {
	const {p, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: MarsSceneMode = props.sceneMode ?? 'damaged_landing';
	const space = mode === 'atmosphere_orbit' || mode === 'mars_rotate' || mode === 'venus_emerge';
	const bg = space ? VOID : mode === 'cold_tracking' ? '#241C26' : '#3A2432';
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 4, 30], fov: 50, near: 0.1, far: 700}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				{mode === 'damaged_landing' ? <DamagedLandingScene p={p} t={t} /> : null}
				{mode === 'helmet_closeup' ? <HelmetCloseupScene p={p} t={t} /> : null}
				{mode === 'atmosphere_orbit' ? <AtmosphereOrbitScene p={p} t={t} /> : null}
				{mode === 'co2_swarm' ? <Co2SwarmScene p={p} t={t} /> : null}
				{mode === 'cold_tracking' ? <ColdTrackingScene p={p} t={t} /> : null}
				{mode === 'water_phase' ? <WaterPhaseScene p={p} t={t} /> : null}
				{mode === 'mars_rotate' ? <MarsRotateScene p={p} t={t} /> : null}
				{mode === 'venus_emerge' ? <VenusEmergeScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#F5B942" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
