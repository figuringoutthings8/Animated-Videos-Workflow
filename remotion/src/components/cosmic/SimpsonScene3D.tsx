import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {BokehField, DustMotes, SoftSprite, easeInOut} from './AtmosphereShared';
import {clamp, mulberry32, smoothstep} from './textures';

export type SimpsonSceneMode =
	| 'hospitals_side'
	| 'patient_split'
	| 'flow_overhead'
	| 'paradox_title'
	| 'lesson_pivot'
	| 'hotel_corridor';

export interface SimpsonScene3DProps {
	sceneMode?: SimpsonSceneMode;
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
// Palette — analytical mystery: navy, white, teal
// ---------------------------------------------------------------------------

const NAVY = '#0A0F2B';
const DEEP = '#070B22';
const TEAL = '#2DD4BF';
const TEAL_HI = '#5EEAD4';
const WHITE = '#F2F6FF';
const SLATE = '#7C8CB8';

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

/** Hospital facade — window grid, readable at shot distance. */
const getFacadeTexture = (seed: number): THREE.CanvasTexture => {
	const w = 512;
	const h = 768;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	g.fillStyle = '#E8ECF8';
	g.fillRect(0, 0, w, h);
	// subtle panel bands
	g.fillStyle = '#D5DBEE';
	for (let y = 0; y < h; y += 96) g.fillRect(0, y, w, 6);
	const rnd = mulberry32(seed);
	for (let row = 0; row < 9; row++) {
		for (let col = 0; col < 5; col++) {
			const x = 34 + col * 96;
			const y = 40 + row * 80;
			const lit = rnd() > 0.35;
			g.fillStyle = lit ? (rnd() > 0.6 ? '#BFF7EF' : '#9FE8DC') : '#5E6B90';
			g.fillRect(x, y, 64, 48);
			g.strokeStyle = '#AAB4D0';
			g.lineWidth = 4;
			g.strokeRect(x, y, 64, 48);
		}
	}
	// ground-floor entrance band
	g.fillStyle = '#101736';
	g.fillRect(0, h - 96, w, 96);
	g.fillStyle = TEAL;
	g.fillRect(w / 2 - 70, h - 88, 140, 88);
	return new THREE.CanvasTexture(c);
};

/** Glowing medical cross emblem. */
const getCrossTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 256, 256);
	g.fillStyle = '#FFFFFF';
	g.shadowColor = TEAL;
	g.shadowBlur = 28;
	g.fillRect(96, 40, 64, 176);
	g.fillRect(40, 96, 176, 64);
	return new THREE.CanvasTexture(c);
};

/** Text sprite — label plates for in-scene objects. */
const getTextTexture = (
	label: string,
	opts: {bg?: string; fg?: string; font?: number; w?: number; h?: number; stroke?: string} = {}
): THREE.CanvasTexture => {
	const w = opts.w ?? 512;
	const h = opts.h ?? 192;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, w, h);
	if (opts.bg) {
		g.fillStyle = opts.bg;
		g.beginPath();
		const r = 28;
		g.moveTo(r, 0);
		g.arcTo(w, 0, w, h, r);
		g.arcTo(w, h, 0, h, r);
		g.arcTo(0, h, 0, 0, r);
		g.arcTo(0, 0, w, 0, r);
		g.closePath();
		g.fill();
	}
	if (opts.stroke) {
		g.strokeStyle = opts.stroke;
		g.lineWidth = 8;
		g.stroke();
	}
	g.fillStyle = opts.fg ?? WHITE;
	g.font = `bold ${opts.font ?? 96}px Arial, sans-serif`;
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(label, w / 2, h / 2 + 4);
	return new THREE.CanvasTexture(c);
};

/** Big question mark. */
const getQuestionTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 384;
	c.height = 512;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 384, 512);
	g.fillStyle = WHITE;
	g.shadowColor = TEAL;
	g.shadowBlur = 40;
	g.font = 'bold 400px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText('?', 192, 268);
	return new THREE.CanvasTexture(c);
};

/** Simpson's paradox title plate. */
const getTitleTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 1600;
	c.height = 448;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 1600, 448);
	g.fillStyle = WHITE;
	g.font = 'bold 150px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.shadowColor = TEAL;
	g.shadowBlur = 32;
	g.fillText("SIMPSON'S", 800, 150);
	g.fillStyle = TEAL_HI;
	g.fillText('PARADOX', 800, 320);
	return new THREE.CanvasTexture(c);
};

/** Tiny fictional-data disclaimer plate. */
const getFictionalTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 768;
	c.height = 96;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 768, 96);
	g.fillStyle = 'rgba(124,140,184,0.92)';
	g.fillRect(0, 0, 768, 96);
	g.fillStyle = '#0A0F2B';
	g.font = 'bold 46px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText('FICTIONAL ILLUSTRATIVE DATA', 384, 52);
	return new THREE.CanvasTexture(c);
};

