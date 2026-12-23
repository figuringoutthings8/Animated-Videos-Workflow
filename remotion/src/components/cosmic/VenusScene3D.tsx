import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {DustMotes, SoftSprite, StarPoints, easeInOut} from './AtmosphereShared';
import {clamp, mulberry32, smoothstep} from './textures';

export type VenusSceneMode =
	| 'venus_hero'
	| 'cloud_descent'
	| 'surface_heat'
	| 'lead_melt'
	| 'planet_split'
	| 'venus_to_space'
	| 'vacuum_float';

export interface VenusScene3DProps {
	sceneMode?: VenusSceneMode;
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
// Palette — hostile Venus: orange, yellow, brown + series gold
// ---------------------------------------------------------------------------

const VOID = '#07080C';
const GOLD = '#F4B544';
const GOLD_HI = '#FFD980';
const ORANGE = '#E8862E';
const EMBER = '#C96A2A';
const BROWN = '#6B3A1E';
const BROWN_DEEP = '#3E2113';
const HAZE = '#F2DCA0';
const ACID = '#E8D44A';
const WHITE = '#F5F7FF';
const ALARM = '#FF5A4A';
const COLD = '#6FA8DC';
const LEAD = '#9AA2B1';

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

/** Venus — cream-yellow toxic cloud bands (the EP16 match-cut planet). */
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
	for (let i = 0; i < 24; i++) {
		g.strokeStyle = `rgba(255,244,214,${0.14 + rand() * 0.24})`;
		g.lineWidth = 5 + rand() * 15;
		const y0 = rand() * 256;
		g.beginPath();
		g.moveTo(0, y0);
		g.bezierCurveTo(150, y0 + rand() * 30 - 15, 340, y0 + rand() * 30 - 15, 512, y0 + rand() * 20 - 10);
		g.stroke();
	}
	for (let i = 0; i < 10; i++) {
		g.strokeStyle = `rgba(201,106,42,${0.1 + rand() * 0.14})`;
		g.lineWidth = 3 + rand() * 7;
		const y0 = rand() * 256;
		g.beginPath();
		g.moveTo(0, y0);
		g.bezierCurveTo(170, y0 + rand() * 24 - 12, 340, y0 + rand() * 24 - 12, 512, y0 + rand() * 16 - 8);
		g.stroke();
	}
	return new THREE.CanvasTexture(c);
};

/** Compact Mars for the split comparison. */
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
	for (let i = 0; i < 70; i++) {
		const x = rand() * 512;
		const y = rand() * 256;
		const r = 2 + rand() * 9;
		g.fillStyle = rand() > 0.5 ? 'rgba(140,66,36,0.5)' : 'rgba(240,170,120,0.35)';
		g.beginPath();
		g.arc(x, y, r, 0, TWO_PI);
		g.fill();
	}
	return new THREE.CanvasTexture(c);
};

/** Venus basalt — dark crust with glowing orange crack veins (used as map + emissiveMap). */
const getVenusGroundTexture = (seed = 47): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 512;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 512, 512);
	grad.addColorStop(0, '#4A2412');
	grad.addColorStop(0.5, '#6B3A1E');
	grad.addColorStop(1, '#3E1D0E');
	g.fillStyle = grad;
	g.fillRect(0, 0, 512, 512);
	const rand = mulberry32(seed);
	for (let i = 0; i < 260; i++) {
		const x = rand() * 512;
		const y = rand() * 512;
		const r = 1 + rand() * 7;
		g.fillStyle = rand() > 0.5 ? 'rgba(30,14,7,0.55)' : 'rgba(140,80,44,0.3)';
		g.beginPath();
		g.arc(x, y, r, 0, TWO_PI);
		g.fill();
	}
	// glowing crack veins
	for (let i = 0; i < 34; i++) {
		g.strokeStyle = `rgba(255,140,40,${0.55 + rand() * 0.45})`;
		g.lineWidth = 1.5 + rand() * 4;
		g.shadowColor = 'rgba(255,120,30,0.9)';
		g.shadowBlur = 6;
		g.beginPath();
		let x0 = rand() * 512;
		let y0 = rand() * 512;
		g.moveTo(x0, y0);
		for (let k = 0; k < 5; k++) {
			x0 += rand() * 90 - 45;
			y0 += rand() * 90 - 45;
			g.lineTo(x0, y0);
		}
		g.stroke();
		g.shadowBlur = 0;
	}
	return new THREE.CanvasTexture(c);
};

/** Venus sky — oppressive orange haze gradient. */
const getVenusSkyTexture = (deep = false): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 64;
	c.height = 512;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 512);
	if (deep) {
		grad.addColorStop(0, '#1A0C04');
		grad.addColorStop(0.55, '#4A1E0A');
		grad.addColorStop(1, '#8A3A12');
	} else {
		grad.addColorStop(0, '#2A1408');
		grad.addColorStop(0.45, '#7A3410');
		grad.addColorStop(0.8, ORANGE);
		grad.addColorStop(1, '#F2B860');
	}
	g.fillStyle = grad;
	g.fillRect(0, 0, 64, 512);
	return new THREE.CanvasTexture(c);
};

