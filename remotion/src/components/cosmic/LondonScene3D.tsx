import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {
	BokehField,
	DustMotes,
	SoftSprite,
	SkyDome,
	StreetLamp,
	WaterSheet,
	easeInOut,
	TWO_PI,
} from './AtmosphereShared';
import {clamp, getGlowSpriteTexture, getRockTexture, mulberry32, smoothstep} from './textures';

export type LondonSceneMode =
	| 'parliament_aerial'
	| 'thames_odor'
	| 'city_cutaway'
	| 'heatwave_bank'
	| 'bazalgette_plans'
	| 'sewer_construction'
	| 'tunnel_flythrough'
	| 'brick_to_concrete';

export interface LondonScene3DProps {
	sceneMode?: LondonSceneMode;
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

let cachedBrick: THREE.CanvasTexture | null = null;
/** Warm Victorian engineering brick with dark mortar courses. */
function getBrickTexture(): THREE.CanvasTexture {
	if (cachedBrick) return cachedBrick;
	const w = 256;
	const h = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('brick texture: 2d context unavailable');
	ctx.fillStyle = '#241812';
	ctx.fillRect(0, 0, w, h);
	const rand = mulberry32(1858);
	const rows = 8;
	const bh = h / rows;
	for (let r = 0; r < rows; r++) {
		const offset = r % 2 ? -w / 16 : 0;
		for (let c = -1; c < 9; c++) {
			const bw = w / 8;
			const x = offset + c * bw + 1.6;
			const y = r * bh + 1.6;
			const shade = 0.75 + rand() * 0.5;
			const rr = Math.min(255, Math.round(122 * shade + 34));
			const gg = Math.min(255, Math.round(70 * shade + 22));
			const bb = Math.min(255, Math.round(46 * shade + 14));
			ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
			ctx.fillRect(x, y, bw - 3.2, bh - 3.2);
			ctx.fillStyle = `rgba(255,220,180,${0.05 + rand() * 0.07})`;
			ctx.fillRect(x, y, bw - 3.2, 2.4);
		}
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.anisotropy = 4;
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedBrick = texture;
	return texture;
}

let cachedConcrete: THREE.CanvasTexture | null = null;
/** Roman opus caementicium — lime mortar with chunky embedded aggregate. */
function getConcreteTexture(): THREE.CanvasTexture {
	if (cachedConcrete) return cachedConcrete;
	const w = 256;
	const h = 256;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('concrete texture: 2d context unavailable');
	ctx.fillStyle = '#8D8878';
	ctx.fillRect(0, 0, w, h);
	const rand = mulberry32(753);
	// mortar mottling
	for (let i = 0; i < 700; i++) {
		const x = rand() * w;
		const y = rand() * h;
		const g = 120 + rand() * 60;
		ctx.fillStyle = `rgba(${g},${g - 4},${g - 14},${0.10 + rand() * 0.16})`;
		ctx.fillRect(x, y, 1.6 + rand() * 3, 1.6 + rand() * 3);
	}
	// aggregate stones
	for (let i = 0; i < 46; i++) {
		const x = rand() * w;
		const y = rand() * h;
		const r = 5 + rand() * 13;
		const tone = rand();
		const base = tone > 0.5 ? [168, 156, 132] : [132, 124, 108];
		ctx.beginPath();
		ctx.ellipse(x, y, r, r * (0.62 + rand() * 0.4), rand() * Math.PI, 0, TWO_PI);
		ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
		ctx.fill();
		ctx.strokeStyle = 'rgba(70,64,52,0.55)';
		ctx.lineWidth = 1.4;
		ctx.stroke();
		ctx.beginPath();
		ctx.ellipse(x - r * 0.24, y - r * 0.24, r * 0.4, r * 0.26, 0, 0, TWO_PI);
		ctx.fillStyle = 'rgba(235,228,210,0.35)';
		ctx.fill();
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.anisotropy = 4;
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedConcrete = texture;
	return texture;
}

let cachedPlans: THREE.CanvasTexture | null = null;
/** Bazalgette's intercepting-sewer plan: sepia paper, ink lines, manhole circles. */
function getPlansTexture(): THREE.CanvasTexture {
	if (cachedPlans) return cachedPlans;
	const w = 512;
	const h = 360;
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('plans texture: 2d context unavailable');
	ctx.fillStyle = '#E4D5AE';
	ctx.fillRect(0, 0, w, h);
	const rand = mulberry32(1859);
	// aged blotches
	for (let i = 0; i < 90; i++) {
		ctx.fillStyle = `rgba(146,116,72,${0.04 + rand() * 0.06})`;
		ctx.beginPath();
		ctx.arc(rand() * w, rand() * h, 3 + rand() * 16, 0, TWO_PI);
		ctx.fill();
	}
	// river band (Thames) sweeping across the sheet
	ctx.strokeStyle = '#6E7B58';
	ctx.lineWidth = 34;
	ctx.lineCap = 'round';
	ctx.beginPath();
	ctx.moveTo(-10, h * 0.66);
	ctx.bezierCurveTo(w * 0.3, h * 0.5, w * 0.62, h * 0.84, w + 10, h * 0.6);
	ctx.stroke();
	ctx.strokeStyle = 'rgba(64,74,50,0.5)';
	ctx.lineWidth = 2;
	ctx.stroke();
	// intercepting sewer line: parallel bold ink curve above the river
	ctx.strokeStyle = '#3A2B1C';
	ctx.lineWidth = 5;
	ctx.beginPath();
	ctx.moveTo(-6, h * 0.44);
	ctx.bezierCurveTo(w * 0.34, h * 0.3, w * 0.6, h * 0.6, w + 6, h * 0.38);
	ctx.stroke();
	// branch connections + manhole circles
	ctx.lineWidth = 2.4;
	for (let i = 0; i < 11; i++) {
		const x = 30 + i * (w - 60) / 10;
		const yTop = h * 0.2 + rand() * h * 0.14;
		const yMain = h * 0.42 + Math.sin(i * 1.1) * h * 0.1;
		ctx.beginPath();
		ctx.moveTo(x, yTop);
		ctx.lineTo(x + (rand() - 0.5) * 26, yMain);
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(x, yMain, 6.5, 0, TWO_PI);
		ctx.fillStyle = '#E4D5AE';
		ctx.fill();
		ctx.stroke();
	}
	// grid ticks + title block
	ctx.strokeStyle = 'rgba(58,43,28,0.45)';
	ctx.lineWidth = 1;
	for (let x = 0; x <= w; x += 64) {
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, 12);
		ctx.moveTo(x, h);
		ctx.lineTo(x, h - 12);
		ctx.stroke();
	}
	ctx.strokeStyle = '#3A2B1C';
	ctx.lineWidth = 2.5;
	ctx.strokeRect(w - 178, h - 74, 164, 60);
	ctx.fillStyle = '#3A2B1C';
	ctx.font = 'bold 17px serif';
	ctx.fillText('MAIN INTERCEPTING SEWER', w - 168, h - 48);
	ctx.font = '13px serif';
	ctx.fillText('METROPOLITAN BOARD OF WORKS', w - 168, h - 27);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedPlans = texture;
	return texture;
}

// ---------------------------------------------------------------------------
// Shared set pieces
// ---------------------------------------------------------------------------

/** Palace of Westminster: Gothic block + Victoria Tower + Elizabeth Tower (Big Ben). */
const ParliamentGroup: React.FC<{position: [number, number, number]; scale?: number; t: number; lit?: number}> = ({
	position,
	scale = 1,
	t,
	lit = 1,
}) => (
	<group position={position} scale={scale}>
		{/* main riverside block */}
		<mesh position={[0, 2.6, 0]}>
			<boxGeometry args={[16, 5.2, 5.4]} />
			<meshStandardMaterial color="#161310" roughness={0.95} />
		</mesh>
		{/* gothic roof line */}
		<mesh position={[0, 5.6, 0]} rotation={[0, Math.PI / 4, 0]}>
			<boxGeometry args={[11.4, 1.1, 3.6]} />
			<meshStandardMaterial color="#100E0B" roughness={1} />
		</mesh>
		{/* window band — sparse warm lit windows */}
		{Array.from({length: 10}, (_, i) => (
			<mesh key={i} position={[-6.6 + i * 1.47, 3.1, 2.74]}>
				<planeGeometry args={[0.6, 1.15]} />
				<meshStandardMaterial
					color="#FFDFA8"
					emissive="#FFB85C"
					emissiveIntensity={lit * (0.75 + 0.35 * Math.sin(t * 1.7 + i))}
					roughness={0.6}
				/>
			</mesh>
		))}
		{/* pinnacles along the roof */}
		{Array.from({length: 7}, (_, i) => (
			<mesh key={i} position={[-6.4 + i * 2.15, 6.9, 0]}>
				<coneGeometry args={[0.34, 2.4, 4]} />
				<meshStandardMaterial color="#12100C" roughness={1} />
			</mesh>
		))}
		{/* Victoria Tower (south end) */}
		<group position={[-7.2, 0, 0]}>
			<mesh position={[0, 6.4, 0]}>
				<boxGeometry args={[3.6, 12.8, 3.6]} />
				<meshStandardMaterial color="#14110D" roughness={1} />
			</mesh>
			{[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz], i) => (
				<mesh key={i} position={[sx * 1.5, 13.5, sz * 1.5]}>
					<coneGeometry args={[0.4, 2.6, 4]} />
					<meshStandardMaterial color="#12100C" roughness={1} />
				</mesh>
			))}
			<mesh position={[0, 13.4, 0]}>
				<cylinderGeometry args={[0.05, 0.05, 3.4, 8]} />
				<meshStandardMaterial color="#2C2418" roughness={0.7} metalness={0.4} />
			</mesh>
		</group>
		{/* Elizabeth Tower (Big Ben) */}
		<group position={[7.4, 0, 0]}>
			<mesh position={[0, 7, 0]}>
				<boxGeometry args={[2.9, 14, 2.9]} />
				<meshStandardMaterial color="#17130E" roughness={1} />
			</mesh>
			{/* clock faces */}
			{[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, i) => (
				<mesh key={i} position={[Math.sin(ry) * 1.47, 11.6, Math.cos(ry) * 1.47]} rotation={[0, ry, 0]}>
					<circleGeometry args={[0.95, 26]} />
					<meshStandardMaterial
						color="#FFE9BE"
						emissive="#FFC470"
						emissiveIntensity={1.35 + 0.2 * Math.sin(t * 2.2)}
						roughness={0.5}
					/>
				</mesh>
			))}
			<SoftSprite position={[0, 11.6, 1.9]} scale={[4.4, 4.4, 1]} color="#FFC470" opacity={0.4} />
			{/* spire */}
			<mesh position={[0, 16.4, 0]}>
				<coneGeometry args={[2.1, 5.2, 4]} />
				<meshStandardMaterial color="#12100C" roughness={1} />
			</mesh>
			<mesh position={[0, 19.6, 0]}>
				<coneGeometry args={[0.16, 2.4, 6]} />
				<meshStandardMaterial color="#2C2418" roughness={0.7} metalness={0.5} />
			</mesh>
		</group>
	</group>
);