/** Success-rate bar sprite (rounded, value printed). */
const getBarTexture = (label: string, pct: number, color: string): THREE.CanvasTexture => {
	const w = 320;
	const h = 768;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, w, h);
	// track
	g.fillStyle = 'rgba(242,246,255,0.14)';
	g.fillRect(40, 40, w - 80, h - 160);
	// fill from bottom
	const fillH = ((h - 160) * pct) / 100;
	g.fillStyle = color;
	g.fillRect(40, h - 120 - fillH, w - 80, fillH);
	g.strokeStyle = WHITE;
	g.lineWidth = 6;
	g.strokeRect(40, 40, w - 80, h - 160);
	// value + label
	g.fillStyle = WHITE;
	g.font = 'bold 110px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(`${pct}%`, w / 2, h - 150);
	g.font = 'bold 46px Arial, sans-serif';
	g.fillStyle = SLATE;
	g.fillText(label, w / 2, h - 64);
	return new THREE.CanvasTexture(c);
};

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

const Glow: React.FC<{position: [number, number, number]; scale: number; color: string; opacity: number}> = ({
	position,
	scale,
	color,
	opacity,
}) => (
	<SoftSprite position={position} scale={scale} color={color} opacity={Math.max(0, Math.min(1, opacity))} />
);

const GroundGlow: React.FC<{position: [number, number, number]; scale: number; color: string; opacity: number}> = ({
	position,
	scale,
	color,
	opacity,
}) => (
	<mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
		<planeGeometry args={[scale, scale]} />
		<meshBasicMaterial
			color={color}
			transparent
			opacity={Math.max(0, Math.min(1, opacity))}
			depthWrite={false}
			blending={THREE.AdditiveBlending}
		/>
	</mesh>
);

/** Stylized hospital building — facade box + roof + cross emblem. */
const Hospital: React.FC<{
	position: [number, number, number];
	scale?: number;
	seed: number;
	crossPulse: number;
	label: string;
	labelTex: THREE.CanvasTexture;
}> = ({position, scale = 1, seed, crossPulse, label, labelTex}) => {
	const facade = useMemo(() => getFacadeTexture(seed), [seed]);
	const cross = useMemo(() => getCrossTexture(), []);
	return (
		<group position={position} scale={scale}>
			{/* body */}
			<mesh position={[0, 5, 0]} castShadow>
				<boxGeometry args={[7, 10, 5]} />
				<meshStandardMaterial map={facade} roughness={0.8} metalness={0.05} />
			</mesh>
			{/* roof cap */}
			<mesh position={[0, 10.4, 0]}>
				<boxGeometry args={[7.6, 0.9, 5.6]} />
				<meshStandardMaterial color="#C6CEe6" roughness={0.7} />
			</mesh>
			{/* cross emblem */}
			<mesh position={[0, 8.6, 2.62]}>
				<planeGeometry args={[2.2, 2.2]} />
				<meshBasicMaterial map={cross} transparent depthWrite={false} />
			</mesh>
			<Glow position={[0, 8.6, 2.8]} scale={4.5} color={TEAL} opacity={0.35 + crossPulse * 0.45} />
			{/* label plate */}
			<mesh position={[0, 12.4, 0]}>
				<planeGeometry args={[6.4, 2.4]} />
				<meshBasicMaterial map={labelTex} transparent depthWrite={false} />
			</mesh>
			{/* door light */}
			<mesh position={[0, 0.9, 2.55]}>
				<planeGeometry args={[2.4, 1.8]} />
				<meshBasicMaterial color={TEAL_HI} transparent opacity={0.85} depthWrite={false} />
			</mesh>
			<GroundGlow position={[0, 0.05, 3.4]} scale={11} color={TEAL} opacity={0.3} />
		</group>
	);
};

// ---------------------------------------------------------------------------
// Mode: hospitals_side — two hospitals, overall bars, question mark
// ---------------------------------------------------------------------------

const HospitalsSideScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const labelA = useMemo(() => getTextTexture('HOSPITAL A', {bg: '#101736', fg: TEAL_HI, font: 78, w: 640}), []);
	const labelB = useMemo(() => getTextTexture('HOSPITAL B', {bg: '#101736', fg: WHITE, font: 78, w: 640}), []);
	const barA = useMemo(() => getBarTexture('overall', 92, TEAL), []);
	const barB = useMemo(() => getBarTexture('overall', 87, '#8FA3CF'), []);
	const qTex = useMemo(() => getQuestionTexture(), []);
	const fic = useMemo(() => getFictionalTexture(), []);

	const barsIn = smoothstep(0.3, 0.5, p);
	const qIn = smoothstep(0.62, 0.78, p);
	const qBob = Math.sin(t * 3.2) * 0.35;
	const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);

	return (
		<>
			{/* graded backdrop + floor */}
			<mesh position={[0, 14, -26]}>
				<planeGeometry args={[90, 60]} />
				<meshBasicMaterial color={DEEP} />
			</mesh>
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[90, 90]} />
				<meshStandardMaterial color="#0D1435" roughness={0.95} />
			</mesh>
			<GroundGlow position={[0, 0.04, 4]} scale={44} color="#123B5E" opacity={0.5} />
			<Glow position={[0, 12, -25]} scale={46} color="#123B5E" opacity={0.55} />
			<Glow position={[0, 5, -25]} scale={30} color={TEAL} opacity={0.14} />

			<Hospital position={[-8, 0, -6]} seed={7} crossPulse={pulse} label="A" labelTex={labelA} />
			<Hospital position={[8, 0, -6]} seed={13} crossPulse={0.5 + 0.5 * Math.sin(t * 2.4 + 1.6)} label="B" labelTex={labelB} />

			{/* overall success bars — A ahead */}
			{barsIn > 0.02
				? [
						{x: -2.9, tex: barA, h: 11.5},
						{x: 2.9, tex: barB, h: 10.2},
				  ].map((b, i) => {
						const grow = clamp(barsIn * 1.25 - i * 0.08, 0.001, 1);
						return (
							<group key={i} position={[b.x, 0.55, 6.5]}>
								<mesh scale={[1, grow, 1]} position={[0, (b.h * grow) / 2, 0]}>
									<planeGeometry args={[3.4, b.h]} />
									<meshBasicMaterial map={b.tex} transparent depthWrite={false} />
								</mesh>
								<Glow position={[0, b.h * grow * 0.55, -0.3]} scale={7} color={i ? '#8FA3CF' : TEAL} opacity={0.3 * grow} />
							</group>
						);
				  })
				: null}

			{/* question mark — the contradiction */}
			{qIn > 0.02 ? (
				<group position={[0, 14.5 + qBob, -2]} scale={qIn * (1.1 + 0.05 * Math.sin(t * 4))}>
					<mesh>
						<planeGeometry args={[4.4, 5.8]} />
						<meshBasicMaterial map={qTex} transparent depthWrite={false} />
					</mesh>
					<Glow position={[0, 0, -0.2]} scale={11} color={TEAL} opacity={0.5 + 0.2 * Math.sin(t * 5)} />
				</group>
			) : null}

			{/* fictional-data plate */}
			<mesh position={[0, 1.1, 9.5]}>
				<planeGeometry args={[5.6, 0.7]} />
				<meshBasicMaterial map={fic} transparent depthWrite={false} />
			</mesh>

			<DustMotes t={t} count={26} span={[40, 18, 24]} color={TEAL_HI} size={0.14} opacity={0.5} />
			<BokehField t={t} count={8} z={-14} spread={[46, 16]} colors={[TEAL, WHITE]} sizeRange={[0.3, 0.8]} opacity={0.35} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: patient_split — patients split into low/high-risk groups with counts
// ---------------------------------------------------------------------------

interface Chip {
	x: number;
	z: number;
	high: boolean;
	ph: number;
	id: number;
}

const buildChips = (): Chip[] => {
	const rnd = mulberry32(42);
	const chips: Chip[] = [];
	// 14 low-risk + 8 high-risk chips, mixed at start
	for (let i = 0; i < 22; i++) {
		const high = i >= 14;
		chips.push({
			x: (rnd() - 0.5) * 22,
			z: (rnd() - 0.5) * 10,
			high,
			ph: rnd() * TWO_PI,
			id: i,
		});
	}
	return chips;
};

const PatientSplitScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const chips = useMemo(buildChips, []);
	const lowLabel = useMemo(() => getTextTexture('LOW RISK · 14', {bg: '#0E2B33', fg: TEAL_HI, font: 72, w: 700}), []);
	const highLabel = useMemo(() => getTextTexture('HIGH RISK · 8', {bg: '#1A2140', fg: WHITE, font: 72, w: 720}), []);
	// split progress grows across both pathPhase halves
	const split = smoothstep(0.1, 0.7, p);
	const labelsIn = smoothstep(0.45, 0.62, p);

	return (
		<>
			<mesh position={[0, 12, -24]}>
				<planeGeometry args={[80, 50]} />
				<meshBasicMaterial color={DEEP} />
			</mesh>
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[80, 60]} />
				<meshStandardMaterial color="#0C1230" roughness={0.95} />
			</mesh>
			<GroundGlow position={[0, 0.03, 0]} scale={50} color="#123B5E" opacity={0.45} />

			{/* divider seam */}
			<mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[0.35, 34]} />
				<meshBasicMaterial color={SLATE} transparent opacity={0.55 * split} depthWrite={false} />
			</mesh>

			{chips.map((c) => {
				// target cluster: low-risk left, high-risk right
				const lane = c.high ? 1 : -1;
				const idxInLane = c.id % 7;
				const tx = lane * (3.8 + (idxInLane % 3) * 1.15);
				const tz = -5 + Math.floor(idxInLane / 3) * 2.6 + (c.id % 2) * 0.7;
				const x = c.x + (tx - c.x) * split;
				const z = c.z + (tz - c.z) * split;
				const bob = Math.sin(t * 2.2 + c.ph) * 0.28;
				const spin = t * 0.6 + c.ph;
				return (
					<group key={c.id} position={[x, 1.5 + bob, z]} rotation={[0, spin, 0]}>
						<mesh>
							<boxGeometry args={[1.5, 1.5, 0.3]} />
							<meshStandardMaterial
								color={c.high ? WHITE : TEAL}
								emissive={c.high ? '#3B4668' : '#0E4A44'}
								emissiveIntensity={0.9}
								roughness={0.4}
							/>
						</mesh>
						<Glow position={[0, 0, -0.35]} scale={3.4} color={c.high ? WHITE : TEAL} opacity={0.4} />
						<GroundGlow position={[0, -1.4, 0.4]} scale={2.3} color={c.high ? '#8FA3CF' : TEAL} opacity={0.18} />
					</group>
				);
			})}

			{/* group count plates */}
			{labelsIn > 0.02 ? (
				<>
					<group position={[-3.7, 8.4, -3]} scale={labelsIn}>
						<mesh>
							<planeGeometry args={[6.4, 1.9]} />
							<meshBasicMaterial map={lowLabel} transparent depthWrite={false} />
						</mesh>
						<Glow position={[0, 0, -0.2]} scale={7} color={TEAL} opacity={0.3} />
					</group>
					<group position={[3.7, 8.4, -3]} scale={labelsIn}>
						<mesh>
							<planeGeometry args={[6.6, 1.9]} />
							<meshBasicMaterial map={highLabel} transparent depthWrite={false} />
						</mesh>
						<Glow position={[0, 0, -0.2]} scale={7} color={WHITE} opacity={0.26} />
					</group>
				</>
			) : null}

			{/* horizon lift so the upper frame is never dead black */}
			<Glow position={[0, 9, -23]} scale={46} color="#123B5E" opacity={0.8} />
			<Glow position={[-8, 6, -23]} scale={26} color={TEAL} opacity={0.3} />
			<Glow position={[7, 14, -24]} scale={30} color="#1B2E6B" opacity={0.55} />
			<DustMotes t={t} count={22} span={[36, 14, 22]} color={TEAL_HI} size={0.13} opacity={0.45} />
			<BokehField t={t} count={8} z={-12} spread={[40, 14]} colors={[TEAL, WHITE]} sizeRange={[0.3, 0.7]} opacity={0.3} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: flow_overhead — patient chips stream into the hospitals (A gets more high-risk)
// ---------------------------------------------------------------------------

const flowPath = (
	t0: number,
	from: [number, number],
	to: [number, number],
	arc: number
): [number, number] => {
	const u = t0;
	const cx = (from[0] + to[0]) / 2;
	const cz = (from[1] + to[1]) / 2 + arc;
	const x = (1 - u) * (1 - u) * from[0] + 2 * (1 - u) * u * cx + u * u * to[0];
	const z = (1 - u) * (1 - u) * from[1] + 2 * (1 - u) * u * cz + u * u * to[1];
	return [x, z];
};

const FlowOverheadScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const labelA = useMemo(() => getTextTexture('HOSPITAL A', {bg: '#101736', fg: TEAL_HI, font: 78, w: 640}), []);
	const labelB = useMemo(() => getTextTexture('HOSPITAL B', {bg: '#101736', fg: WHITE, font: 78, w: 640}), []);
	const fic = useMemo(() => getFictionalTexture(), []);
	const rnd = useMemo(() => mulberry32(99), []);
	const streams = useMemo(() => {
		const arr: {high: boolean; laneA: boolean; off: number; wob: number}[] = [];
		// A receives more high-risk (white) chips
		for (let i = 0; i < 26; i++) {
			arr.push({high: i % 5 < 3, laneA: i % 2 === 0, off: (i / 26 + rnd() * 0.06) % 1, wob: rnd() * TWO_PI});
		}
		return arr;
	}, [rnd]);

	const flow = smoothstep(0.12, 0.85, p);

	return (
		<>
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[90, 90]} />
				<meshStandardMaterial color="#0B1130" roughness={0.95} />
			</mesh>
			<GroundGlow position={[0, 0.03, 0]} scale={56} color="#123B5E" opacity={0.5} />

			{/* hospitals at the top of the overhead frame */}
			<Hospital position={[-9, 0, -14]} scale={0.8} seed={7} crossPulse={0.5 + 0.5 * Math.sin(t * 2.4)} label="A" labelTex={labelA} />
			<Hospital position={[9, 0, -14]} scale={0.8} seed={13} crossPulse={0.5 + 0.5 * Math.sin(t * 2.4 + 1.4)} label="B" labelTex={labelB} />

			{/* patient source clusters at bottom */}
			{Array.from({length: 12}, (_, i) => {
				const high = i >= 7;
				const x = (i % 6) * 2.6 - 6.5 + (high ? 16 : 0) * 0;
				return (
					<group key={i} position={[(i % 6) * 2.4 - 6.0 + (high ? 2.5 : -2.5), 1.3 + Math.sin(t * 2 + i) * 0.2, 10.5 + Math.floor(i / 6) * 2.4]}>
						<mesh rotation={[0, t * 0.5 + i, 0]}>
							<boxGeometry args={[1.4, 1.4, 0.3]} />
							<meshStandardMaterial color={high ? WHITE : TEAL} emissive={high ? '#3B4668' : '#0E4A44'} emissiveIntensity={0.9} roughness={0.4} />
						</mesh>
						<Glow position={[0, 0, -0.3]} scale={3} color={high ? WHITE : TEAL} opacity={0.35} />
					</group>
				);
			})}

			{/* flowing chips along curved paths */}
			{streams.map((s, i) => {
				const u = ((s.off + flow * 1.25) % 1 + 1) % 1;
				if (flow < 0.02 || u < 0.02 || u > 0.985) return null;
				const target: [number, number] = s.laneA ? [-9, -10.5] : [9, -10.5];
				const from: [number, number] = [s.laneA ? -4 + (s.high ? 6 : 0) : 4 + (s.high ? 6 : 0), 13];
				const [x, z] = flowPath(u, from, target, s.laneA ? 4 : -4);
				const y = 2.4 + Math.sin(u * Math.PI) * 3.4 + Math.sin(t * 3 + s.wob) * 0.3;
				return (
					<group key={i} position={[x, y, z]} rotation={[0, t * 2 + i, 0]}>
						<mesh>
							<boxGeometry args={[1.7, 1.7, 0.34]} />
							<meshStandardMaterial
								color={s.high ? WHITE : TEAL}
								emissive={s.high ? '#4A5578' : '#0E4A44'}
								emissiveIntensity={1.1}
								roughness={0.35}
							/>
						</mesh>
						<Glow position={[0, 0, -0.3]} scale={3.6} color={s.high ? WHITE : TEAL} opacity={0.5} />
					</group>
				);
			})}

			{/* flow direction hint arrows */}
			{flow > 0.05
				? [-4.5, 4.5].map((x, i) => (
						<mesh key={i} position={[x, 0.1, 1]} rotation={[-Math.PI / 2, 0, 0]}>
							<planeGeometry args={[1.4, 9]} />
							<meshBasicMaterial color={TEAL} transparent opacity={0.34 * flow} depthWrite={false} />
						</mesh>
				  ))
				: null}

			<mesh position={[0, 0.09, 8.5]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[9.4, 1.16]} />
				<meshBasicMaterial map={fic} transparent depthWrite={false} />
			</mesh>

			<DustMotes t={t} count={24} span={[40, 12, 40]} color={TEAL_HI} size={0.13} opacity={0.4} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: paradox_title — centered mathematical composition
// ---------------------------------------------------------------------------

const ParadoxTitleScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const title = useMemo(getTitleTexture, []);
	const sepLabel = useMemo(() => getTextTexture('SEPARATE GROUPS', {bg: '#0E2B33', fg: TEAL_HI, font: 64, w: 760}), []);
	const combLabel = useMemo(() => getTextTexture('COMBINED', {bg: '#1A2140', fg: WHITE, font: 64, w: 560}), []);

	const titleIn = smoothstep(0.06, 0.24, p);
	const sepIn = smoothstep(0.28, 0.44, p);
	const combIn = smoothstep(0.5, 0.66, p);
	const flip = smoothstep(0.66, 0.84, p);
	const titleBob = Math.sin(t * 1.8) * 0.3;

	return (
		<>
			<mesh position={[0, 12, -26]}>
				<planeGeometry args={[90, 60]} />
				<meshBasicMaterial color={DEEP} />
			</mesh>
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[80, 60]} />
				<meshStandardMaterial color="#0C1230" roughness={0.95} />
			</mesh>
			<GroundGlow position={[0, 0.03, -2]} scale={48} color="#123B5E" opacity={0.5} />

			{/* title */}
			<group position={[0, 21.6 + titleBob, -4]} scale={titleIn}>
				<mesh>
					<planeGeometry args={[22, 6.2]} />
					<meshBasicMaterial map={title} transparent depthWrite={false} />
				</mesh>
				<Glow position={[0, 0, -0.4]} scale={26} color={TEAL} opacity={0.4 + 0.15 * Math.sin(t * 3)} />
			</group>

			{/* separate-groups panel (two same-direction bars) — stacked for portrait */}
			<group position={[0, 12.3, -1]} scale={sepIn}>
				<mesh>
					<planeGeometry args={[15.5, 7.2]} />
					<meshStandardMaterial color="#0E1538" roughness={0.85} />
				</mesh>
				<mesh position={[0, 4.4, 0.1]}>
					<planeGeometry args={[12.6, 1.7]} />
					<meshBasicMaterial map={sepLabel} transparent depthWrite={false} />
				</mesh>
				{/* two mini bars, both leaning the same way (B above A) */}
				{[
					{x: -3.4, h: 4.6, c: TEAL},
					{x: 3.4, h: 5.4, c: WHITE},
				].map((b, i) => (
					<mesh key={i} position={[b.x, -1.4 + (b.h * sepIn) / 2, 0.15]} scale={[1, sepIn, 1]}>
						<planeGeometry args={[3.4, b.h]} />
						<meshBasicMaterial color={b.c} transparent opacity={0.9} depthWrite={false} />
					</mesh>
				))}
			</group>

			{/* combined panel — arrow flips direction */}
			<group position={[0, 4.9, -1]} scale={combIn}>
				<mesh>
					<planeGeometry args={[15.5, 7.2]} />
					<meshStandardMaterial color="#111840" roughness={0.85} />
				</mesh>
				<mesh position={[0, 4.4, 0.1]}>
					<planeGeometry args={[9.4, 1.7]} />
					<meshBasicMaterial map={combLabel} transparent depthWrite={false} />
				</mesh>
				{/* reversal arrow: starts pointing down-right (same), flips up */}
				<group position={[0, -0.2, 0.2]} rotation={[0, 0, (1 - flip) * -0.55 + flip * 0.55]}>
					<mesh>
						<planeGeometry args={[6.6, 0.8]} />
						<meshBasicMaterial color={flip > 0.5 ? TEAL_HI : WHITE} transparent depthWrite={false} />
					</mesh>
					<mesh position={[3.7, 0, 0]} rotation={[0, 0, Math.PI / 4]}>
						<planeGeometry args={[1.9, 0.8]} />
						<meshBasicMaterial color={flip > 0.5 ? TEAL_HI : WHITE} transparent depthWrite={false} />
					</mesh>
					<mesh position={[3.7, -0.95, 0]} rotation={[0, 0, -Math.PI / 4]}>
						<planeGeometry args={[1.9, 0.8]} />
						<meshBasicMaterial color={flip > 0.5 ? TEAL_HI : WHITE} transparent depthWrite={false} />
					</mesh>
				</group>
				{flip > 0.03 ? (
					<Glow position={[0, -0.6, 0.4]} scale={13} color={TEAL} opacity={flip * (0.5 + 0.2 * Math.sin(t * 6))} />
				) : null}
			</group>

			<DustMotes t={t} count={24} span={[38, 16, 20]} color={TEAL_HI} size={0.14} opacity={0.45} />
			<BokehField t={t} count={9} z={-16} spread={[44, 18]} colors={[TEAL, WHITE]} sizeRange={[0.3, 0.8]} opacity={0.35} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: lesson_pivot — hospitals dissolve as a corridor seam of light opens
// ---------------------------------------------------------------------------

const LessonPivotScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const labelA = useMemo(() => getTextTexture('HOSPITAL A', {bg: '#101736', fg: TEAL_HI, font: 78, w: 640}), []);
	const labelB = useMemo(() => getTextTexture('HOSPITAL B', {bg: '#101736', fg: WHITE, font: 78, w: 640}), []);
	const seam = smoothstep(0.25, 0.7, p);
	const dim = 1 - smoothstep(0.5, 0.9, p) * 0.55;
	// drifting digits — numbers without context
	const digits = useMemo(() => {
		const rnd = mulberry32(5);
		return Array.from({length: 16}, () => ({
			x: (rnd() - 0.5) * 34,
			y: 3 + rnd() * 15,
			z: -8 + rnd() * 16,
			v: 0.4 + rnd() * 1.4,
			ph: rnd() * TWO_PI,
		}));
	}, []);
	const digitTex = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 128;
		c.height = 128;
		const g = c.getContext('2d')!;
		g.clearRect(0, 0, 128, 128);
		g.fillStyle = 'rgba(242,246,255,0.85)';
		g.font = 'bold 96px Arial, sans-serif';
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.fillText('7', 64, 66);
		return new THREE.CanvasTexture(c);
	}, []);

	return (
		<>
			<mesh position={[0, 14, -26]}>
				<planeGeometry args={[90, 60]} />
				<meshBasicMaterial color={DEEP} />
			</mesh>
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[90, 90]} />
				<meshStandardMaterial color="#0D1435" roughness={0.95} />
			</mesh>
			<GroundGlow position={[0, 0.04, 2]} scale={44} color="#123B5E" opacity={0.45} />

			<group scale={dim}>
				<Hospital position={[-11, 0, -7]} seed={7} crossPulse={0.5 + 0.5 * Math.sin(t * 2.4)} label="A" labelTex={labelA} />
				<Hospital position={[11, 0, -7]} seed={13} crossPulse={0.5 + 0.5 * Math.sin(t * 2.4 + 1.4)} label="B" labelTex={labelB} />
			</group>

			{/* corridor seam opening between the buildings */}
			{seam > 0.02 ? (
				<>
					<mesh position={[0, 5.5, -9]}>
						<planeGeometry args={[2.6 * seam, 11 * seam]} />
						<meshBasicMaterial color={TEAL_HI} transparent opacity={0.9} depthWrite={false} />
					</mesh>
					<Glow position={[0, 5.5, -8.4]} scale={16 * seam} color={TEAL} opacity={0.6 * seam + 0.15 * Math.sin(t * 5)} />
					{/* corridor depth hint — receding door frames */}
					{Array.from({length: 6}, (_, i) => {
						const s = 1 - i * 0.14;
						return (
							<mesh key={i} position={[0, 5.5, -10 - i * 2.2]}>
								<planeGeometry args={[2.6 * seam * s, 11 * seam * s]} />
								<meshBasicMaterial color="#0A0F2B" transparent opacity={0.75} depthWrite={false} />
							</mesh>
						);
					})}
				</>
			) : null}

			{/* drifting digits */}
			{digits.map((d, i) => (
				<mesh key={i} position={[d.x + Math.sin(t * d.v + d.ph) * 1.6, d.y + Math.cos(t * d.v * 0.8 + d.ph) * 1.2, d.z]}>
					<planeGeometry args={[1.6, 1.6]} />
					<meshBasicMaterial map={digitTex} transparent opacity={0.5 * (1 - seam * 0.7)} depthWrite={false} />
				</mesh>
			))}

			<DustMotes t={t} count={26} span={[40, 16, 24]} color={TEAL_HI} size={0.14} opacity={0.5} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: hotel_corridor — rapid forward flight into an infinite hotel corridor