/** Cloud deck — soft radial cream disc for descent layers. */
const getCloudTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	const grad = g.createRadialGradient(128, 128, 10, 128, 128, 126);
	grad.addColorStop(0, 'rgba(255,240,210,0.95)');
	grad.addColorStop(0.55, 'rgba(242,200,140,0.6)');
	grad.addColorStop(1, 'rgba(232,160,90,0)');
	g.fillStyle = grad;
	g.fillRect(0, 0, 256, 256);
	const rand = mulberry32(61);
	for (let i = 0; i < 40; i++) {
		g.fillStyle = `rgba(255,246,224,${0.1 + rand() * 0.2})`;
		g.beginPath();
		g.arc(rand() * 256, rand() * 256, 8 + rand() * 34, 0, TWO_PI);
		g.fill();
	}
	return new THREE.CanvasTexture(c);
};

/** Round soft sprite for glows. */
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

/** Text sprite — the shot's single in-scene label. */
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
	g.font = 'bold 48px Arial';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(label, 128, 66);
	return new THREE.CanvasTexture(c);
};

/** Visor — Venus horizon reflection (orange cloud arc + stars). */
const getVisorTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 256);
	grad.addColorStop(0, '#0C1424');
	grad.addColorStop(0.5, '#1A1420');
	grad.addColorStop(0.74, '#3A2414');
	grad.addColorStop(0.9, '#8A4A1E');
	grad.addColorStop(1, '#E89848');
	g.fillStyle = grad;
	g.fillRect(0, 0, 256, 256);
	const rand = mulberry32(9);
	for (let i = 0; i < 60; i++) {
		g.fillStyle = `rgba(245,247,255,${0.3 + rand() * 0.6})`;
		g.beginPath();
		g.arc(rand() * 256, rand() * 170, 0.6 + rand() * 1.5, 0, TWO_PI);
		g.fill();
	}
	g.fillStyle = 'rgba(242,200,140,0.55)';
	g.beginPath();
	g.ellipse(190, 210, 62, 26, -0.2, 0, TWO_PI);
	g.fill();
	g.fillStyle = 'rgba(255,217,128,0.5)';
	g.beginPath();
	g.ellipse(70, 54, 32, 15, -0.6, 0, TWO_PI);
	g.fill();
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

/** Venus basalt ground with glowing veins. */
const VenusGround: React.FC<{tex: THREE.CanvasTexture; y?: number; size?: number}> = ({tex, y = -1.6, size = 320}) => (
	<mesh position={[0, y, -40]} rotation={[-Math.PI / 2, 0, 0]}>
		<planeGeometry args={[size, size]} />
		<meshStandardMaterial map={tex} emissiveMap={tex} emissive="#FF7A28" emissiveIntensity={0.5} roughness={0.9} metalness={0.08} />
	</mesh>
);

/** Dark basalt rocks. */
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
					<meshStandardMaterial color={i % 3 === 0 ? '#2E170C' : '#4A2412'} roughness={1} flatShading />
				</mesh>
			))}
		</>
	);
};

/** Distant ridge silhouettes — volcanic horizon. */
const Ridges: React.FC<{color?: string; z?: number}> = ({color = '#2A1206', z = -95}) => (
	<>
		{[[-70, 16, 46], [-24, 22, 60], [30, 14, 50], [76, 19, 44]].map(([x, h, w], i) => (
			<mesh key={i} position={[x, -1.6 + h / 2 - 4, z - i * 6]} scale={[w / 14, h / 10, 1]}>
				<coneGeometry args={[7, 10, 5]} />
				<meshBasicMaterial color={color} />
			</mesh>
		))}
	</>
);

/** Heat shimmer bands — the surface's constant motion. */
const HeatShimmer: React.FC<{t: number; count?: number; y?: number; opacity?: number}> = ({t, count = 6, y = -0.6, opacity = 0.2}) => (
	<>
		{Array.from({length: count}, (_, i) => {
			const span = 80;
			const drift = ((i * 19 + t * (1.6 + (i % 3) * 0.7)) % span) - span / 2;
			const yy = y + (i % 4) * 0.9 + Math.sin(t * 2.4 + i * 1.7) * 0.22;
			return (
				<mesh key={i} position={[drift, yy, -8 - (i % 5) * 10]} rotation={[0, 0, Math.sin(t + i) * 0.03]}>
					<planeGeometry args={[18 + (i % 3) * 8, 0.7 + (i % 3) * 0.4]} />
					<meshBasicMaterial color={i % 2 ? ORANGE : GOLD_HI} transparent opacity={opacity * (0.55 + 0.45 * Math.sin(t * 3 + i * 2))} depthWrite={false} />
				</mesh>
			);
		})}
	</>
);

/** Rising embers — ambient life on the surface. */
const Embers: React.FC<{t: number; count?: number; centre?: [number, number, number]; span?: [number, number, number]}> = ({t, count = 18, centre = [0, 2, -14], span = [60, 18, 40]}) => (
	<DustMotes t={t} count={count} span={span} color="#FFA850" size={0.13} opacity={0.7} centre={centre} />
);