/** Rising greenish stench wisps from the water — the EP07 motif. */
const OdorPlumes: React.FC<{t: number; p: number; count?: number; span?: [number, number]; base?: [number, number, number]; strength?: number}> = ({
	t,
	p,
	count = 7,
	span = [30, -40],
	base = [0, -1.5, -14],
	strength = 1,
}) => {
	const wisps = useMemo(() => {
		const rand = mulberry32(4158);
		return Array.from({length: count}, (_, i) => ({
			id: i,
			x: span[0] / 2 - rand() * (span[0] - 4) - 2 + span[1] * 0,
			z: span[1] + rand() * 16,
			ph: rand() * TWO_PI,
			sp: 0.55 + rand() * 0.7,
			s: 1.6 + rand() * 2.2,
		}));
	}, [count, span[0], span[1]]);
	return (
		<>
			{wisps.map((w) => {
				const cycle = ((t * w.sp + w.ph) % 3.4) / 3.4;
				const y = base[1] + cycle * 9.5;
				const fade = Math.sin(cycle * Math.PI) * strength;
				return (
					<SoftSprite
						key={w.id}
						position={[base[0] + w.x + Math.sin(t * 0.8 + w.ph) * 1.4, y, base[2] + w.z + Math.cos(t * 0.6 + w.ph) * 1.2]}
						scale={[w.s * (0.8 + cycle * 1.7), w.s * (0.7 + cycle * 1.4), 1]}
						color="#7FA86A"
						opacity={0.52 * fade * (0.6 + 0.4 * Math.sin(t * 2 + w.ph))}
					/>
				);
			})}
			{/* low haze sheet over the water */}
			<SoftSprite position={[base[0], base[1] + 1.4, base[2] + 6]} scale={[34, 5, 1]} color="#7C9A66" opacity={0.24 * strength} />
			<SoftSprite position={[base[0] - 6, base[1] + 1.1, base[2] + 12]} scale={[24, 3.6, 1]} color="#87A870" opacity={0.12 * strength} />
		</>
	);
};

/** Tiny orbiting flies for the river/heat beats. */
const Flies: React.FC<{t: number; count?: number; centre?: [number, number, number]; span?: [number, number, number]; opacity?: number}> = ({
	t,
	count = 14,
	centre = [0, 2.4, -4],
	span = [10, 3, 8],
	opacity = 0.8,
}) => {
	const flies = useMemo(() => {
		const rand = mulberry32(902);
		return Array.from({length: count}, (_, i) => ({
			id: i,
			r: 0.6 + rand() * 2.6,
			sp: 1.4 + rand() * 2.4,
			ph: rand() * TWO_PI,
			y: (rand() - 0.5) * span[1],
			z: (rand() - 0.5) * span[2],
			s: 0.05 + rand() * 0.05,
		}));
	}, [count, span[1], span[2]]);
	return (
		<>
			{flies.map((f) => {
				const a = t * f.sp + f.ph;
				return (
					<SoftSprite
						key={f.id}
						position={[
							centre[0] + Math.cos(a) * f.r + Math.sin(t * 5 + f.ph) * 0.24,
							centre[1] + f.y + Math.sin(a * 1.7) * 0.4,
							centre[2] + f.z + Math.sin(a) * f.r * 0.6,
						]}
						scale={f.s}
						color="#151208"
						opacity={opacity}
					/>
				);
			})}
		</>
	);
};

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