// ---------------------------------------------------------------------------

const HotelCorridorScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	// repeating door frames streaming past
	const rings = useMemo(() => Array.from({length: 14}, (_, i) => i), []);
	const doorTex = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 256;
		c.height = 512;
		const g = c.getContext('2d')!;
		g.fillStyle = '#E8ECF8';
		g.fillRect(0, 0, 256, 512);
		g.fillStyle = '#101736';
		g.fillRect(24, 40, 208, 432);
		g.fillStyle = TEAL;
		g.fillRect(48, 72, 160, 368);
		g.fillStyle = '#0A0F2B';
		g.fillRect(48, 72, 160, 368);
		// teal light slit
		g.fillStyle = TEAL_HI;
		g.fillRect(190, 120, 14, 260);
		// room number plate
		g.fillStyle = WHITE;
		g.font = 'bold 54px Arial, sans-serif';
		g.textAlign = 'center';
		g.fillText('13', 128, 300);
		return new THREE.CanvasTexture(c);
	}, []);

	const flight = p; // rapid forward flight driven directly by progress
	const speed = 46; // units per progress unit... map progress → z travel
	const travel = flight * speed;
	const sway = Math.sin(flight * Math.PI * 2) * 0.5;

	return (
		<>
			{/* corridor shell — narrow enough for the portrait FOV */}
			<mesh position={[0, 0, -70]}>
				<planeGeometry args={[40, 30]} />
				<meshBasicMaterial color={DEEP} />
			</mesh>
			<mesh position={[0, -0.02, -40]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[16, 200]} />
				<meshStandardMaterial color="#101636" roughness={0.9} />
			</mesh>
			{/* teal floor runner — pulls the eye to the vanishing point */}
			<mesh position={[0, 0.03, -40]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[1.5, 200]} />
				<meshBasicMaterial color={TEAL} transparent opacity={0.3} depthWrite={false} />
			</mesh>
			<mesh position={[0, 10.4, -40]} rotation={[Math.PI / 2, 0, 0]}>
				<planeGeometry args={[16, 200]} />
				<meshStandardMaterial color="#0C1130" roughness={0.9} />
			</mesh>
			{/* side walls */}
			<mesh position={[-6, 5.5, -40]} rotation={[0, Math.PI / 2, 0]}>
				<planeGeometry args={[200, 11]} />
				<meshStandardMaterial color="#131A42" roughness={0.9} />
			</mesh>
			<mesh position={[6, 5.5, -40]} rotation={[0, -Math.PI / 2, 0]}>
				<planeGeometry args={[200, 11]} />
				<meshStandardMaterial color="#131A42" roughness={0.9} />
			</mesh>

			{/* ceiling light strips streaking past */}
			{rings.map((i) => {
				const z = -((i * 9 + travel * 1.0) % 126) - 4;
				const camZ = 14 - p * 46;
				if (z > camZ + 14 || i % 2 === 1) return null;
				return (
					<mesh key={`L${i}`} position={[0, 10.1, z]}>
						<planeGeometry args={[1.5, 11]} />
						<meshBasicMaterial color="#D8FFF8" transparent opacity={0.34} depthWrite={false} />
					</mesh>
				);
			})}

			{/* doors on both walls, streaming toward camera */}
			{rings.map((i) => {
				const z = -((i * 9 + travel) % 126) - 4;
				const lit = (i + Math.floor(travel / 9)) % 3 === 0;
				return (
					<React.Fragment key={`D${i}`}>
						<mesh position={[-5.85, 4.4, z]} rotation={[0, Math.PI / 2, 0]}>
							<planeGeometry args={[4.2, 8.4]} />
							<meshBasicMaterial map={doorTex} />
						</mesh>
						<mesh position={[5.85, 4.4, z]} rotation={[0, -Math.PI / 2, 0]}>
							<planeGeometry args={[4.2, 8.4]} />
							<meshBasicMaterial map={doorTex} />
						</mesh>
						{lit ? (
							<>
								<Glow position={[-5.1, 4.4, z]} scale={4.6} color={TEAL} opacity={0.55 + 0.3 * Math.sin(t * 6 + i)} />
								<Glow position={[5.1, 4.4, z]} scale={4.6} color={TEAL} opacity={0.55 + 0.3 * Math.sin(t * 6 + i + 2)} />
							</>
						) : null}
					</React.Fragment>
				);
			})}

			{/* vanishing-point glow — the infinity ahead */}
			<Glow position={[sway, 5.4, -126]} scale={46} color={TEAL} opacity={0.8 + 0.2 * Math.sin(t * 4)} />
			<Glow position={[sway, 5.4, -126]} scale={20} color={WHITE} opacity={0.9} />
			<Glow position={[sway, 5.4, -126]} scale={90} color="#0E4A44" opacity={0.35} />

			<GroundGlow position={[0, 0.05, -60]} scale={60} color="#123B5E" opacity={0.4} />
			<DustMotes t={t} count={30} span={[12, 10, 60]} color={TEAL_HI} size={0.12} opacity={0.5} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: SimpsonSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'hospitals_side') {
			// side-by-side push-in (stays wide enough for the portrait frame)
			camera.position.set(0, 10.5 - e * 1.6, 46 - e * 12);
			camera.lookAt(0, 7, -4);
		} else if (mode === 'patient_split') {
			// tracking shot gliding between the two groups
			camera.position.set(-6 + e * 12, 7.6 + Math.sin(p * Math.PI) * 1.2, 25 - e * 3);
			camera.lookAt(-1.6 + e * 3.2, 3.6, -1);
		} else if (mode === 'flow_overhead') {
			// overhead flow diagram — descend + slow yaw, sources stay in frame
			camera.position.set(Math.sin(p * 0.8) * 3, 34 - e * 8, 22 - e * 6);
			camera.lookAt(0, 0, 3);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.05;
		} else if (mode === 'paradox_title') {
			// centered mathematical composition — gentle push with micro-roll
			camera.position.set(0, 12.5, 38 - e * 5);
			camera.lookAt(0, 11.8, -1);
			camera.rotation.z = Math.sin(p * Math.PI) * 0.03;
		} else if (mode === 'lesson_pivot') {
			// pull back, then pan toward the corridor seam
			const pan = smoothstep(0.35, 0.9, p);
			camera.position.set(-2 + pan * 2, 10 + e * 2, 30 + e * 8);
			camera.lookAt(pan * 0, 6.5, -6 - pan * 4);
		} else {
			// hotel_corridor — rapid forward flight with sway
			const sway = Math.sin(p * Math.PI * 2) * 0.5;
			camera.position.set(sway, 5.2 + Math.sin(p * Math.PI * 3) * 0.3, 14 - p * 46);
			camera.lookAt(sway * 0.4, 5.0, -70);
			camera.rotation.z = Math.sin(p * Math.PI * 2) * -0.03;
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const SimpsonScene3D: React.FC<SimpsonScene3DProps> = (props) => {
	const {p: pRaw, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: SimpsonSceneMode = props.sceneMode ?? 'hospitals_side';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	const bg = mode === 'hotel_corridor' ? '#070B22' : NAVY;
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 10, 34], fov: 50, near: 0.1, far: 400}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				<ambientLight intensity={0.75} color="#BFD2FF" />
				<directionalLight position={[14, 24, 18]} intensity={1.15} color="#FFFFFF" />
				<directionalLight position={[-16, 10, -8]} intensity={0.5} color={TEAL} />
				{mode === 'hospitals_side' ? <HospitalsSideScene p={p} t={t} /> : null}
				{mode === 'patient_split' ? <PatientSplitScene p={p} t={t} /> : null}
				{mode === 'flow_overhead' ? <FlowOverheadScene p={p} t={t} /> : null}
				{mode === 'paradox_title' ? <ParadoxTitleScene p={p} t={t} /> : null}
				{mode === 'lesson_pivot' ? <LessonPivotScene p={p} t={t} /> : null}
				{mode === 'hotel_corridor' ? <HotelCorridorScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#2DD4BF" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