/** In-scene thermometer — red column climbs to 465°C. */
const Thermometer: React.FC<{heat: number; t: number; labelIn: number; labelTex: THREE.CanvasTexture}> = ({heat, t, labelIn, labelTex}) => {
	const fill = clamp(heat, 0, 1);
	const tubeH = 8.4;
	const fillH = tubeH * fill;
	return (
		<group position={[7.6, -1.5, -6]} rotation={[0, -0.24, 0]}>
			{/* stand */}
			<mesh position={[0, -0.4, 0]}>
				<boxGeometry args={[1.6, 0.4, 1.6]} />
				<meshStandardMaterial color="#3A2416" roughness={0.8} metalness={0.3} />
			</mesh>
			{/* glass tube */}
			<mesh position={[0, tubeH / 2 + 0.4, 0]}>
				<cylinderGeometry args={[0.5, 0.5, tubeH, 20, 1, true]} />
				<meshStandardMaterial color="#EAF4FF" roughness={0.08} metalness={0.1} transparent opacity={0.32} side={THREE.DoubleSide} />
			</mesh>
			{/* red column */}
			<mesh position={[0, 0.4 + fillH / 2, 0]} scale={[1, Math.max(fillH, 0.05) / tubeH, 1]}>
				<cylinderGeometry args={[0.34, 0.34, tubeH, 16]} />
				<meshStandardMaterial color={ALARM} emissive="#FF3A28" emissiveIntensity={0.75 + heat * 0.6} roughness={0.3} />
			</mesh>
			{/* bulb */}
			<mesh position={[0, 0.3, 0]}>
				<sphereGeometry args={[0.85, 24, 18]} />
				<meshStandardMaterial color={ALARM} emissive="#FF3A28" emissiveIntensity={0.9 + Math.sin(t * 4) * 0.2 * heat} roughness={0.3} />
			</mesh>
			<Glow position={[0, 0.3, 0]} scale={2.6 + heat * 1.6} color={ALARM} opacity={0.3 + heat * 0.4} />
			{/* tick marks */}
			{[0.25, 0.5, 0.75, 1].map((f, i) => (
				<mesh key={i} position={[0.62, 0.4 + tubeH * f, 0]}>
					<boxGeometry args={[0.34, 0.07, 0.07]} />
					<meshBasicMaterial color={WHITE} />
				</mesh>
			))}
			{/* label chip — single text element */}
			{labelIn > 0.01 ? (
				<mesh position={[0, tubeH + 1.9, 0]} scale={[4.6 * labelIn, 2.3 * labelIn, 1]}>
					<planeGeometry args={[1, 1]} />
					<meshBasicMaterial map={labelTex} transparent opacity={labelIn} depthWrite={false} />
				</mesh>
			) : null}
		</group>
	);
};