/** S001 — aerial flyover toward Parliament; greenish odour rises; 1858 overlay. */
const ParliamentAerialScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const fogColor = '#B99B72';
	return (
		<>
			<color attach="background" args={['#C4A87E']} />
			<fog attach="fog" args={[fogColor, 42, 150]} />
			<SkyDome t={t} dark={0.42} cloud={1.1} sunDir={[0.35, 0.4, -0.85]} sunIntensity={0.85} starOpacity={0} />
			{/* sun haze */}
			<SoftSprite position={[34, 30, -80]} scale={[46, 46, 1]} color="#FFDFA0" opacity={0.34} />
			<ambientLight intensity={0.72} color="#E8CFA8" />
			<hemisphereLight args={['#D8BE93', '#2A2318', 0.9]} />
			<directionalLight position={[18, 26, 10]} intensity={1.05} color="#FFE2B2" />
			{/* the polluted Thames — green-brown */}
			<WaterSheet
				t={t}
				size={320}
				segments={120}
				amplitude={0.34}
				frequency={0.5}
				y={-1.7}
				deep="#1D2517"
				shallow="#41502C"
				sunDir={[0.3, 0.6, -0.7]}
				sunColor="#B8A070"
				boil={0.26}
			/>
			{/* embankment walls */}
			{[-1, 1].map((k) => (
				<mesh key={k} position={[k * 13, -0.9, -22]}>
					<boxGeometry args={[6, 2.6, 150]} />
					<meshStandardMaterial color="#4A3B2A" roughness={1} />
				</mesh>
			))}
			{/* far bank haze buildings */}
			{Array.from({length: 12}, (_, i) => {
				const rand = mulberry32(300 + i);
				const x = -44 + i * 8 + rand() * 3;
				const h = 5 + rand() * 9;
				return (
					<group key={i} position={[x, 0, -76 - rand() * 14]}>
						<mesh position={[0, h / 2 - 1.7, 0]}>
							<boxGeometry args={[6 + rand() * 4, h, 6]} />
							<meshStandardMaterial color="#6B5844" roughness={1} />
						</mesh>
					</group>
				);
			})}
			{/* THE Parliament, right of frame */}
			<ParliamentGroup position={[9.5, -1.4, -34]} scale={1.15} t={t} lit={1} />
			{/* near-bank terraces left */}
			{Array.from({length: 7}, (_, i) => (
				<group key={i} position={[-16 - (i % 3) * 6.5, -1.4, -8 - i * 7]}>
					<mesh position={[0, 3, 0]}>
						<boxGeometry args={[5.6, 6.4, 6]} />
						<meshStandardMaterial color="#3A2E22" roughness={1} />
					</mesh>
					<mesh position={[0, 6.7, 0]} rotation={[0, Math.PI / 4, 0]}>
						<boxGeometry args={[3.9, 1.4, 3.9]} />
						<meshStandardMaterial color="#2C231A" roughness={1} />
					</mesh>
					{[0, 1].map((wi) => (
						<mesh key={wi} position={[-1.3 + wi * 2.6, 3.4, 3.03]}>
							<planeGeometry args={[1, 1.5]} />
							<meshStandardMaterial color="#FFD9A0" emissive="#FFB85C" emissiveIntensity={0.9 + 0.3 * Math.sin(t * 1.6 + i + wi)} roughness={0.7} />
						</mesh>
					))}
				</group>
			))}
			{/* a barge drifting on the river */}
			<group position={[-4 + Math.sin(t * 0.32) * 3, -1.4, -26 + e * 4]} rotation={[0, 0.12, Math.sin(t * 1.3) * 0.02]}>
				<mesh scale={[3.4, 0.5, 1.2]}>
					<sphereGeometry args={[1, 16, 10]} />
					<meshStandardMaterial color="#241C14" roughness={0.95} />
				</mesh>
				<mesh position={[0.5, 0.5, 0]}>
					<boxGeometry args={[1.4, 0.8, 1]} />
					<meshStandardMaterial color="#181310" roughness={1} />
				</mesh>
			</group>
			{/* greenish odour rising from the water */}
			<OdorPlumes t={t} p={p} count={8} span={[36, -46]} base={[2, -1.6, -18]} strength={1} />
			{/* soot/flies specks in the air */}
			<DustMotes t={t} count={34} span={[36, 14, 30]} centre={[0, 5, -16]} size={0.05} color="#4A4433" opacity={0.4} drift={0.7} />
			<BokehField t={t} count={10} z={-50} spread={[60, 22]} colors={['#D8BE93', '#A8946E', '#7FA86A']} sizeRange={[1, 2.6]} opacity={0.16} />
		</>
	);
};

/** S002 — river-level toward Big Ben: stench columns, flies, lamp accent. */
const ThamesOdorScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	return (
		<>
			<color attach="background" args={['#A8946E']} />
			<fog attach="fog" args={['#8F7C5C', 30, 120]} />
			<SkyDome t={t} dark={0.5} cloud={1.05} sunDir={[0.3, 0.32, -0.9]} sunIntensity={0.6} starOpacity={0} />
			<ambientLight intensity={0.66} color="#DCC49C" />
			<hemisphereLight args={['#CDB68C', '#241E14', 0.85]} />
			<directionalLight position={[14, 20, 6]} intensity={0.85} color="#F4D9AC" />
			{/* murky water close to camera */}
			<WaterSheet
				t={t}
				size={260}
				segments={130}
				amplitude={0.42}
				frequency={0.62}
				y={-1.55}
				deep="#171E12"
				shallow="#39471F"
				sunDir={[0.2, 0.55, -0.8]}
				sunColor="#A89868"
				boil={0.3}
			/>
			{/* Parliament + Big Ben across the water */}
			<ParliamentGroup position={[1.5, -1.3, -44]} scale={1.35} t={t} lit={1} />
			{/* near embankment with gas lamps — the warm accent family */}
			<mesh position={[0, -1.1, 9]}>
				<boxGeometry args={[70, 2.4, 7]} />
				<meshStandardMaterial color="#3E3226" roughness={1} />
			</mesh>
			{[-9, -1.5, 6.5, 14].map((x, i) => (
				<group key={i}>
					<StreetLamp position={[x, 0.1, 7.4]} height={4.6} withLight intensity={13} />
					<GroundGlow position={[x, 0.16, 7.4]} scale={7.5} color="#FFB45C" opacity={0.5} />
				</group>
			))}
			{/* floating debris drifting on the current */}
			{Array.from({length: 9}, (_, i) => {
				const rand = mulberry32(77 + i);
				const x = ((t * (0.7 + rand() * 0.8) + i * 7) % 44) - 22;
				return (
					<mesh key={i} position={[x, -1.42 + Math.sin(t * 2 + i) * 0.05, -6 - rand() * 22]} rotation={[0, rand() * TWO_PI, 0]}>
						<boxGeometry args={[0.5 + rand(), 0.14, 0.4 + rand() * 0.5]} />
						<meshStandardMaterial color={i % 3 === 0 ? '#57452C' : '#2A241A'} roughness={1} />
					</mesh>
				);
			})}
			{/* tall stench columns */}
			<OdorPlumes t={t} p={p} count={7} span={[26, -34]} base={[0, -1.5, -20]} strength={1.35} />
			{/* flies near the lamps */}
			<Flies t={t} count={16} centre={[-2, 2.6, -6]} span={[16, 3.4, 10]} opacity={0.85} />
			<DustMotes t={t} count={26} span={[30, 10, 20]} centre={[0, 4, -14]} size={0.05} color="#57503A" opacity={0.38} drift={0.8} />
		</>
	);
};

