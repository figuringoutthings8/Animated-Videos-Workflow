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

export type ShipSceneMode =
	| 'ocean_sail'
	| 'season_orbit'
	| 'question_dusk'
	| 'plank_assembly'
	| 'twin_reveal'
	| 'theseus_overhead'
	| 'astronaut_mars';

export interface ShipScene3DProps {
	sceneMode?: ShipSceneMode;
	progressStart?: number;
	progressTotal?: number;
	/** 0 = first half of a shared path, 0.5 = second half, absent = full path. */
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
const TWO_PI = Math.PI * 2;

// ---------------------------------------------------------------------------
// Palette — philosophical ocean: dark ocean blue, wood brown, silver + series gold
// ---------------------------------------------------------------------------

const DEEP = '#071426';
const SEA = '#0D2440';
const WOOD = '#8B5A2B';
const WOOD_NEW = '#B07A45';
const WOOD_OLD = '#9A9186';
const SILVER = '#C9D2E0';
const GOLD = '#F5B942';
const GOLD_HI = '#FFD980';
const WHITE = '#F5F7FF';
const SUNSET = '#FF9E5E';
const TEAL = '#5FB0C9';
const VIOLET = '#C98BFF';

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

/** Hull plank texture — horizontal wooden strakes. */
const getPlankTexture = (base: string, seed = 1): THREE.CanvasTexture => {
	const w = 512;
	const h = 256;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	const rand = mulberry32(seed);
	g.fillStyle = base;
	g.fillRect(0, 0, w, h);
	for (let y = 0; y < h; y += 32) {
		const shade = 0.82 + rand() * 0.36;
		g.fillStyle = `rgba(${Math.round(96 * shade)},${Math.round(62 * shade)},${Math.round(30 * shade)},0.55)`;
		g.fillRect(0, y, w, 30);
		g.strokeStyle = 'rgba(30,17,7,0.85)';
		g.lineWidth = 3;
		g.strokeRect(0, y, w, 30);
		for (let k = 0; k < 6; k++) {
			g.strokeStyle = `rgba(40,24,10,${0.12 + rand() * 0.1})`;
			g.lineWidth = 1.4;
			const gy = y + 4 + rand() * 22;
			g.beginPath();
			g.moveTo(0, gy);
			g.bezierCurveTo(w * 0.3, gy + rand() * 6 - 3, w * 0.6, gy + rand() * 6 - 3, w, gy);
			g.stroke();
		}
	}
	return new THREE.CanvasTexture(c);
};

/** Sail cloth with a gold emblem. */
const getSailTexture = (faded = false): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.fillStyle = faded ? '#E6DFCF' : '#FFF6E0';
	g.fillRect(0, 0, 256, 256);
	g.fillStyle = faded ? '#CFC6B2' : '#EAD9B4';
	for (let y = 0; y < 256; y += 36) g.fillRect(0, y, 256, 9);
	g.fillStyle = faded ? '#A9B2C2' : GOLD;
	g.beginPath();
	for (let i = 0; i < 8; i++) {
		const a = (i * Math.PI) / 4;
		const r = i % 2 === 0 ? 52 : 22;
		const x = 128 + Math.cos(a) * r;
		const y = 128 + Math.sin(a) * r;
		if (i === 0) g.moveTo(x, y);
		else g.lineTo(x, y);
	}
	g.closePath();
	g.fill();
	return new THREE.CanvasTexture(c);
};

/** Vertical graded sky. */
const getSkyTexture = (top: string, mid: string, horizon: string): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 64;
	c.height = 512;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 512);
	grad.addColorStop(0, top);
	grad.addColorStop(0.55, mid);
	grad.addColorStop(1, horizon);
	g.fillStyle = grad;
	g.fillRect(0, 0, 64, 512);
	return new THREE.CanvasTexture(c);
};

/** Mars surface — banded orange rock with crater freckles. */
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
	const rand = mulberry32(19);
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

/** Astronaut visor — starfield + warm planet reflection. */
const getVisorTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 256);
	grad.addColorStop(0, '#0C1830');
	grad.addColorStop(0.55, '#122344');
	grad.addColorStop(0.78, '#2A2A44');
	grad.addColorStop(0.92, '#5A3A2A');
	grad.addColorStop(1, '#3A2A22');
	g.fillStyle = grad;
	g.fillRect(0, 0, 256, 256);
	const rand = mulberry32(5);
	for (let i = 0; i < 70; i++) {
		g.fillStyle = `rgba(245,247,255,${0.35 + rand() * 0.6})`;
		g.beginPath();
		g.arc(rand() * 256, rand() * 200, 0.6 + rand() * 1.6, 0, TWO_PI);
		g.fill();
	}
	const rg = g.createLinearGradient(0, 150, 0, 256);
	rg.addColorStop(0, 'rgba(224,138,80,0)');
	rg.addColorStop(0.6, 'rgba(224,138,80,0.35)');
	rg.addColorStop(1, 'rgba(240,170,120,0.9)');
	g.fillStyle = rg;
	g.fillRect(0, 170, 256, 86);
	g.fillStyle = 'rgba(245,247,255,0.5)';
	g.beginPath();
	g.ellipse(74, 62, 34, 16, -0.6, 0, TWO_PI);
	g.fill();
	return new THREE.CanvasTexture(c);
};

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