/** Lead sample — soft metal cube slumps into a molten pool. */
const LeadSample: React.FC<{melt: number; t: number}> = ({melt, t}) => {
	const m = clamp(melt, 0, 1);
	const squash = 1 - m * 0.78;
	const spread = 1 + m * 1.15;
	const rough = 0.42 - m * 0.34;
	return (
		<group position={[0, -0.35, 0]}>
			{/* molten pool spreading under the cube */}
			<mesh position={[0, -1.16 + m * 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={Math.max(m, 0.001) * 1.85}>
				<circleGeometry args={[1, 40]} />
				<meshStandardMaterial color="#B8C2CE" roughness={0.06} metalness={0.95} emissive="#FF8830" emissiveIntensity={0.25 + m * 0.35} />
			</mesh>
			{/* the lead cube — slumps and spreads */}
			<group scale={[spread, squash, spread]} rotation={[0, m * 0.4, 0]}>
				<mesh position={[0, -0.6 + (1 - squash) * 0.5, 0]}>
					<boxGeometry args={[2.4, 2.4, 2.4]} />
					<meshStandardMaterial color={LEAD} roughness={rough} metalness={0.9} emissive="#FF7A28" emissiveIntensity={m * 0.28} />
				</mesh>
			</group>
			{/* molten sag lobes */}
			{m > 0.15 ? (
				<>
					<mesh position={[-1.1 * spread, -1.0, 0.4]} scale={[0.9 * m, 0.5 * m, 0.9 * m]}>
						<sphereGeometry args={[1, 20, 14]} />
						<meshStandardMaterial color="#AEB8C4" roughness={0.1} metalness={0.95} emissive="#FF8830" emissiveIntensity={0.3} />
					</mesh>
					<mesh position={[1.0 * spread, -1.0, -0.3]} scale={[0.8 * m, 0.45 * m, 0.8 * m]}>
						<sphereGeometry args={[1, 20, 14]} />
						<meshStandardMaterial color="#AEB8C4" roughness={0.1} metalness={0.95} emissive="#FF8830" emissiveIntensity={0.3} />
					</mesh>
				</>
			) : null}
			{/* heat glow under the sample */}
			<Glow position={[0, -1.1, 0]} scale={[6 + Math.sin(t * 5) * 0.6, 3.4, 1]} color="#FF8830" opacity={0.35 + m * 0.45} />
			{/* rising heat wisps while melting */}
			{m > 0.1
				? [0, 1, 2].map((i) => {
						const rise = (t * 0.8 + i * 0.33) % 1;
						return (
							<Glow
								key={i}
								position={[(i - 1) * 1.1 + Math.sin(t * 2 + i) * 0.4, 0.6 + rise * 4.4, (i % 3) - 1]}
								scale={[1.6 + rise * 2, 2 + rise * 2.6, 1]}
								color="#FFC890"
								opacity={m * (1 - rise) * 0.5}
							/>
						);
				  })
				: null}
		</group>
	);
};

/** Small distant Sun — Venus is not the closest planet. */
const SunDisc: React.FC<{position: [number, number, number]; scale?: number; tex: THREE.CanvasTexture}> = ({position, scale = 1, tex}) => (
	<group position={position} scale={scale}>
		<mesh>
			<planeGeometry args={[14, 14]} />
			<meshBasicMaterial map={tex} color="#FFF0C8" transparent opacity={0.85} depthWrite={false} />
		</mesh>
		<mesh position={[0, 0, 0.1]}>
			<planeGeometry args={[6, 6]} />
			<meshBasicMaterial map={tex} color="#FFFFFF" transparent opacity={0.95} depthWrite={false} />
		</mesh>
	</group>
);

/** Procedural astronaut (EP15 proportions) — stand or slow float. */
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
			<mesh position={[0, -1.15, 0]} scale={[1, breathe, 1]}>
				<capsuleGeometry args={[0.55, 1.05, 6, 16]} />
				<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
			</mesh>
			<mesh position={[0, -1.1, 0.5]}>
				<boxGeometry args={[0.7, 0.55, 0.3]} />
				<meshStandardMaterial color="#C9D2E0" roughness={0.4} metalness={0.5} />
			</mesh>
			<Glow position={[0.18, -1.05, 0.68]} scale={0.5} color={alert > 0 ? ALARM : GOLD} opacity={(0.55 + 0.45 * alarm) * (0.6 + alert * 0.6)} />
			{alert > 0 ? (
				<>
					<mesh position={[-0.3, -1.3, 0.52]} rotation={[0, 0, 0.5]}>
						<planeGeometry args={[0.34, 0.5]} />
						<meshBasicMaterial color="#23262E" />
					</mesh>
					<Glow position={[-0.3, -1.3, 0.6]} scale={0.9} color={ALARM} opacity={0.24 * alarm} />
				</>
			) : null}
			<mesh position={[-1.0, -1.15, 0.05]} rotation={[0, 0, 1.05 + Math.sin(t * 0.8) * 0.12]}>
				<capsuleGeometry args={[0.17, 0.95, 4, 10]} />
				<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
			</mesh>
			<mesh position={[1.0, -1.15, 0.05]} rotation={[0, 0, -1.05 - Math.sin(t * 0.8 + 1) * 0.12]}>
				<capsuleGeometry args={[0.17, 0.95, 4, 10]} />
				<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
			</mesh>
			<mesh position={[-0.34, -2.1, 0]} rotation={[0.25 + legRot, 0, 0.1]}>
				<capsuleGeometry args={[0.2, 0.8, 4, 10]} />
				<meshStandardMaterial color="#DDE3EE" roughness={0.55} />
			</mesh>
			<mesh position={[0.34, -2.1, 0]} rotation={[-0.2 + legRot, 0, -0.1]}>
				<capsuleGeometry args={[0.2, 0.8, 4, 10]} />
				<meshStandardMaterial color="#DDE3EE" roughness={0.55} />
			</mesh>
			<mesh position={[0, 0.28, 0]}>
				<sphereGeometry args={[0.78, 32, 24]} />
				<meshStandardMaterial color="#E8EDF5" roughness={0.2} metalness={0.8} emissive="#8A94A8" emissiveIntensity={0.14} />
			</mesh>
			<mesh position={[0, 0.26, 0.2]}>
				<sphereGeometry args={[0.64, 32, 24]} />
				<meshStandardMaterial map={visorTex} roughness={0.12} metalness={0.35} emissive="#301808" emissiveIntensity={0.55} />
			</mesh>
			<Glow position={[0.4, 0.6, 0.7]} scale={1.1} color={WHITE} opacity={0.5} />
			{alert > 0 ? <Glow position={[-0.6, 0.1, 0.6]} scale={2.0 + alarm} color={ALARM} opacity={0.3 * alarm} /> : null}
		</group>
	);
};

// ---------------------------------------------------------------------------
// Mode scenes — one eased camera-anchored staging + secondary life each
// ---------------------------------------------------------------------------

/** S001 — hero Venus in golden clouds; slow orbital push. */
const VenusHeroScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const venusTex = useMemo(() => getVenusTexture(), []);
	const flare = useMemo(() => getGlowTexture(), []);
	const clouds = useMemo(() => {
		const rand = mulberry32(77);
		return Array.from({length: 7}, () => ({
			x: (rand() - 0.5) * 70,
			y: -6 + rand() * 22,
			z: -6 - rand() * 30,
			s: 26 + rand() * 34,
			sp: 0.5 + rand() * 1.1,
			op: 0.34 + rand() * 0.26,
		}));
	}, []);
	return (
		<>
			<StarPoints count={1300} seed={5} innerR={60} outerR={230} size={0.9} opacity={1} />
			<Glow position={[-80, 46, -170]} scale={150} color="#3A2408" opacity={0.55} />
			{/* sun flare */}
			<SunDisc position={[-30, 34, -150]} scale={1.6} tex={flare} />
			{/* hero Venus */}
			<group position={[5, 1.5, -52]}>
				<mesh rotation={[0.18, t * 0.08 + 0.6, 0.08]}>
					<sphereGeometry args={[17, 96, 64]} />
					<meshStandardMaterial map={venusTex} roughness={0.82} emissive="#5A4020" emissiveIntensity={0.4} />
				</mesh>
				<mesh scale={1.045}>
					<sphereGeometry args={[17, 48, 32]} />
					<meshBasicMaterial color="#FFE8B0" transparent opacity={0.2} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
				<mesh scale={1.1}>
					<sphereGeometry args={[17, 48, 32]} />
					<meshBasicMaterial color={GOLD} transparent opacity={0.1 + 0.04 * Math.sin(t * 1.6)} side={THREE.BackSide} depthWrite={false} />
				</mesh>
				<Glow position={[-7, 9, 14]} scale={44} color="#FFF0C8" opacity={0.32} />
			</group>
			{/* drifting foreground cloud puffs */}
			{clouds.map((c, i) => (
				<SoftSprite
					key={i}
					position={[c.x + Math.sin(t * c.sp + i) * 4 - p * 6, c.y + Math.cos(t * 0.6 + i) * 1.4, c.z]}
					scale={[c.s, c.s * 0.6, 1]}
					color="#F6E2B8"
					opacity={c.op}
				/>
			))}
			<DustMotes t={t} count={16} span={[80, 40, 40]} color="#FFD9A0" size={0.1} opacity={0.4} centre={[0, 4, -40]} />
			<directionalLight position={[-40, 26, 30]} intensity={1.5} color="#FFF4E0" />
			<directionalLight position={[30, -8, 14]} intensity={0.4} color="#E8A868" />
			<ambientLight intensity={0.5} color="#8A6A50" />
		</>
	);
};