/** S003/S004 — 3D cutaway diorama: street above, sewer below, waste to the Thames. */
const CityCutawayScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const brick = useMemo(() => getBrickTexture(), []);
	const troughBrick = useMemo(() => {
		const tx = getBrickTexture().clone();
		tx.repeat.set(14, 1.4);
		tx.needsUpdate = true;
		return tx;
	}, []);
	const houses = useMemo(() => {
		const rand = mulberry32(1861);
		return Array.from({length: 8}, (_, i) => ({
			id: i,
			x: -17 + i * 4.6,
			w: 3.6 + rand() * 0.9,
			h: 4.4 + rand() * 2.6,
			lit: rand() > 0.35,
		}));
	}, []);
	// waste pulses travelling along the sewer channel toward the outfall
	const pulses = useMemo(
		() =>
			Array.from({length: 8}, (_, i) => ({
				id: i,
				ph: i / 8,
				sp: 0.11 + (i % 3) * 0.02,
			})),
		[]
	);
	return (
		<>
			<color attach="background" args={['#A2916F']} />
			<fog attach="fog" args={['#8A7A5E', 34, 110]} />
			<SkyDome t={t} dark={0.46} cloud={1} sunDir={[0.3, 0.36, -0.88]} sunIntensity={0.7} starOpacity={0} />
			<ambientLight intensity={0.7} color="#DFC69E" />
			<hemisphereLight args={['#D2B98E', '#26200F', 0.9]} />
			<directionalLight position={[12, 22, 12]} intensity={0.95} color="#FFE0AE" />
			<directionalLight position={[-6, 8, 26]} intensity={0.75} color="#FFE8C4" />
			{/* soil cross-section block (front face cut open toward camera) */}
			<mesh position={[0, -2.6, -2]}>
				<boxGeometry args={[46, 6, 16]} />
				<meshStandardMaterial color="#9A8158" roughness={1} />
			</mesh>
			{/* soil strata lines on the cut face */}
			{[-1.2, -2.6, -4].map((y) => (
				<mesh key={y} position={[0, y, 6.02]}>
					<planeGeometry args={[45.6, 0.16]} />
					<meshStandardMaterial color="#7E6844" roughness={1} />
				</mesh>
			))}
			{/* street surface on top of the block */}
			<mesh position={[0, 0.42, -2]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[46, 16]} />
				<meshStandardMaterial color="#57503F" roughness={1} />
			</mesh>
			{/* Victorian terraces + factory along the street */}
			{houses.map((h) => (
				<group key={h.id} position={[h.x, 0.45, -4.5 - (h.id % 2) * 3]}>
					<mesh position={[0, h.h / 2, 0]}>
						<boxGeometry args={[h.w, h.h, 4]} />
						<meshStandardMaterial color={h.id % 3 === 0 ? '#6E5C46' : '#5E5040'} roughness={0.95} emissive={h.id % 3 === 0 ? '#6E5C46' : '#5E5040'} emissiveIntensity={0.16} />
					</mesh>
					<mesh position={[0, h.h + 0.8, 0]} rotation={[0, Math.PI / 4, 0]}>
						<boxGeometry args={[h.w * 0.72, 1.6, 2.8]} />
						<meshStandardMaterial color="#2E251C" roughness={1} />
					</mesh>
					<mesh position={[h.w * 0.3, h.h + 1.7, 0]}>
						<boxGeometry args={[0.5, 1.6, 0.5]} />
						<meshStandardMaterial color="#241C15" roughness={1} />
					</mesh>
					{h.lit ? (
						<mesh position={[-h.w * 0.22, h.h * 0.55, 2.02]}>
							<planeGeometry args={[0.85, 1.2]} />
							<meshStandardMaterial color="#FFD9A0" emissive="#FFB85C" emissiveIntensity={1.05} roughness={0.7} />
						</mesh>
					) : null}
					{/* chimney smoke */}
					<SoftSprite
						position={[h.w * 0.3, h.h + 2.8 + ((t * 0.7 + h.id) % 2.4), 0]}
						scale={[1.6, 1.3, 1]}
						color="#9A8E78"
						opacity={0.3}
					/>
				</group>
			))}
			{/* factory with taller stack */}
			<group position={[-19, 0.45, -9]}>
				<mesh position={[0, 3, 0]}>
					<boxGeometry args={[7, 6, 6]} />
					<meshStandardMaterial color="#40342A" roughness={1} />
				</mesh>
				<mesh position={[2, 6.5, 0]}>
					<cylinderGeometry args={[0.7, 0.9, 9, 10]} />
					<meshStandardMaterial color="#2C241C" roughness={1} />
				</mesh>
				<SoftSprite position={[2, 12 + Math.sin(t * 0.9) * 0.6, 0]} scale={[4.4, 3.4, 1]} color="#8A7E68" opacity={0.44} />
			</group>
			{/* manhole verticals connecting street to sewer */}
			{[-14, -7, 0, 7].map((x) => (
				<mesh key={x} position={[x, -1.6, 6.35]}>
					<boxGeometry args={[1.1, 4.4, 1.1]} />
					<meshStandardMaterial color="#565A5E" roughness={0.6} metalness={0.35} />
				</mesh>
			))}
			{/* open sewer channel on the cut face — brick trough with flowing waste */}
			<mesh position={[0, -3.4, 5.4]}>
				<boxGeometry args={[40, 2.4, 2.2]} />
				<meshStandardMaterial map={troughBrick} color="#7A5238" roughness={1} />
			</mesh>
			<mesh position={[0, -3.05, 6.55]}>
				<planeGeometry args={[39.4, 1.4]} />
				<meshStandardMaterial color="#4E5A28" roughness={0.7} emissive="#394318" emissiveIntensity={0.42} />
			</mesh>
			{/* flowing waste pulses inside the trough */}
			{pulses.map((pu) => {
				const x = ((t * pu.sp * 40 + pu.ph * 40) % 40) - 20;
				return (
					<SoftSprite key={pu.id} position={[x, -3.0, 6.8]} scale={[2.6, 0.9, 1]} color="#8FAE50" opacity={0.5} />
				);
			})}
			{/* outfall arch discharging into the Thames (right) */}
			<mesh position={[20.4, -2.6, 5.4]}>
				<boxGeometry args={[5, 5, 3]} />
				<meshStandardMaterial map={brick} color="#64432E" roughness={1} />
			</mesh>
			<SoftSprite position={[23.6, -3, 6.4]} scale={[4, 2, 1]} color="#7C9A50" opacity={0.55} />
			{/* the river beyond the right edge */}
			<group position={[0, 0, 110]}>
				<WaterSheet
					t={t}
					size={200}
					segments={90}
					amplitude={0.3}
					frequency={0.55}
					y={-3.6}
					deep="#1D2517"
					shallow="#3E4C29"
					sunDir={[0.4, 0.6, -0.6]}
					sunColor="#E0C078"
					boil={0.36}
				/>
			</group>
			<OdorPlumes t={t} p={p} count={5} span={[16, -14]} base={[17, -3.2, -6]} strength={0.9} />
			<DustMotes t={t} count={24} span={[36, 8, 14]} centre={[0, 2.6, -2]} size={0.045} color="#C9B89A" opacity={0.3} drift={0.6} />
		</>
	);
};