const Glow: React.FC<{position: [number, number, number]; scale: number | [number, number, number]; color: string; opacity: number}> = ({
	position,
	scale,
	color,
	opacity,
}) => <SoftSprite position={position} scale={scale} color={color} opacity={Math.max(0, Math.min(1, opacity))} />;

/** Moving foam streaks on the water. */
const WaveStreaks: React.FC<{t: number; count?: number; span?: number; y?: number; opacity?: number}> = ({
	t,
	count = 9,
	span = 60,
	y = -0.5,
	opacity = 0.14,
}) => (
	<>
		{Array.from({length: count}, (_, i) => {
			const drift = ((i * 13 + t * (1.6 + (i % 3) * 0.5)) % span) - span / 2;
			return (
				<mesh key={i} position={[drift, y, -4 - (i % 5) * 7 + Math.sin(t * 0.7 + i) * 1.5]} rotation={[-Math.PI / 2, 0, 0.18 + (i % 2) * 0.14]}>
					<planeGeometry args={[7 + (i % 3) * 3, 0.5]} />
					<meshBasicMaterial color={WHITE} transparent opacity={opacity * (0.7 + 0.3 * Math.sin(t * 2 + i))} depthWrite={false} />
				</mesh>
			);
		})}
	</>
);

/** Wooden ship — hull, masts, sails, side plank plates. */
const WoodenShip: React.FC<{
	position: [number, number, number];
	rotation?: [number, number, number];
	scale?: number;
	t: number;
	phase?: number;
	hullColor?: string;
	sailFaded?: boolean;
	plateColors?: string[];
	plateGlows?: number[];
	plateLifts?: number[];
	accent?: string;
	wake?: boolean;
	opacity?: number;
}> = ({
	position,
	rotation = [0, 0, 0],
	scale = 1,
	t,
	phase = 0,
	hullColor = WOOD,
	sailFaded = false,
	plateColors,
	plateGlows,
	plateLifts,
	accent = GOLD,
	wake = true,
	opacity = 1,
}) => {
	const plankTex = useMemo(() => getPlankTexture('#7A4E26', Math.round(scale * 100) + (sailFaded ? 7 : 3)), [scale, sailFaded]);
	const sailTex = useMemo(() => getSailTexture(sailFaded), [sailFaded]);
	const bob = Math.sin(t * 1.15 + phase) * 0.3;
	const roll = Math.sin(t * 0.9 + phase) * 0.045;
	const sailFlutter = Math.sin(t * 1.6 + phase) * 0.05;
	const plates = plateColors ?? Array.from({length: 6}, () => hullColor);
	const glows = plateGlows ?? Array.from({length: 6}, () => 0);
	const lifts = plateLifts ?? Array.from({length: 6}, () => 0);
	const op = opacity;

	return (
		<group position={[position[0], position[1] + bob, position[2]]} rotation={[rotation[0], rotation[1], rotation[2] + roll]} scale={scale}>
			<mesh position={[0, 1.6, 0]}>
				<boxGeometry args={[16, 3.4, 5]} />
				<meshStandardMaterial map={plankTex} color={hullColor} roughness={0.85} transparent={op < 1} opacity={op} />
			</mesh>
			<mesh position={[9.4, 1.8, 0]} rotation={[0, 0, -Math.PI / 4.4]}>
				<boxGeometry args={[4.4, 3, 4.2]} />
				<meshStandardMaterial map={plankTex} color={hullColor} roughness={0.85} transparent={op < 1} opacity={op} />
			</mesh>
			<mesh position={[-6.4, 4, 0]}>
				<boxGeometry args={[4, 2.6, 4.6]} />
				<meshStandardMaterial map={plankTex} color={hullColor} roughness={0.85} transparent={op < 1} opacity={op} />
			</mesh>
			<mesh position={[0, 3.55, 0]}>
				<boxGeometry args={[15.4, 0.3, 5.2]} />
				<meshStandardMaterial color="#8A5C34" roughness={0.75} transparent={op < 1} opacity={op} />
			</mesh>

			{/* side plank plates — swap / shimmer targets (both sides) */}
			{plates.map((col, i) => {
				const x = -6.6 + i * 2.65;
				const lift = lifts[i] ?? 0;
				const glow = glows[i] ?? 0;
				return (
					<React.Fragment key={i}>
						{[2.56, -2.56].map((z) => (
							<mesh key={z} position={[x, 1.55 + lift, z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
								<planeGeometry args={[2.4, 1.5]} />
								<meshStandardMaterial
									color={col}
									roughness={0.8}
									emissive={GOLD}
									emissiveIntensity={glow * 1.15}
									transparent={op < 1 || glow > 0.01}
									opacity={clamp(op + glow * 0.4, 0, 1)}
									side={THREE.DoubleSide}
								/>
							</mesh>
						))}
						{glow > 0.03 ? <Glow position={[x, 1.55 + lift, 3.1]} scale={[2.6, 1.8, 1]} color={GOLD_HI} opacity={glow * 0.7} /> : null}
					</React.Fragment>
				);
			})}

			{/* masts + sails */}
			{[-3.2, 2.6].map((mx, i) => (
				<group key={i} position={[mx, 3.6, 0]} rotation={[0, 0, sailFlutter * (i ? -1 : 1)]} scale={[1, Math.max(opacity, 0.001), 1]}>
					<mesh position={[0, 4.9, 0]}>
						<cylinderGeometry args={[0.28, 0.36, 9.6, 10]} />
						<meshStandardMaterial color="#3A2410" roughness={0.9} transparent={opacity < 1} opacity={opacity} />
					</mesh>
					<mesh position={[0.4, 5.1, 0.1]} rotation={[0, 0.24, 0]}>
						<planeGeometry args={[6, 5]} />
						<meshStandardMaterial map={sailTex} side={THREE.DoubleSide} roughness={0.85} emissive="#FFF0D2" emissiveIntensity={0.16} transparent={opacity < 1} opacity={opacity} />
					</mesh>
					<mesh position={[-0.3, 8, 0.1]} rotation={[0, -0.2, 0]}>
						<planeGeometry args={[4.4, 3.2]} />
						<meshStandardMaterial map={sailTex} side={THREE.DoubleSide} roughness={0.85} emissive="#FFF0D2" emissiveIntensity={0.16} transparent={opacity < 1} opacity={opacity} />
					</mesh>
				</group>
			))}

			{opacity > 0.6 ? <Glow position={[-6.4, 5.9, 1.8]} scale={3.6} color={accent} opacity={0.65 + 0.25 * Math.sin(t * 3.2 + phase)} /> : null}
			{opacity > 0.3 ? <Glow position={[0, -0.45, 0]} scale={[22, 6, 1]} color={accent} opacity={0.16 * opacity} /> : null}

			{wake && opacity > 0.3 ? (
				<>
					<Glow position={[-10.5, -0.35, 1.2]} scale={[10, 2.6, 1]} color={WHITE} opacity={0.14 + 0.05 * Math.sin(t * 3 + phase)} />
					<mesh position={[-9, -0.4, 0.8]} rotation={[-Math.PI / 2, 0, 0.06]}>
						<planeGeometry args={[9, 1.4]} />
						<meshBasicMaterial color={WHITE} transparent opacity={0.12 * opacity} depthWrite={false} />
					</mesh>
				</>
			) : null}
		</group>
	);
};

/** Graded sky backdrop with optional crossfading layers. */
const SkyBackdrop: React.FC<{layers: Array<{tex: THREE.CanvasTexture; opacity: number}>; z?: number}> = ({layers, z = -95}) => (
	<>
		{layers.map((l, i) => (
			<mesh key={i} position={[0, 40, z - i * 0.4]}>
				<planeGeometry args={[1600, 600]} />
				<meshBasicMaterial map={l.tex} transparent opacity={clamp(l.opacity, 0, 1)} depthWrite={false} />
			</mesh>
		))}
	</>
);

// ---------------------------------------------------------------------------
// Mode: ocean_sail — side-tracking sunset sail; one plank glows and swaps
// ---------------------------------------------------------------------------

const OceanSailScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getSkyTexture('#1B1638', '#7A3B54', '#FF9E5E'), []);
	const cycle = (t % 4.2) / 4.2;
	const swapWin = smoothstep(0.18, 0.34, cycle) * (1 - smoothstep(0.5, 0.66, cycle));
	const lift = Math.sin(clamp((cycle - 0.2) / 0.42, 0, 1) * Math.PI) * 0.55;
	const plateColors = Array.from({length: 6}, (_, i) => (i === 2 && cycle > 0.42 ? WOOD_NEW : WOOD));
	const plateGlows = Array.from({length: 6}, (_, i) => (i === 2 ? swapWin : 0));
	const plateLifts = Array.from({length: 6}, (_, i) => (i === 2 ? lift : 0));

	return (
		<>
			<SkyBackdrop layers={[{tex: sky, opacity: 1}]} />
			<Glow position={[16, 5.5, -88]} scale={10} color="#FFE9C4" opacity={0.95} />
			<Glow position={[16, 5.5, -88]} scale={34} color={SUNSET} opacity={0.55 + 0.06 * Math.sin(t * 1.4)} />
			<Glow position={[16, 5.5, -88]} scale={90} color="#FF7A4A" opacity={0.22} />

			<mesh position={[0, -0.6, -20]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[900, 700]} />
				<meshStandardMaterial color={SEA} roughness={0.58} metalness={0.18} />
			</mesh>
			<WaveStreaks t={t} count={10} />

			<WoodenShip position={[0, 0, 0]} t={t} hullColor={WOOD} plateColors={plateColors} plateGlows={plateGlows} plateLifts={plateLifts} />

			<Glow position={[14, -0.4, -46]} scale={[32, 9, 1]} color={SUNSET} opacity={0.17} />
			<DustMotes t={t} count={24} span={[50, 14, 40]} color="#FFD9A8" size={0.14} opacity={0.5} centre={[0, 6, -14]} />
			<BokehField t={t} count={10} z={-70} spread={[100, 26]} colors={[SUNSET, GOLD, '#FFC9A0']} sizeRange={[0.5, 1.4]} opacity={0.3} />

			<directionalLight position={[16, 8, -30]} intensity={1.35} color="#FFC08A" />
			<directionalLight position={[-12, 14, 12]} intensity={0.45} color="#8FA3E0" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: season_orbit — orbit while seasons change; planks replace one by one
// ---------------------------------------------------------------------------

const SEASON_KEYS = ['#FFE3B0', '#FFC98E', '#DCE9FF', '#FFF0C8'];

const SeasonOrbitScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const skies = useMemo(
		() => [
			getSkyTexture('#1C2E52', '#3E6E8C', '#FFD9A0'), // summer
			getSkyTexture('#241A3E', '#8C4E38', '#FFAB66'), // autumn
			getSkyTexture('#152238', '#4E6E8C', '#D8E6F5'), // winter
			getSkyTexture('#1A3050', '#3E8C74', '#FFE0B0'), // spring
		],
		[]
	);
	const seg = clamp(p * 3.4, 0, 3.55);
	const w = [0, 1, 2, 3].map((i) => clamp(1 - Math.abs(seg - i) / 0.5, 0, 1));
	if (seg <= 0.5) w[0] = 1;

	const keyMix = new THREE.Color(0, 0, 0);
	w.forEach((wi, i) => keyMix.add(new THREE.Color(SEASON_KEYS[i]).multiplyScalar(wi)));
	const keyHex = `#${keyMix.getHexString()}`;

	const plateColors: string[] = [];
	const plateGlows: number[] = [];
	const plateLifts: number[] = [];
	for (let i = 0; i < 6; i++) {
		const s0 = 0.1 + i * 0.12;
		const local = clamp((p - s0) / 0.1, 0, 1);
		const glow = local > 0 && local < 1 ? Math.sin(local * Math.PI) : 0;
		plateColors.push(p > s0 + 0.06 ? WOOD_NEW : WOOD);
		plateGlows.push(glow);
		plateLifts.push(Math.sin(local * Math.PI) * 0.4);
	}

	const seasonIdx = clamp(Math.round(seg), 0, 3);
	const particleColors = ['#FFE9A8', '#E8A24C', '#FFFFFF', '#F5C8D8'];
	const parts = useMemo(() => {
		const rand = mulberry32(23);
		return Array.from({length: 42}, () => ({
			x: (rand() - 0.5) * 56,
			y: rand() * 26,
			z: (rand() - 0.5) * 40,
			s: 0.14 + rand() * 0.2,
			ph: rand() * TWO_PI,
			sp: 0.5 + rand(),
		}));
	}, []);

	return (
		<>
			<SkyBackdrop layers={skies.map((tex, i) => ({tex, opacity: w[i] ?? 0}))} />
			<Glow position={[18, 6, -88]} scale={80} color={keyHex} opacity={0.3} />

			<mesh position={[0, -0.6, -20]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[900, 700]} />
				<meshStandardMaterial color={SEA} roughness={0.6} metalness={0.16} />
			</mesh>
			<WaveStreaks t={t} count={9} opacity={0.12} />

			<WoodenShip position={[0, 0, 0]} t={t} hullColor={WOOD} plateColors={plateColors} plateGlows={plateGlows} plateLifts={plateLifts} />

			{parts.map((pt, i) => {
				const fall = seasonIdx === 1 ? 2.6 : seasonIdx === 2 ? 1.6 : 1.1;
				const y = ((pt.y - t * fall * pt.sp + 40) % 28) - 2;
				return (
					<SoftSprite
						key={i}
						position={[pt.x + Math.sin(t * pt.sp + pt.ph) * 2.4, y, pt.z]}
						scale={pt.s * (seasonIdx === 2 ? 1 : 1.6)}
						color={particleColors[seasonIdx]}
						opacity={0.75}
					/>
				);
			})}

			<DustMotes t={t} count={20} span={[50, 14, 40]} color={keyHex} size={0.13} opacity={0.4} centre={[0, 6, -10]} />
			<BokehField t={t} count={8} z={-70} spread={[90, 24]} colors={[keyHex, GOLD]} sizeRange={[0.4, 1.1]} opacity={0.26} />

			<directionalLight position={[12, 18, 8]} intensity={1.15} color={keyHex} />
			<directionalLight position={[-14, 8, -10]} intensity={0.4} color="#7C93D6" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: question_dusk — the ship, every plank new; slow push, question tension
// ---------------------------------------------------------------------------

const QuestionDuskScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getSkyTexture('#0D1230', '#2A2B58', '#8A5A64'), []);
	const plateGlows = Array.from({length: 6}, (_, i) => {
		const c = 0.22 + i * 0.115;
		return clamp(1 - Math.abs(p - c) / 0.07, 0, 1) * 0.85;
	});
	const plateColors = Array.from({length: 6}, () => WOOD_NEW);

	return (
		<>
			<SkyBackdrop layers={[{tex: sky, opacity: 1}]} />
			<Glow position={[-14, 4, -88]} scale={60} color="#C96A5A" opacity={0.3} />
			<StarPoints count={300} seed={12} innerR={60} outerR={140} size={0.7} opacity={0.55} />

			<mesh position={[0, -0.6, -20]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[900, 700]} />
				<meshStandardMaterial color="#0B1D36" roughness={0.55} metalness={0.2} />
			</mesh>
			<WaveStreaks t={t} count={9} opacity={0.1} />

			<WoodenShip position={[0, 0, 0]} t={t} hullColor={WOOD_NEW} plateColors={plateColors} plateGlows={plateGlows} />

			<Glow position={[-6.4, 6, 2.4]} scale={7} color={GOLD} opacity={0.35 + 0.3 * Math.sin(t * 2.2)} />
			<Glow position={[8, -0.4, 6]} scale={[26, 7, 1]} color={GOLD} opacity={0.1 + 0.04 * Math.sin(t * 2.2)} />

			<DustMotes t={t} count={24} span={[54, 14, 36]} color="#C9D2F5" size={0.13} opacity={0.5} centre={[0, 6, -8]} />
			<BokehField t={t} count={9} z={-64} spread={[90, 26]} colors={['#C9A0E8', GOLD, '#8FA3E0']} sizeRange={[0.4, 1.2]} opacity={0.28} />

			<directionalLight position={[-14, 10, -16]} intensity={0.85} color="#E8A08A" />
			<directionalLight position={[12, 14, 10]} intensity={0.5} color="#8FA3E0" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: plank_assembly — discarded planks fly together into the second ship
// ---------------------------------------------------------------------------

const PlankAssemblyScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getSkyTexture('#141A3C', '#38406E', '#C98A6A'), []);
	const flight = useMemo(() => {
		const rand = mulberry32(31);
		return Array.from({length: 12}, (_, i) => ({
			i,
			from: [(rand() - 0.5) * 14 - 4, 1.5 + rand() * 6, 5 + rand() * 6] as [number, number, number],
			to: [-6.6 + (i % 6) * 2.65, 1.1 + Math.floor(i / 6) * 1.4, i % 2 === 0 ? 2.5 : -2.5] as [number, number, number],
			rot: rand() * TWO_PI,
		}));
	}, []);
	const hullIn = smoothstep(0.3, 0.52, p);

	return (
		<>
			<SkyBackdrop layers={[{tex: sky, opacity: 1}]} />
			<Glow position={[22, 5, -88]} scale={70} color={SUNSET} opacity={0.3} />

			<mesh position={[0, -0.6, -20]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[900, 700]} />
				<meshStandardMaterial color={SEA} roughness={0.6} metalness={0.16} />
			</mesh>
			<WaveStreaks t={t} count={9} opacity={0.12} />

			{/* original ship keeps sailing on the left */}
			<WoodenShip position={[-8.5, 0, 2]} scale={0.8} t={t} phase={1.4} hullColor={WOOD} />

			{/* discarded planks arc into the second hull */}
			{/* second ship forming on the right — planks arc in and snap into ITS hull */}
			<group position={[8.5, 0, -6]} scale={0.85}>
				{flight.map((f) => {
					const s0 = 0.06 + f.i * 0.05;
					const a = clamp((p - s0) / 0.16, 0, 1);
					if (a <= 0 || a >= 1) return null;
					const e = ease(a);
					// start world-left of the group, land on the local hull plate
					const fx = f.from[0] - 8.5;
					const fy = f.from[1];
					const fz = f.from[2] + 6;
					const x = fx + (f.to[0] - fx) * e;
					const y = fy + (f.to[1] - fy) * e + Math.sin(e * Math.PI) * 4;
					const z = fz + (f.to[2] - fz) * e;
					const snap = clamp((a - 0.86) / 0.14, 0, 1);
					return (
						<React.Fragment key={f.i}>
							<mesh position={[x, y, z]} rotation={[f.rot * (1 - e), f.rot * (1 - e) * 0.6, e * 0.1]}>
								<boxGeometry args={[2.4, 0.35, 1.3]} />
								<meshStandardMaterial color={WOOD} roughness={0.85} emissive={GOLD} emissiveIntensity={(1 - snap) * 0.35} />
							</mesh>
							{snap > 0 && snap < 1 ? <Glow position={[x, y, z]} scale={[2.8, 2, 1]} color={GOLD_HI} opacity={(1 - snap) * 0.7} /> : null}
						</React.Fragment>
					);
				})}
				<WoodenShip
					position={[0, 0, 0]}
					t={t}
					phase={2.6}
					hullColor={WOOD_OLD}
					sailFaded
					wake={false}
					opacity={hullIn}
					plateColors={Array.from({length: 6}, () => (hullIn > 0.6 ? WOOD_OLD : WOOD))}
				/>
			</group>
			<Glow position={[2, -0.4, 12]} scale={[46, 14, 1]} color="#C98A5A" opacity={0.16} />
			<Glow position={[8.5, 3, -6]} scale={[24, 12, 1]} color={GOLD} opacity={0.12 + (p > 0.1 && p < 0.95 ? 0.1 * Math.sin(t * 4) : 0)} />
			<Glow position={[8.5, -0.4, -6]} scale={[20, 6, 1]} color={GOLD_HI} opacity={0.14 * hullIn} />

			<DustMotes t={t} count={26} span={[56, 16, 40]} color="#FFD9A8" size={0.14} opacity={0.5} centre={[4, 6, -6]} />
			<BokehField t={t} count={9} z={-66} spread={[94, 26]} colors={[SUNSET, GOLD]} sizeRange={[0.4, 1.2]} opacity={0.28} />

			<directionalLight position={[18, 12, -18]} intensity={1.1} color="#FFC08A" />
			<directionalLight position={[-10, 16, 12]} intensity={0.5} color="#8FA3E0" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: twin_reveal — split-screen reveal of the two ships
// ---------------------------------------------------------------------------

const TwinRevealScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getSkyTexture('#161A3E', '#384468', '#E8B088'), []);
	const seam = smoothstep(0.12, 0.34, p);
	const shipIn = smoothstep(0.32, 0.62, p);
	const splitTint = smoothstep(0.4, 0.75, p);

	return (
		<>
			<SkyBackdrop layers={[{tex: sky, opacity: 1}]} />
			<Glow position={[0, 7, -88]} scale={80} color="#C98A6A" opacity={0.26} />
			<Glow position={[0, -0.4, 10]} scale={[44, 13, 1]} color="#9FB4D6" opacity={0.15} />

			<mesh position={[0, -0.6, -20]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[900, 700]} />
				<meshStandardMaterial color={SEA} roughness={0.58} metalness={0.18} />
			</mesh>
			<WaveStreaks t={t} count={10} opacity={0.13} />

			<WoodenShip position={[-7.5, 0, 3]} scale={0.66} t={t} hullColor={WOOD} />

			{shipIn > 0.01 ? (
				<WoodenShip position={[7.5 - (1 - shipIn) * 7.5, 0, -3]} scale={0.66} t={t} phase={1.9} hullColor={WOOD_OLD} sailFaded opacity={shipIn} />
			) : null}

			{seam > 0.02 ? (
				<>
					<mesh position={[0, 12 * seam, -6]} scale={[1, seam, 1]}>
						<boxGeometry args={[0.35, 24, 0.35]} />
						<meshBasicMaterial color={WHITE} transparent opacity={0.85} depthWrite={false} />
					</mesh>
					<Glow position={[0, 12 * seam, -5.5]} scale={[4.5, 26 * seam, 1]} color="#BFDCF5" opacity={0.55} />
					<Glow position={[0, 12 * seam, -5.5]} scale={[10, 30 * seam, 1]} color={GOLD} opacity={0.2} />
				</>
			) : null}

			{splitTint > 0.02 ? (
				<>
					<mesh position={[-30, 14, -12]}>
						<planeGeometry args={[60, 60]} />
						<meshBasicMaterial color={SUNSET} transparent opacity={0.05 * splitTint} depthWrite={false} />
					</mesh>
					<mesh position={[30, 14, -12]}>
						<planeGeometry args={[60, 60]} />
						<meshBasicMaterial color="#8FB8E8" transparent opacity={0.06 * splitTint} depthWrite={false} />
					</mesh>
				</>
			) : null}

			<DustMotes t={t} count={24} span={[60, 16, 40]} color="#FFD9A8" size={0.14} opacity={0.45} centre={[0, 7, -10]} />
			<BokehField t={t} count={9} z={-68} spread={[100, 26]} colors={[SUNSET, '#8FB8E8', GOLD]} sizeRange={[0.4, 1.2]} opacity={0.26} />

			<directionalLight position={[14, 14, -14]} intensity={1.35} color="#FFC9A0" />
			<directionalLight position={[-12, 14, 12]} intensity={0.5} color="#8FA3E0" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: theseus_overhead — wide overhead; components glow four identity colours
// ---------------------------------------------------------------------------

const CRITERIA = [SILVER, GOLD, TEAL, VIOLET];

const TheseusOverheadScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const sky = useMemo(() => getSkyTexture('#0C1230', '#1E2A54', '#4A4E80'), []);
	const glowsFor = (offset: number) =>
		CRITERIA.map((_, k) => {
			const c = 0.16 + k * 0.19 + offset;
			return clamp(1 - Math.abs(p - c) / 0.085, 0, 1);
		});
	const gA = glowsFor(0);
	const gB = glowsFor(0.095);

	return (
		<>
			<SkyBackdrop layers={[{tex: sky, opacity: 1}]} />
			<StarPoints count={500} seed={9} innerR={70} outerR={150} size={0.75} opacity={0.6} />
			<Glow position={[0, 3, -90]} scale={110} color="#2A3A70" opacity={0.4} />

			<mesh position={[0, -0.6, -10]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[900, 700]} />
				<meshStandardMaterial color="#10284A" roughness={0.6} metalness={0.12} />
			</mesh>
			<Glow position={[-6.5, 1.2, 0]} scale={[34, 16, 1]} color={GOLD} opacity={0.3} />
			<Glow position={[6.5, 1.2, 0]} scale={[34, 16, 1]} color={SILVER} opacity={0.3} />
			<Glow position={[0, 10, 6]} scale={[130, 90, 1]} color="#3E5C96" opacity={0.28} />

			<WoodenShip position={[-6.5, 0, 0]} scale={0.55} t={t} hullColor={WOOD} wake={false} />
			<WoodenShip position={[6.5, 0, 0]} scale={0.55} t={t} phase={2.2} hullColor={WOOD_OLD} sailFaded wake={false} />

			{[-6.5, 6.5].map((xBase, row) =>
				CRITERIA.map((col, k) => {
					const g = (row === 0 ? gA : gB)[k];
					return (
						<React.Fragment key={`${row}-${k}`}>
							<Glow position={[xBase - 3 + k * 2, 2.8, 0]} scale={[4.6, 3.4, 1]} color={col} opacity={g * 0.95} />
							{g > 0.05 ? (
								<mesh position={[xBase - 3 + k * 2, 1.7, 2.62]}>
									<planeGeometry args={[2.2, 1.3]} />
									<meshBasicMaterial color={col} transparent opacity={g * 0.75} depthWrite={false} />
								</mesh>
							) : null}
						</React.Fragment>
					);
				})
			)}

			<WaveStreaks t={t} count={9} span={90} opacity={0.1} />
			<DustMotes t={t} count={22} span={[60, 12, 40]} color="#C9D2F5" size={0.13} opacity={0.45} centre={[0, 6, -6]} />
			<BokehField t={t} count={8} z={-70} spread={[110, 30]} colors={[SILVER, GOLD, TEAL, VIOLET]} sizeRange={[0.4, 1.1]} opacity={0.24} />

			<directionalLight position={[10, 26, 14]} intensity={1.45} color="#DCE4FF" />
			<directionalLight position={[-14, 10, -8]} intensity={0.5} color={GOLD} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: astronaut_mars — ships fade to starfield, astronaut above Mars, push in
// ---------------------------------------------------------------------------

const AstronautMarsScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const marsTex = useMemo(() => getMarsTexture(), []);
	const visorTex = useMemo(() => getVisorTexture(), []);
	const shipsOut = 1 - smoothstep(0.06, 0.3, p);
	const astroIn = smoothstep(0.16, 0.4, p);
	const float = Math.sin(t * 0.85) * 0.14;
	const tilt = Math.sin(t * 0.6) * 0.05;

	return (
		<>
			<StarPoints count={1500} seed={4} innerR={40} outerR={160} size={0.9} opacity={1} />
			<Glow position={[-30, 20, -120]} scale={140} color="#1A2A5E" opacity={0.5} />
			<Glow position={[36, -10, -130]} scale={120} color="#3A2A5E" opacity={0.4} />

			<mesh position={[0, -66, -16]}>
				<sphereGeometry args={[58, 96, 64]} />
				<meshStandardMaterial map={marsTex} roughness={0.95} emissive="#2E1208" emissiveIntensity={0.28} />
			</mesh>
			<mesh position={[0, -66, -16]} scale={1.025}>
				<sphereGeometry args={[58, 96, 64]} />
				<meshBasicMaterial color="#FF8A50" transparent opacity={0.26} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
			</mesh>
			<Glow position={[0, -16, -44]} scale={[190, 44, 1]} color="#FF8A50" opacity={0.3} />

			{shipsOut > 0.02 ? (
				<>
					<WoodenShip position={[-5, -2.5, -26]} scale={0.34 * shipsOut} t={t} hullColor={WOOD} opacity={shipsOut} wake={false} />
					<WoodenShip position={[5, -3.5, -30]} scale={0.3 * shipsOut} t={t} phase={2} hullColor={WOOD_OLD} sailFaded opacity={shipsOut} wake={false} />
				</>
			) : null}

			{astroIn > 0.01 ? (
				<group position={[0, 1.5 + float, 0]} rotation={[tilt * 0.5, tilt, tilt * 0.4]} scale={0.001 + astroIn * 0.999}>
					<mesh position={[0, -1.15, 0]}>
						<capsuleGeometry args={[0.55, 1.05, 6, 16]} />
						<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
					</mesh>
					<mesh position={[0, -1.1, 0.5]}>
						<boxGeometry args={[0.7, 0.55, 0.3]} />
						<meshStandardMaterial color="#C9D2E0" roughness={0.4} metalness={0.5} />
					</mesh>
					<Glow position={[0.18, -1.05, 0.68]} scale={0.5} color={GOLD} opacity={0.7 + 0.3 * Math.sin(t * 3)} />
					<mesh position={[-1.0, -1.15, 0.05]} rotation={[0, 0, 1.05 + Math.sin(t * 0.8) * 0.12]}>
						<capsuleGeometry args={[0.17, 0.95, 4, 10]} />
						<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
					</mesh>
					<mesh position={[1.0, -1.15, 0.05]} rotation={[0, 0, -1.05 - Math.sin(t * 0.8 + 1) * 0.12]}>
						<capsuleGeometry args={[0.17, 0.95, 4, 10]} />
						<meshStandardMaterial color="#EDF1F8" roughness={0.55} />
					</mesh>
					<mesh position={[-0.34, -2.1, 0]} rotation={[0.25, 0, 0.1]}>
						<capsuleGeometry args={[0.2, 0.8, 4, 10]} />
						<meshStandardMaterial color="#DDE3EE" roughness={0.55} />
					</mesh>
					<mesh position={[0.34, -2.1, 0]} rotation={[-0.2, 0, -0.1]}>
						<capsuleGeometry args={[0.2, 0.8, 4, 10]} />
						<meshStandardMaterial color="#DDE3EE" roughness={0.55} />
					</mesh>
					<mesh position={[0, 0.28, 0]}>
						<sphereGeometry args={[0.78, 32, 24]} />
						<meshStandardMaterial color="#E8EDF5" roughness={0.2} metalness={0.8} emissive="#8A94A8" emissiveIntensity={0.14} />
					</mesh>
					<mesh position={[0, 0.26, 0.2]}>
						<sphereGeometry args={[0.64, 32, 24]} />
						<meshStandardMaterial map={visorTex} roughness={0.12} metalness={0.35} emissive="#0C1830" emissiveIntensity={0.5} />
					</mesh>
					<Glow position={[0.4, 0.6, 0.7]} scale={1.1} color={WHITE} opacity={0.55} />
					<Glow position={[-0.8, -0.6, -0.4]} scale={3.4} color="#6FA8E8" opacity={0.4} />
				</group>
			) : null}

			<DustMotes t={t} count={16} span={[30, 20, 24]} color="#C9D2F5" size={0.1} opacity={0.4} centre={[0, 2, -8]} />
			<BokehField t={t} count={7} z={-90} spread={[120, 60]} colors={['#6FA8E8', GOLD, '#C98BFF']} sizeRange={[0.5, 1.5]} opacity={0.24} />

			<directionalLight position={[8, 12, 14]} intensity={1.25} color="#FFFFFF" />
			<directionalLight position={[-10, -6, 8]} intensity={0.55} color="#FF8A50" />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: ShipSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'ocean_sail') {
			// smooth side-tracking: truck from bow side to stern side alongside the ship
			camera.position.set(-13 + e * 21, 6.8 + Math.sin(p * Math.PI) * 0.6, 36);
			camera.lookAt(-1 + e * 2, 5.2, 0);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.02;
		} else if (mode === 'season_orbit') {
			// orbit ~130° around the vessel while the seasons turn
			const a = -0.85 + e * 1.7;
			const r = 38;
			camera.position.set(Math.sin(a) * r, 9 + Math.sin(p * Math.PI) * 3, Math.cos(a) * r);
			camera.lookAt(0, 4.5, 0);
			camera.rotation.z = Math.sin(p * Math.PI * 2) * -0.02;
		} else if (mode === 'question_dusk') {
			// slow push toward the hull
			camera.position.set(0.6 + Math.sin(p * Math.PI) * 0.5, 6.5, 44 - e * 14);
			camera.lookAt(0, 4.6, -1);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.015;
		} else if (mode === 'plank_assembly') {
			// lateral drift + slight crane toward the assembly
			camera.position.set(-4 + e * 7, 6.6 + e * 1.2, 36 - e * 3);
			camera.lookAt(0.5 + e * 3, 5.3, -2);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.025;
		} else if (mode === 'twin_reveal') {
			// pull back to hold both ships + the seam
			camera.position.set(0, 6.6, 30 + e * 18);
			camera.lookAt(0, 4.4, -2);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.018;
		} else if (mode === 'theseus_overhead') {
			// wide overhead drift — portrait FOV half-width ≈ 0.262 × distance
			camera.position.set(Math.sin(p * 0.8) * 2.4, 36 - e * 3, 27 - e * 2);
			camera.lookAt(0, 1.2, 0);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.03;
		} else {
			// astronaut_mars — slow push into the helmet (loop hook to EP16)
			camera.position.set(Math.sin(p * 1.2) * 0.3, 1.7 - e * 0.2, 17.5 - e * 13.8);
			camera.lookAt(0, 1.6, 0);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.012;
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const ShipScene3D: React.FC<ShipScene3DProps> = (props) => {
	const {p: pRaw, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: ShipSceneMode = props.sceneMode ?? 'ocean_sail';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	const bg = mode === 'astronaut_mars' ? '#04060F' : DEEP;
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 6, 20], fov: 50, near: 0.1, far: 600}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				<ambientLight intensity={0.7} color="#AAB8E8" />
				<directionalLight position={[2, 9, 46]} intensity={0.55} color="#FFD9B0" />
				{mode === 'ocean_sail' ? <OceanSailScene p={p} t={t} /> : null}
				{mode === 'season_orbit' ? <SeasonOrbitScene p={p} t={t} /> : null}
				{mode === 'question_dusk' ? <QuestionDuskScene p={p} t={t} /> : null}
				{mode === 'plank_assembly' ? <PlankAssemblyScene p={p} t={t} /> : null}
				{mode === 'twin_reveal' ? <TwinRevealScene p={p} t={t} /> : null}
				{mode === 'theseus_overhead' ? <TheseusOverheadScene p={p} t={t} /> : null}
				{mode === 'astronaut_mars' ? <AstronautMarsScene p={p} t={t} /> : null}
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