/** S002 — orbital descent through sulfuric cloud decks into orange haze. */
const CloudDescentScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const cloudTex = useMemo(() => getCloudTexture(), []);
	const skyHi = useMemo(() => getVenusSkyTexture(false), []);
	const skyLo = useMemo(() => getVenusSkyTexture(true), []);
	const deep = smoothstep(0.35, 0.9, p);
	const decks = useMemo(() => {
		const rand = mulberry32(13);
		return Array.from({length: 7}, (_, i) => ({
			x: (rand() - 0.5) * 70,
			y: 15 - i * 6.5,
			z: -12 - rand() * 30,
			s: 30 + rand() * 34,
			sp: 0.4 + rand() * 0.9,
		}));
	}, []);
	return (
		<>
			{/* graded haze backdrop, upper cream → deep orange */}
			<SkyBackdrop tex={skyHi} y={20} h={220} z={-140} />
			<mesh position={[0, 20, -139]}>
				<planeGeometry args={[460, 220]} />
				<meshBasicMaterial map={skyLo} transparent opacity={deep} depthWrite={false} />
			</mesh>
			{/* cloud decks rising past the camera */}
			{decks.map((d, i) => (
				<SoftSprite
					key={i}
					position={[d.x + Math.sin(t * d.sp + i) * 3, d.y, d.z]}
					scale={[d.s, d.s * 0.55, 1]}
					color={i % 2 ? '#F6E2B8' : '#E8B878'}
					opacity={0.5 - i * 0.045}
				/>
			))}
			{/* acid droplets falling through frame */}
			{Array.from({length: 14}, (_, i) => {
				const ph = ((i * 0.17 + t * 0.5) % 1);
				const x = ((i * 61) % 90) - 45 + Math.sin(t + i) * 1.4;
				return (
					<mesh key={`d${i}`} position={[x, 26 - ph * 66, -8 - (i % 6) * 7]} rotation={[0, 0, 0.1]}>
						<planeGeometry args={[0.16, 1.6]} />
						<meshBasicMaterial color={ACID} transparent opacity={0.5 * (1 - Math.abs(ph - 0.5) * 1.4)} depthWrite={false} />
					</mesh>
				);
			})}
			{/* warning glow deep below — destination */}
			<Glow position={[0, -30, -46]} scale={[130, 70, 1]} color="#FF7A28" opacity={0.5 + deep * 0.45} />
			<Glow position={[0, -52, -60]} scale={[190, 90, 1]} color="#E86A18" opacity={0.55} />
			{/* wisps crossing */}
			{[0, 1, 2].map((i) => (
				<SoftSprite
					key={`w${i}`}
					position={[Math.sin(t * (0.7 + i * 0.3) + i * 2) * 24, 8 - i * 9 + Math.cos(t + i) * 1.4, -6 - i * 9]}
					scale={[34, 12, 1]}
					color="#F2DCA0"
					opacity={0.24}
				/>
			))}
			<DustMotes t={t} count={18} span={[60, 50, 30]} color="#F2DCA0" size={0.12} opacity={0.5} centre={[0, 4, -20]} />
			<directionalLight position={[16, 30, 18]} intensity={1.3} color="#FFE8C0" />
			<directionalLight position={[-14, -6, 10]} intensity={0.5} color="#E8862E" />
			<ambientLight intensity={0.62} color="#C89A6A" />
		</>
	);
};