/** S005 — heatwave: low water, exposed mud and waste, heat shimmer, slow track. */
const HeatwaveBankScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const rock = useMemo(() => getRockTexture(), []);
	const debris = useMemo(() => {
		const rand = mulberry32(1911);
		return Array.from({length: 16}, (_, i) => ({
			id: i,
			x: -14 + rand() * 30,
			z: -2 - rand() * 12,
			kind: i % 3,
			rot: rand() * TWO_PI,
			s: 0.5 + rand() * 1.1,
		}));
	}, []);
	return (
		<>
			<color attach="background" args={['#D8B98A']} />
			<fog attach="fog" args={['#E2C79A', 46, 150]} />
			<SkyDome t={t} dark={0.16} cloud={0.5} sunDir={[0.5, 0.55, -0.68]} sunIntensity={1.6} starOpacity={0} />
			{/* blazing sun + haze */}
			<SoftSprite position={[26, 34, -60]} scale={[40, 40, 1]} color="#FFF3CE" opacity={0.85} />
			<SoftSprite position={[26, 30, -58]} scale={[80, 60, 1]} color="#FFE6AE" opacity={0.4} />
			<ambientLight intensity={1.15} color="#FFE8C4" />
			<hemisphereLight args={['#FFE8C8', '#6A5232', 1.35]} />
			<directionalLight position={[20, 30, 8]} intensity={1.0} color="#FFEFD2" />
			{/* exposed riverbed: ochre mud shelves */}
			<mesh position={[0, -2.1, -4]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[70, 34]} />
				<meshStandardMaterial map={rock} color="#C6AC7E" roughness={1} />
			</mesh>
			<mesh position={[-6, -1.75, 2]} rotation={[-Math.PI / 2, 0, 0.1]}>
				<planeGeometry args={[26, 12]} />
				<meshStandardMaterial map={rock} color="#D2BC94" roughness={1} />
			</mesh>
			{/* dark decomposing sludge patches */}
			{[[-4, -6], [3, -3], [9, -8], [-10, -10]].map(([x, z], i) => (
				<mesh key={i} position={[x, -1.68 + i * 0.01, z]} rotation={[-Math.PI / 2, 0, i]}>
					<circleGeometry args={[2.2 + i * 0.5, 22]} />
					<meshStandardMaterial color="#574B2A" roughness={1} transparent opacity={0.75} />
				</mesh>
			))}
			{/* stranded debris: barrels, planks, a boat hull */}
			{debris.map((d) =>
				d.kind === 0 ? (
					<mesh key={d.id} position={[d.x, -1.4, d.z]} rotation={[Math.PI / 2, d.rot, 0]}>
						<cylinderGeometry args={[0.42 * d.s, 0.42 * d.s, 1.1 * d.s, 12]} />
						<meshStandardMaterial color="#54402A" roughness={1} />
					</mesh>
				) : d.kind === 1 ? (
					<mesh key={d.id} position={[d.x, -1.6, d.z]} rotation={[0, d.rot, 0.06]}>
						<boxGeometry args={[2.4 * d.s, 0.16, 0.5 * d.s]} />
						<meshStandardMaterial color="#4A3A26" roughness={1} />
					</mesh>
				) : (
					<mesh key={d.id} position={[d.x, -1.5, d.z]} rotation={[0.1, d.rot, 0.04]} scale={[2 * d.s, 0.5, 0.9]}>
						<sphereGeometry args={[1, 14, 9]} />
						<meshStandardMaterial color="#2E2820" roughness={0.95} />
					</mesh>
				)
			)}
			{/* the shrunken river — narrow strip beyond the mud */}
			<WaterSheet
				t={t}
				size={240}
				segments={100}
				amplitude={0.26}
				frequency={0.5}
				y={-2.4}
				deep="#3E4634"
				shallow="#626B50"
				sunDir={[0.45, 0.55, -0.7]}
				sunColor="#FFF2D0"
				boil={0.3}
			/>
			{/* heat shimmer rising off the mud */}
			{Array.from({length: 7}, (_, i) => {
				const x = -13 + i * 4.4;
				const rise = ((t * 0.8 + i * 0.7) % 2.6) / 2.6;
				return (
					<SoftSprite
						key={i}
						position={[x + Math.sin(t + i) * 0.5, -1.4 + rise * 5.4, -4 - (i % 3) * 4]}
						scale={[2.6, 4.2 + rise * 2, 1]}
						color="#FFE9C0"
						opacity={0.12 * Math.sin(rise * Math.PI)}
					/>
				);
			})}
			{/* insects over the sludge */}
			<Flies t={t} count={12} centre={[2, 0.6, -6]} span={[18, 2.6, 10]} opacity={0.75} />
			<DustMotes t={t} count={20} span={[34, 10, 20]} centre={[0, 3, -6]} size={0.05} color="#F0D9A8" opacity={0.34} drift={1.2} />
		</>
	);
};