/** S003 — glowing surface, ground-level track, thermometer climbs to 465°C. */
const SurfaceHeatScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const ground = useMemo(() => getVenusGroundTexture(5), []);
	const sky = useMemo(() => getVenusSkyTexture(false), []);
	const flare = useMemo(() => getGlowTexture(), []);
	const labelTex = useMemo(() => getTextTexture('465°C', '#FFD9CE', 'rgba(50,20,8,0.9)'), []);
	const heat = smoothstep(0.1, 0.72, p);
	const labelIn = smoothstep(0.5, 0.66, p) * (1 - smoothstep(0.93, 1, p) * 0.35);
	return (
		<>
			<SkyBackdrop tex={sky} y={34} h={200} />
			<Ridges color="#38160A" z={-95} />
			<VenusGround tex={ground} />
			<Rocks t={t} seed={7} count={13} z={-12} />
			{/* distant small sun — not the closest planet */}
			<SunDisc position={[46, 40, -150]} scale={0.8} tex={flare} />
			<Thermometer heat={heat} t={t} labelIn={labelIn} labelTex={labelTex} />
			<HeatShimmer t={t} count={7} />
			<Embers t={t} count={20} />
			{/* foreground rock parallax */}
			<mesh position={[-12 + Math.sin(t * 0.4) * 0.2, -0.7, 7]} rotation={[0.2, 0.7, 0.1]} scale={2.8}>
				<icosahedronGeometry args={[1, 0]} />
				<meshStandardMaterial color="#2E170C" roughness={1} flatShading />
			</mesh>
			<directionalLight position={[34, 18, -20]} intensity={1.35} color="#FFD8A8" />
			<directionalLight position={[-16, 8, 14]} intensity={0.5} color="#E8862E" />
			<ambientLight intensity={0.58} color="#B8825A" />
		</>
	);
};

/** S004 — lead melts on the hot slab; distant small Sun explains the heat. */
const LeadMeltScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const ground = useMemo(() => getVenusGroundTexture(9), []);
	const sky = useMemo(() => getVenusSkyTexture(true), []);
	const flare = useMemo(() => getGlowTexture(), []);
	const melt = smoothstep(0.22, 0.8, p);
	return (
		<>
			<SkyBackdrop tex={sky} y={26} h={190} />
			<Ridges color="#2A1206" z={-90} />
			<VenusGround tex={ground} />
			{/* slab stage */}
			<mesh position={[0, -1.5, 0]}>
				<boxGeometry args={[7, 1.4, 7]} />
				<meshStandardMaterial color="#241009" roughness={0.9} metalness={0.15} emissive="#FF6A20" emissiveIntensity={0.22 + melt * 0.3 + Math.sin(t * 5) * 0.05} />
			</mesh>
			<mesh position={[0, -0.78, 0]}>
				<boxGeometry args={[7.4, 0.24, 7.4]} />
				<meshStandardMaterial color="#3A1C0E" roughness={0.8} metalness={0.25} />
			</mesh>
			<LeadSample melt={melt} t={t} />
			{/* distant small sun — Venus isn't closest to the Sun */}
			<SunDisc position={[54, 44, -170]} scale={0.75} tex={flare} />
			<HeatShimmer t={t} count={6} y={-0.4} opacity={0.24} />
			<Embers t={t} count={16} centre={[0, 1, -8]} span={[40, 14, 26]} />
			<Rocks t={t} seed={15} count={10} z={-16} />
			<directionalLight position={[20, 22, 16]} intensity={1.4} color="#FFE0B8" />
			<directionalLight position={[-14, 6, 6]} intensity={0.55} color="#FF8830" />
			<ambientLight intensity={0.55} color="#A87850" />
		</>
	);
};

/** S005 handoff lives in the diagram; S007 — split-screen: Mars vs Venus. */
const PlanetSplitScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const marsTex = useMemo(() => getMarsTexture(), []);
	const venusTex = useMemo(() => getVenusTexture(), []);
	const seam = 0.55 + 0.45 * Math.sin(t * 3.4);
	return (
		<>
			<StarPoints count={1200} seed={51} innerR={60} outerR={210} size={0.85} opacity={0.95} />
			{/* half-field tints */}
			<mesh position={[-90, 0, -190]}>
				<planeGeometry args={[200, 340]} />
				<meshBasicMaterial color="#08101E" transparent opacity={0.8} depthWrite={false} />
			</mesh>
			<mesh position={[90, 0, -190]}>
				<planeGeometry args={[200, 340]} />
				<meshBasicMaterial color="#1A0E04" transparent opacity={0.8} depthWrite={false} />
			</mesh>
			{/* Mars — cold, thin air */}
			<group position={[-13.5, 1, -46]}>
				<mesh rotation={[0.24, t * 0.12 + 1.1, 0.1]}>
					<sphereGeometry args={[10.5, 80, 56]} />
					<meshStandardMaterial map={marsTex} roughness={0.95} emissive="#2E1208" emissiveIntensity={0.3} />
				</mesh>
				<mesh scale={1.04}>
					<sphereGeometry args={[10.5, 48, 32]} />
					<meshBasicMaterial color={COLD} transparent opacity={0.16} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
				{/* cold hazard pulse */}
				<mesh scale={1.16 + Math.sin(t * 2.2) * 0.03}>
					<sphereGeometry args={[10.5, 40, 28]} />
					<meshBasicMaterial color={COLD} transparent opacity={0.1 + 0.05 * Math.sin(t * 2.2)} side={THREE.BackSide} depthWrite={false} />
				</mesh>
			</group>
			{/* Venus — crushing heat */}
			<group position={[13.5, 1, -46]}>
				<mesh rotation={[0.2, t * 0.1 + 0.4, 0.08]}>
					<sphereGeometry args={[10.5, 80, 56]} />
					<meshStandardMaterial map={venusTex} roughness={0.84} emissive="#5A4020" emissiveIntensity={0.4} />
				</mesh>
				<mesh scale={1.045}>
					<sphereGeometry args={[10.5, 48, 32]} />
					<meshBasicMaterial color="#FFE8B0" transparent opacity={0.2} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
				</mesh>
				{/* heat hazard pulse */}
				<mesh scale={1.16 + Math.sin(t * 2.2 + Math.PI) * 0.03}>
					<sphereGeometry args={[10.5, 40, 28]} />
					<meshBasicMaterial color={ORANGE} transparent opacity={0.12 + 0.06 * Math.sin(t * 2.2 + Math.PI)} side={THREE.BackSide} depthWrite={false} />
				</mesh>
				<Glow position={[-5, 6, 10]} scale={26} color="#FFC890" opacity={0.3} />
			</group>
			{/* glowing divider seam */}
			<mesh position={[0, 2, -44]}>
				<planeGeometry args={[0.7, 74]} />
				<meshBasicMaterial color={GOLD} transparent opacity={0.75 * seam} depthWrite={false} />
			</mesh>
			<mesh position={[0, 2, -43.8]}>
				<planeGeometry args={[2.6, 78]} />
				<meshBasicMaterial color={GOLD_HI} transparent opacity={0.24 * seam} depthWrite={false} />
			</mesh>
			{/* crossing debris particles */}
			{Array.from({length: 8}, (_, i) => {
				const sx = ((t * (6 + i * 2) + i * 26) % 120) - 60;
				return (
					<mesh key={i} position={[sx, -14 + i * 5, -30 - (i % 4) * 8]}>
						<icosahedronGeometry args={[0.3 + (i % 3) * 0.2, 0]} />
						<meshStandardMaterial color={i % 2 ? '#8A97C4' : '#E8B878'} roughness={0.7} emissive={i % 2 ? '#2A4066' : '#7A4A18'} emissiveIntensity={0.5} />
					</mesh>
				);
			})}
			<directionalLight position={[-30, 18, 30]} intensity={1.2} color="#FFF0DC" />
			<directionalLight position={[30, -6, 20]} intensity={0.7} color="#FFB878" />
			<ambientLight intensity={0.5} color="#6A5A50" />
		</>
	);
};

/** S009 — Venus recedes and fades; black space opens; astronaut drifts in. */
const VenusToSpaceScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const venusTex = useMemo(() => getVenusTexture(), []);
	const e = ease(p);
	const fade = 1 - smoothstep(0.3, 0.85, p) * 0.88;
	const starIn = smoothstep(0.2, 0.7, p);
	const astroX = 17 - e * 11;
	return (
		<>
			<StarPoints count={1700} seed={64} innerR={36} outerR={230} size={1.0} opacity={starIn} />
			<Glow position={[-60, -20, -160]} scale={130} color="#241426" opacity={0.4 * starIn} />
			{/* receding Venus */}
			<group position={[-2 + e * 4, 2 - e * 3, -56 - e * 18]} scale={1 - e * 0.42}>
				<mesh rotation={[0.2, t * 0.1 + 0.9, 0.08]}>
					<sphereGeometry args={[18, 96, 64]} />
					<meshStandardMaterial map={venusTex} roughness={0.84} emissive="#5A4020" emissiveIntensity={0.4 * fade} transparent opacity={fade} />
				</mesh>
				{fade > 0.02 ? (
					<mesh scale={1.05}>
						<sphereGeometry args={[18, 48, 32]} />
						<meshBasicMaterial color="#FFE8B0" transparent opacity={0.2 * fade} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
					</mesh>
				) : null}
			</group>
			{/* astronaut drifting into the void */}
			{starIn > 0.05 ? (
				<Astronaut
					t={t}
					position={[astroX, -1 + Math.sin(t * 0.7) * 1.2, -14]}
					rotation={[0.3, -0.7 + e * 0.5, 0.5 + Math.sin(t * 0.5) * 0.16]}
					scale={2.7}
					pose="float"
				/>
			) : null}
			{/* drifting particles */}
			{Array.from({length: 10}, (_, i) => {
				const sx = ((t * (3 + i) + i * 31) % 110) - 55;
				return (
					<mesh key={i} position={[sx, 18 - i * 4.4, -50 - (i % 5) * 12]}>
						<icosahedronGeometry args={[0.24, 0]} />
						<meshStandardMaterial color="#C8B8A8" roughness={0.8} emissive="#4A3A2A" emissiveIntensity={0.4} />
					</mesh>
				);
			})}
			<directionalLight position={[26, 14, 26]} intensity={1.35} color="#FFF4E0" />
			<directionalLight position={[-22, -8, 10]} intensity={0.4} color="#8FA8D8" />
			<ambientLight intensity={0.45} color="#4A5670" />
		</>
	);
};