/** S006 — Bazalgette's drafting table, then a dive through the floor hatch. */
const BazalgettePlansScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const dive = ease(clamp((p - 0.42) / 0.58, 0, 1));
	const floorTex = useMemo(() => {
		const tx = getRockTexture().clone();
		tx.repeat.set(7, 5);
		tx.needsUpdate = true;
		return tx;
	}, []);
	const plans = useMemo(() => getPlansTexture(), []);
	const brick = useMemo(() => getBrickTexture(), []);
	const lampFlicker = 0.9 + 0.14 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
	return (
		<>
			<color attach="background" args={['#1B140C']} />
			<fog attach="fog" args={['#241A10', 16, 60]} />
			<ambientLight intensity={0.42} color="#D8B788" />
			<hemisphereLight args={['#C9A878', '#14100A', 0.6]} />
			{/* oil lamp over the table — the motivated warm accent */}
			<pointLight position={[-0.6, 3.4, 1.4]} intensity={13 * lampFlicker} distance={14} decay={1.8} color="#FFC888" />
			<directionalLight position={[4, 8, 6]} intensity={0.3} color="#C6B090" />
			{/* drafting table */}
			<group position={[-1.6, 0, 0]}>
				<mesh position={[0, 1.1, 0]}>
					<boxGeometry args={[4.6, 0.18, 3.2]} />
					<meshStandardMaterial color="#5A442C" roughness={0.85} />
				</mesh>
				{[[-2, -1.3], [2, -1.3], [-2, 1.3], [2, 1.3]].map(([x, z], i) => (
					<mesh key={i} position={[x, 0.53, z]}>
						<boxGeometry args={[0.22, 1.1, 0.22]} />
						<meshStandardMaterial color="#463520" roughness={1} />
					</mesh>
				))}
				{/* the plan sheet */}
				<mesh position={[0, 1.2, 0]} rotation={[-Math.PI / 2, 0, 0.06]}>
					<planeGeometry args={[4.2, 2.9]} />
					<meshStandardMaterial map={plans} roughness={0.94} />
				</mesh>
				{/* rolled edge + pencil */}
				<mesh position={[-1.8, 1.3, -1]} rotation={[0, 0, Math.PI / 2]}>
					<cylinderGeometry args={[0.13, 0.13, 2.6, 12]} />
					<meshStandardMaterial color="#D9C79C" roughness={0.9} />
				</mesh>
				<mesh position={[0.9, 1.32, 0.9]} rotation={[Math.PI / 2, 0, 0.7]}>
					<cylinderGeometry args={[0.05, 0.05, 1.3, 8]} />
					<meshStandardMaterial color="#2C2418" roughness={0.7} />
				</mesh>
				{/* oil lamp */}
				<group position={[1.6, 1.2, -1]}>
					<mesh position={[0, 0.3, 0]}>
						<cylinderGeometry args={[0.3, 0.4, 0.5, 12]} />
						<meshStandardMaterial color="#3A3020" roughness={0.6} metalness={0.5} />
					</mesh>
					<mesh position={[0, 0.75, 0]}>
						<sphereGeometry args={[0.26, 14, 10]} />
						<meshStandardMaterial color="#FFE6B0" emissive="#FFB85C" emissiveIntensity={2.2 * lampFlicker} roughness={0.3} />
					</mesh>
					<SoftSprite position={[0, 0.75, 0]} scale={[1.8, 1.8, 1]} color="#FFC470" opacity={0.55 * lampFlicker} />
				</group>
			</group>
			{/* Bazalgette — dark coat silhouette leaning over the plans */}
			<group position={[-3.2, 0, -0.6]} rotation={[0, 0.7, 0]}>
				<mesh position={[0, 1.85, 0]}>
					<boxGeometry args={[0.95, 1.7, 0.6]} />
					<meshStandardMaterial color="#181410" roughness={1} />
				</mesh>
				<mesh position={[0, 0.85, 0]}>
					<boxGeometry args={[0.8, 0.9, 0.5]} />
					<meshStandardMaterial color="#14110D" roughness={1} />
				</mesh>
				<mesh position={[0.1, 2.9, 0]}>
					<sphereGeometry args={[0.34, 16, 12]} />
					<meshStandardMaterial color="#C9A882" roughness={0.9} />
				</mesh>
				{/* top hat */}
				<mesh position={[0.1, 3.28, 0]}>
					<cylinderGeometry args={[0.3, 0.3, 0.42, 14]} />
					<meshStandardMaterial color="#100E0B" roughness={0.85} />
				</mesh>
				<mesh position={[0.1, 3.08, 0]}>
					<cylinderGeometry args={[0.46, 0.46, 0.06, 16]} />
					<meshStandardMaterial color="#100E0B" roughness={0.85} />
				</mesh>
				{/* arm reaching toward the plans */}
				<mesh position={[0.7, 2.1, 0.45]} rotation={[0.7, 0, -0.5]}>
					<boxGeometry args={[0.28, 1.2, 0.28]} />
					<meshStandardMaterial color="#181410" roughness={1} />
				</mesh>
			</group>
			{/* floor with open cutaway hatch (the dive target) — earth texture,
			    fades during the dive so the camera passes through smoothly */}
			<mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[40, 30]} />
				<meshStandardMaterial
					map={floorTex}
					color="#6A5638"
					roughness={1}
					transparent
					opacity={1 - clamp((dive - 0.4) / 0.25, 0, 1)}
				/>
			</mesh>
			{/* hatch opening: brick shaft descending */}
			<group position={[2.4, -0.1, 1.2]}>
				{[[1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]].map(([x, z], i) =>
					x === 0 ? (
						<mesh key={i} position={[0, -2.6, z]}>
							<boxGeometry args={[3.6, 5.2, 0.34]} />
							<meshStandardMaterial map={brick} color="#7A5238" roughness={1} />
						</mesh>
					) : (
						<mesh key={i} position={[x, -2.6, 0]}>
							<boxGeometry args={[0.34, 5.2, 3.6]} />
							<meshStandardMaterial map={brick} color="#7A5238" roughness={1} />
						</mesh>
					)
				)}
				{/* shaft bottom glow — the tunnel waiting below */}
				<SoftSprite position={[0, -5, 0]} scale={[5, 3, 1]} color="#FFB45C" opacity={0.5} />
				<pointLight position={[0, -4, 0]} intensity={14} distance={12} decay={1.8} color="#FFB45C" />
			</group>
			<DustMotes t={t} count={30} span={[16, 6, 12]} centre={[-1, 2, 0]} size={0.045} color="#FFE2B0" opacity={0.4} drift={0.7} />
			<GroundGlow position={[-1.6, 0.02, 0.4]} scale={9} color="#FFB45C" opacity={0.28 * lampFlicker} />
		</>
	);
};

/** S007 — sewer under construction: arches, scaffolding, workers, swinging lamps. */
const SewerConstructionScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const brick = useMemo(() => {
		const tx = getBrickTexture().clone();
		tx.repeat.set(12, 4);
		tx.needsUpdate = true;
		return tx;
	}, []);
	const workers = useMemo(
		() => [
			{id: 0, x: -4.5, z: -1.6, sp: 0.9, dir: 1},
			{id: 1, x: 1.4, z: -3.4, sp: 0, dir: 0},
			{id: 2, x: 5.6, z: -1.2, sp: 0.7, dir: -1},
		],
		[]
	);
	return (
		<>
			<color attach="background" args={['#171008']} />
			<fog attach="fog" args={['#1E150C', 14, 54]} />
			<ambientLight intensity={0.64} color="#E8C498" />
			<hemisphereLight args={['#D2A878', '#14100A', 0.74]} />
			<directionalLight position={[0, 6, 10]} intensity={0.4} color="#FFE0B8" />
			{/* work lamps — warm motivated accents */}
			{[-7, 0, 7].map((x, i) => {
				const swing = Math.sin(t * 1.1 + i * 2) * 0.1;
				return (
					<group key={i} position={[x, 5.6, -2]} rotation={[0, 0, swing]}>
						<mesh position={[0, -0.7, 0]}>
							<boxGeometry args={[0.05, 1.4, 0.05]} />
							<meshStandardMaterial color="#14100C" roughness={1} />
						</mesh>
						<mesh position={[0, -1.5, 0]}>
							<sphereGeometry args={[0.22, 12, 9]} />
							<meshStandardMaterial color="#FFE6B0" emissive="#FFB85C" emissiveIntensity={3.4} roughness={0.3} />
						</mesh>
						<SoftSprite position={[0, -1.5, 0]} scale={[4, 4, 1]} color="#FFC470" opacity={0.85} />
						<pointLight position={[0, -1.6, 0]} intensity={30} distance={22} decay={1.6} color="#FFB45C" />
					</group>
				);
			})}
			{/* tunnel walls: brick cylinder + half-built arch section */}
			<mesh position={[0, 1.4, -6]} rotation={[0, 0, Math.PI / 2]}>
				<cylinderGeometry args={[5.4, 5.4, 44, 26, 1, true, Math.PI * 0.02, Math.PI * 0.96]} />
				<meshStandardMaterial map={brick} color="#8A5E40" roughness={1} side={THREE.BackSide} />
			</mesh>
			{/* rib rings */}
			{[-14, -7, 0, 7, 14].map((x) => (
				<mesh key={x} position={[x, 1.4, -6]} rotation={[0, 0, Math.PI / 2]}>
					<torusGeometry args={[5.3, 0.3, 8, 30, Math.PI]} />
					<meshStandardMaterial color="#5E4130" roughness={1} />
				</mesh>
			))}
			{/* floor + waste channel */}
			<mesh position={[0, -3.4, -6]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[46, 22]} />
				<meshStandardMaterial color="#3A2E22" roughness={1} />
			</mesh>
			<mesh position={[0, -3.3, -3.4]}>
				<boxGeometry args={[44, 0.5, 2.6]} />
				<meshStandardMaterial color="#2E3A18" roughness={0.6} emissive="#28320F" emissiveIntensity={0.7} />
			</mesh>
			{/* unfinished arch gap with loose bricks */}
			<mesh position={[3.4, 4.6, -1.2]} rotation={[0.2, 0, 0.3]}>
				<boxGeometry args={[3.4, 1.2, 1.4]} />
				<meshStandardMaterial map={brick} color="#7A5238" roughness={1} />
			</mesh>
			{/* brick stacks + scaffold planks */}
			{[[-9, -2.6], [-8.2, -4.6], [9.4, -3]].map(([x, z], i) => (
				<group key={i} position={[x, -3.4, z]}>
					{[0, 1, 2].map((k) => (
						<mesh key={k} position={[0, 0.32 + k * 0.62, 0]} rotation={[0, k * 0.12, 0]}>
							<boxGeometry args={[2.4, 0.56, 1.3]} />
							<meshStandardMaterial map={brick} color="#7E563A" roughness={1} />
						</mesh>
					))}
				</group>
			))}
			{[-6, 6].map((x) => (
				<group key={x}>
					<mesh position={[x, -0.6, -1.4]}>
						<boxGeometry args={[0.18, 5.6, 0.18]} />
						<meshStandardMaterial color="#4A3A26" roughness={1} />
					</mesh>
					<mesh position={[x + 1.8, -0.6, -1.4]}>
						<boxGeometry args={[0.18, 5.6, 0.18]} />
						<meshStandardMaterial color="#4A3A26" roughness={1} />
					</mesh>
					<mesh position={[x + 0.9, 1.9, -1.4]}>
						<boxGeometry args={[4.4, 0.16, 0.9]} />
						<meshStandardMaterial color="#57452E" roughness={1} />
					</mesh>
				</group>
			))}
			{/* workers: silhouette figures with helmet lamps */}
			{workers.map((w) => {
				const bob = w.sp > 0 ? Math.abs(Math.sin(t * 3.4 * w.sp + w.id)) * 0.1 : Math.sin(t * 2.2) * 0.05;
				const walkX = w.sp > 0 ? w.x + Math.sin(t * 0.7 * w.sp + w.id) * 2.2 * w.dir : w.x;
				const armSwing = w.sp > 0 ? Math.sin(t * 3.4 * w.sp + w.id) * 0.5 : Math.sin(t * 5 + w.id) * 0.7;
				return (
					<group key={w.id} position={[walkX, -3.35 + bob, w.z]} rotation={[0, w.dir !== 0 ? (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : 0.4, 0]}>
						<mesh position={[0, 1.5, 0]}>
							<boxGeometry args={[0.7, 1.2, 0.42]} />
							<meshStandardMaterial color="#171208" roughness={1} />
						</mesh>
						<mesh position={[0, 0.5, 0]}>
							<boxGeometry args={[0.6, 0.8, 0.4]} />
							<meshStandardMaterial color="#141008" roughness={1} />
						</mesh>
						<mesh position={[0, 2.36, 0]}>
							<sphereGeometry args={[0.27, 12, 10]} />
							<meshStandardMaterial color="#1A140C" roughness={1} />
						</mesh>
						{/* helmet lamp */}
						<mesh position={[0, 2.46, 0.22]}>
							<sphereGeometry args={[0.08, 8, 6]} />
							<meshStandardMaterial color="#FFE6B0" emissive="#FFB85C" emissiveIntensity={2.6} />
						</mesh>
						<SoftSprite position={[0, 2.46, 0.5]} scale={[1.3, 1.3, 1]} color="#FFC470" opacity={0.7} />
						{/* working arm */}
						<mesh position={[0.45, 1.7, 0.1]} rotation={[armSwing, 0, -0.6]}>
							<boxGeometry args={[0.22, 0.95, 0.22]} />
							<meshStandardMaterial color="#171208" roughness={1} />
						</mesh>
					</group>
				);
			})}
			{/* hammer-strike spark pulse at worker 1 */}
			<SoftSprite
				position={[1.9, -1.4, -3.2]}
				scale={[1.6, 1.6, 1]}
				color="#FFC470"
				opacity={Math.max(0, Math.sin(t * 6.4)) * 0.75}
			/>
			<DustMotes t={t} count={44} span={[36, 8, 16]} centre={[0, 0.5, -5]} size={0.05} color="#FFDFB0" opacity={0.4} drift={0.8} />
			<BokehField t={t} count={8} z={-18} spread={[36, 14]} colors={['#FFB45C', '#C99E6E']} sizeRange={[0.8, 2]} opacity={0.14} />
		</>
	);
};

/** S008 — fly through the finished brick tunnel with lamp parallax. */
const TunnelFlythroughScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const tunnelBrick = useMemo(() => {
		const tx = getBrickTexture().clone();
		tx.repeat.set(10, 3);
		tx.needsUpdate = true;
		return tx;
	}, []);
	return (
		<>
			<color attach="background" args={['#120C08']} />
			<fog attach="fog" args={['#1A130C', 12, 60]} />
			<ambientLight intensity={0.5} color="#E0B888" />
			<hemisphereLight args={['#C99E6E', '#0C0805', 0.62]} />
			<pointLight position={[0, 2.5, -52]} intensity={9} distance={40} decay={1.6} color="#C98A4E" />
			{/* the tube */}
			<mesh position={[0, 1.2, -14]} rotation={[Math.PI / 2, 0, 0]}>
				<cylinderGeometry args={[4.6, 4.6, 90, 30, 1, true]} />
				<meshStandardMaterial map={tunnelBrick} color="#96684A" roughness={1} side={THREE.BackSide} />
			</mesh>
			{/* ribs for parallax */}
			{Array.from({length: 15}, (_, i) => (
				<mesh key={i} position={[0, 1.2, 14 - i * 6]}>
					<torusGeometry args={[4.5, 0.26, 8, 32, Math.PI]} />
					<meshStandardMaterial color="#5E4130" roughness={1} />
				</mesh>
			))}
			{/* floor walkway + waste channel */}
			<mesh position={[0, -3.1, -14]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[10, 92]} />
				<meshStandardMaterial color="#38302A" roughness={1} />
			</mesh>
			<mesh position={[1.9, -3, -14]}>
				<boxGeometry args={[1.7, 0.42, 90]} />
				<meshStandardMaterial color="#263018" roughness={0.5} emissive="#1F2A10" emissiveIntensity={0.8} />
			</mesh>
			{/* water glint moving along the channel */}
			{Array.from({length: 10}, (_, i) => {
				const z = ((t * 3 + i * 9) % 90) - 45;
				return <SoftSprite key={i} position={[1.9, -2.7, z]} scale={[1.4, 0.5, 1]} color="#7FA850" opacity={0.4} />;
			})}
			{/* wall lamps receding — the parallax engine */}
			{Array.from({length: 9}, (_, i) => {
				const z = 12 - i * 7.5;
				const side = i % 2 === 0 ? -3.4 : 3.4;
				const flick = 0.85 + 0.15 * Math.sin(t * 9 + i * 2.4);
				return (
					<group key={i} position={[side, 1.6, z]}>
						<mesh>
							<boxGeometry args={[0.14, 1, 0.14]} />
							<meshStandardMaterial color="#241C14" roughness={1} />
						</mesh>
						<mesh position={[0, -0.6, 0]}>
							<sphereGeometry args={[0.17, 10, 8]} />
							<meshStandardMaterial color="#FFE6B0" emissive="#FFB85C" emissiveIntensity={2.2 * flick} roughness={0.3} />
						</mesh>
						<SoftSprite position={[0, -0.6, 0]} scale={[2.8, 2.8, 1]} color="#FFC470" opacity={0.62 * flick} />
						{side < 0 ? <pointLight position={[0, -0.7, 0]} intensity={24} distance={16} decay={1.6} color="#FFB45C" /> : null}
					</group>
				);
			})}
			<DustMotes t={t} count={36} span={[8, 6, 60]} centre={[0, 0.4, -14]} size={0.05} color="#FFDFB0" opacity={0.36} drift={1.1} />
		</>
	);
};