/** S010 — wide reveal: lone astronaut in the near-vacuum; loop hands to EP18. */
const VacuumFloatScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const venusTex = useMemo(() => getVenusTexture(), []);
	const marsTex = useMemo(() => getMarsTexture(), []);
	const e = ease(p);
	return (
		<>
			<StarPoints count={1700} seed={88} innerR={30} outerR={240} size={1.0} opacity={1} />
			<Glow position={[-70, 40, -170]} scale={140} color="#1A2440" opacity={0.45} />
			<Glow position={[80, -30, -180]} scale={120} color="#3A2030" opacity={0.4} />
			{/* distant planet dots — where we've been */}
			<group position={[-40, 26, -170]} scale={0.9}>
				<mesh rotation={[0.2, t * 0.14, 0]}>
					<sphereGeometry args={[7, 48, 32]} />
					<meshStandardMaterial map={venusTex} roughness={0.85} emissive="#5A4020" emissiveIntensity={0.5} />
				</mesh>
				<Glow position={[-2, 3, 6]} scale={22} color="#FFE8B0" opacity={0.4} />
			</group>
			<group position={[46, -24, -180]} scale={0.7}>
				<mesh rotation={[0.25, t * 0.12 + 2, 0.1]}>
					<sphereGeometry args={[7, 48, 32]} />
					<meshStandardMaterial map={marsTex} roughness={0.95} emissive="#2E1208" emissiveIntensity={0.5} />
				</mesh>
				<Glow position={[2, 2, 6]} scale={18} color="#FFB088" opacity={0.35} />
			</group>
			{/* the lone astronaut — slow tumble */}
			<Astronaut
				t={t}
				position={[Math.sin(t * 0.4) * 1.6 - p * 1.5, 0.6 + Math.cos(t * 0.5) * 1.4, -6]}
				rotation={[0.4 + t * 0.22, -0.4 + t * 0.3, 0.7 + Math.sin(t * 0.6) * 0.24]}
				scale={2.5}
				pose="float"
			/>
			{/* drifting debris/particles — near-vacuum motes */}
			{Array.from({length: 14}, (_, i) => {
				const sx = ((t * (2.4 + (i % 4)) + i * 23) % 130) - 65;
				const sy = 24 - ((i * 7 + t * 3) % 56);
				return (
					<mesh key={i} position={[sx, sy, -26 - (i % 6) * 12]} rotation={[t + i, t * 0.7, 0]}>
						<icosahedronGeometry args={[0.22 + (i % 3) * 0.14, 0]} />
						<meshStandardMaterial color="#B8A898" roughness={0.85} emissive="#3A3228" emissiveIntensity={0.35} />
					</mesh>
				);
			})}
			{/* thin trajectory streak */}
			<mesh position={[-8, 14, -60]} rotation={[0, 0, -0.32]}>
				<planeGeometry args={[30, 0.14]} />
				<meshBasicMaterial color={GOLD} transparent opacity={0.3 + 0.16 * Math.sin(t * 2)} depthWrite={false} />
			</mesh>
			<directionalLight position={[24, 16, 28]} intensity={1.4} color="#FFFFFF" />
			<directionalLight position={[-24, -8, 12]} intensity={0.4} color="#7F9CC4" />
			<ambientLight intensity={0.42} color="#4A5670" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: VenusSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'venus_hero') {
			// slow orbital push onto the planet
			camera.position.set(-4 + e * 6, 3 - e * 1.4, 46 - e * 14);
			camera.lookAt(5, 1.5, -52);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.018;
		} else if (mode === 'cloud_descent') {
			// continuous eased descent through the decks
			camera.position.set(Math.sin(p * 2.2) * 1.4, 24 - e * 44, 14);
			camera.lookAt(Math.sin(p * 2.2) * 1.2, 14 - e * 44, -34);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.02;
		} else if (mode === 'surface_heat') {
			// ground-level lateral track toward the thermometer
			camera.position.set(-14 + e * 20, 1.6 + Math.sin(p * Math.PI) * 0.5, 16);
			camera.lookAt(-4 + e * 16, 1.6, -12);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.02;
		} else if (mode === 'lead_melt') {
			// dolly-in onto the melting sample
			camera.position.set(2.8 - e * 1.8, 4.6 - e * 1.8, 18 - e * 7.5);
			camera.lookAt(0, 0.1, 0);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.012;
		} else if (mode === 'planet_split') {
			// lateral arc across the divider
			const a = -0.22 + e * 0.44;
			camera.position.set(Math.sin(a) * 46, 3.5 + Math.sin(p * Math.PI) * 2, Math.cos(a) * 46 - 6);
			camera.lookAt(0, 1, -46);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.016;
		} else if (mode === 'venus_to_space') {
			// pull-back reveal from planet to void
			camera.position.set(2 - e * 3, 2 + e * 3.4, 30 + e * 20);
			camera.lookAt(-2 + e * 4, 1 - e * 2, -60);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.02;
		} else {
			// vacuum_float — wide slow drift
			camera.position.set(-3 + e * 6, 1.6 + Math.sin(p * Math.PI) * 1.2, 42 + e * 6);
			camera.lookAt(0, 0.4, -8);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.014;
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const VenusScene3D: React.FC<VenusScene3DProps> = (props) => {
	const {p, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: VenusSceneMode = props.sceneMode ?? 'venus_hero';
	const space = mode === 'venus_hero' || mode === 'planet_split' || mode === 'venus_to_space' || mode === 'vacuum_float';
	const bg = space ? VOID : mode === 'cloud_descent' ? '#5A2810' : '#33180A';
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
				{mode === 'venus_hero' ? <VenusHeroScene p={p} t={t} /> : null}
				{mode === 'cloud_descent' ? <CloudDescentScene p={p} t={t} /> : null}
				{mode === 'surface_heat' ? <SurfaceHeatScene p={p} t={t} /> : null}
				{mode === 'lead_melt' ? <LeadMeltScene p={p} t={t} /> : null}
				{mode === 'planet_split' ? <PlanetSplitScene p={p} t={t} /> : null}
				{mode === 'venus_to_space' ? <VenusToSpaceScene p={p} t={t} /> : null}
				{mode === 'vacuum_float' ? <VacuumFloatScene p={p} t={t} /> : null}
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