/** S009 — macro push on the sewer brick as it transforms into Roman concrete. */
const BrickToConcreteScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const e = ease(p);
	const brick = useMemo(() => {
		const tx = getBrickTexture().clone();
		tx.repeat.set(8, 5);
		tx.needsUpdate = true;
		return tx;
	}, []);
	const concrete = useMemo(() => {
		const tx = getConcreteTexture().clone();
		tx.repeat.set(8, 5);
		tx.needsUpdate = true;
		return tx;
	}, []);
	const morph = smoothstep(0.3, 0.78, p);
	const brickMat = useMemo(() => new THREE.MeshStandardMaterial({roughness: 0.96}), []);
	const concMat = useMemo(() => new THREE.MeshStandardMaterial({roughness: 0.9}), []);
	brickMat.map = brick;
	brickMat.color = new THREE.Color('#8A5E40');
	brickMat.transparent = true;
	brickMat.opacity = 1 - morph * 0.96;
	brickMat.needsUpdate = true;
	concMat.map = concrete;
	concMat.color = new THREE.Color('#B8B2A0');
	concMat.transparent = true;
	concMat.opacity = morph;
	concMat.needsUpdate = true;
	const mortarGlow = Math.sin(clamp((p - 0.3) / 0.4, 0, 1) * Math.PI);
	return (
		<>
			<color attach="background" args={['#1A140E']} />
			<ambientLight intensity={0.55} color={morph > 0.5 ? '#C9C4B4' : '#E0B888'} />
			<hemisphereLight args={['#D8C4A0', '#14100C', 0.7]} />
			<directionalLight position={[3, 6, 8]} intensity={1.15} color={morph > 0.5 ? '#DCE0E4' : '#FFD9A8'} />
			<pointLight position={[-4, 2, 6]} intensity={18 * mortarGlow} distance={16} decay={1.8} color="#FFC470" />
			{/* brick wall face */}
			<mesh position={[0, 1.5, 0]} material={brickMat}>
				<planeGeometry args={[26, 15]} />
			</mesh>
			{/* Roman concrete layer fading in above it */}
			<mesh position={[0, 1.5, 0.04]} material={concMat}>
				<planeGeometry args={[26, 15]} />
			</mesh>
			{/* mortar joint lines on the concrete for structure */}
			{Array.from({length: 5}, (_, i) => (
				<mesh key={i} position={[-8 + i * 4, 1.5, 0.07]} rotation={[0, 0, (i % 2 ? 0.4 : -0.3)]}>
					<planeGeometry args={[0.14, 15]} />
					<meshBasicMaterial color="#6E6A5C" transparent opacity={morph * 0.7} />
				</mesh>
			))}
			{/* transition dust puff */}
			{Array.from({length: 10}, (_, i) => {
				const burst = Math.sin(clamp((p - 0.28) / 0.5, 0, 1) * Math.PI);
				if (burst < 0.05) return null;
				const a = (i / 10) * TWO_PI + t * 0.3;
				return (
					<SoftSprite
						key={i}
						position={[Math.cos(a) * (2.4 + i * 0.32), 1.5 + Math.sin(a) * (1.9 + i * 0.2), 1.4]}
						scale={[1.5, 1.5, 1]}
						color={i % 2 ? '#D8CDB4' : '#A8987C'}
						opacity={0.4 * burst}
					/>
				);
			})}
			<DustMotes t={t} count={26} span={[18, 10, 5]} centre={[0, 1.5, 1.6]} size={0.05} color="#E8DCC0" opacity={0.4} drift={0.6} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: LondonSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'parliament_aerial') {
			camera.position.set(-16 + e * 11, 15.5 - e * 7.6, 30 - e * 16);
			camera.lookAt(5, 4.5, -30);
		} else if (mode === 'thames_odor') {
			camera.position.set(-5.4 + e * 9.6, 2.75 + Math.sin(p * Math.PI) * 0.14, 14.5 - e * 3.4);
			camera.lookAt(1.5 + e * 1.6, 5.6, -40);
		} else if (mode === 'city_cutaway') {
			camera.position.set(-9 + e * 15, 6.2 - e * 2.2, 21 - e * 4);
			camera.lookAt(-2 + e * 13, 0.6 - e * 2.2, 0);
		} else if (mode === 'heatwave_bank') {
			camera.position.set(-7.5 + e * 15, 2.5 - e * 0.4, 10.5 - e * 1.4);
			camera.lookAt(-3 + e * 11, -0.6, -7);
		} else if (mode === 'bazalgette_plans') {
			// close on the drawings, then dive through the floor hatch
			const dive = ease(clamp((p - 0.42) / 0.58, 0, 1));
			camera.position.set(-2.4 + dive * 5.8, 3.1 - dive * 5.6, 2.4 - dive * 0.6);
			camera.lookAt(-1.6 + dive * 4.4, 1.15 - dive * 6.6, 0.2 + dive * 0.9);
		} else if (mode === 'sewer_construction') {
			camera.position.set(-7.5 + e * 13, 1.6 + Math.sin(p * Math.PI) * 0.12, -2.4 - e * 0.8);
			camera.lookAt(-3.5 + e * 13, 0.5, -5.2);
		} else if (mode === 'tunnel_flythrough') {
			camera.position.set(Math.sin(p * 2.2) * 0.35, 1.35 + Math.sin(p * Math.PI) * 0.18, 16 - e * 34);
			camera.lookAt(Math.sin(p * 2.2 + 0.4) * 0.5, 1.2, 4 - e * 34);
		} else {
			// brick_to_concrete — macro push-in
			camera.position.set(Math.sin(p * 0.9) * 0.2, 1.6 + Math.sin(p * 1.4) * 0.1, 7.4 - e * 4.1);
			camera.lookAt(0, 1.5, 0);
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const LondonScene3D: React.FC<LondonScene3DProps> = (props) => {
	const {p, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: LondonSceneMode = props.sceneMode ?? 'parliament_aerial';
	const bg =
		mode === 'parliament_aerial'
			? '#C4A87E'
			: mode === 'thames_odor'
			? '#A8946E'
			: mode === 'city_cutaway'
			? '#A2916F'
			: mode === 'heatwave_bank'
			? '#D8B98A'
			: mode === 'brick_to_concrete'
			? '#1A140E'
			: '#171008';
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
				{mode === 'parliament_aerial' ? <ParliamentAerialScene p={p} t={t} /> : null}
				{mode === 'thames_odor' ? <ThamesOdorScene p={p} t={t} /> : null}
				{mode === 'city_cutaway' ? <CityCutawayScene p={p} t={t} /> : null}
				{mode === 'heatwave_bank' ? <HeatwaveBankScene p={p} t={t} /> : null}
				{mode === 'bazalgette_plans' ? <BazalgettePlansScene p={p} t={t} /> : null}
				{mode === 'sewer_construction' ? <SewerConstructionScene p={p} t={t} /> : null}
				{mode === 'tunnel_flythrough' ? <TunnelFlythroughScene p={p} t={t} /> : null}
				{mode === 'brick_to_concrete' ? <BrickToConcreteScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			{mode === 'parliament_aerial' ? (
				<div
					style={{
						position: 'absolute',
						top: '16%',
						left: 0,
						right: 0,
						textAlign: 'center',
						fontFamily: 'Georgia, "Times New Roman", serif',
						fontSize: 92,
						letterSpacing: 14,
						color: '#3A2B1C',
						textShadow: '0 2px 18px rgba(255,236,196,0.55)',
						opacity: clamp((p - 0.12) / 0.2, 0, 1) * clamp((0.94 - p) / 0.14, 0, 1),
						pointerEvents: 'none',
					}}
				>
					1858
				</div>
			) : null}
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#D8A15A" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
