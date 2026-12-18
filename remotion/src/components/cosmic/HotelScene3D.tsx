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

export type HotelSceneMode =
	| 'full_hotel'
	| 'infinite_fly'
	| 'guest_shift'
	| 'hotel_split'
	| 'ship_match';

export interface HotelScene3DProps {
	sceneMode?: HotelSceneMode;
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
// Palette — surreal mathematical wonder: midnight blue, gold, white
// ---------------------------------------------------------------------------

const MIDNIGHT = '#0A1233';
const DEEP = '#060A1F';
const GOLD = '#F5B942';
const GOLD_HI = '#FFD980';
const WHITE = '#F5F7FF';
const SLATE = '#8A97C4';

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------

/** Corridor door — number plate + occupied lamp. */
const getDoorTexture = (label: string, occupied: boolean): THREE.CanvasTexture => {
	const w = 256;
	const h = 512;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	g.fillStyle = '#E9ECF8';
	g.fillRect(0, 0, w, h);
	g.fillStyle = '#0C1330';
	g.fillRect(18, 30, w - 36, h - 60);
	// inner door panel
	g.fillStyle = '#131B44';
	g.fillRect(36, 120, w - 72, h - 170);
	// number plate
	g.fillStyle = occupied ? GOLD : WHITE;
	g.fillRect(64, 52, 128, 52);
	g.fillStyle = '#0A1233';
	g.font = 'bold 40px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(label, 128, 80);
	// occupied lamp
	g.fillStyle = occupied ? GOLD : '#2A3260';
	g.beginPath();
	g.arc(128, 146, 16, 0, TWO_PI);
	g.fill();
	if (occupied) {
		g.fillStyle = '#0A1233';
		g.font = 'bold 20px Arial, sans-serif';
		g.fillText('●', 128, 147);
	}
	// handle
	g.fillStyle = '#F5B942';
	g.fillRect(176, 300, 22, 12);
	return new THREE.CanvasTexture(c);
};

/** Big gold room number for the endless fly. */
const getNumberTexture = (label: string): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 256, 256);
	g.fillStyle = GOLD_HI;
	g.shadowColor = GOLD;
	g.shadowBlur = 26;
	g.font = 'bold 170px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(label, 128, 138);
	return new THREE.CanvasTexture(c);
};

/** Stylized guest — simple figure with suitcase. */
const getGuestTexture = (variant: number): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 128;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 128, 256);
	const body = variant === 0 ? '#F5F7FF' : variant === 1 ? '#F5B942' : '#C9D2F5';
	g.fillStyle = body;
	// legs
	g.fillRect(46, 170, 14, 82);
	g.fillRect(68, 170, 14, 82);
	// torso
	g.beginPath();
	g.moveTo(38, 100);
	g.quadraticCurveTo(34, 66, 54, 56);
	g.lineTo(74, 56);
	g.quadraticCurveTo(94, 66, 90, 100);
	g.lineTo(64, 112);
	g.closePath();
	g.fill();
	// arm + suitcase
	g.fillRect(28, 100, 12, 56);
	if (variant === 2) {
		g.fillRect(88, 100, 12, 44);
		g.fillStyle = '#F5B942';
		g.fillRect(84, 146, 34, 26);
		g.strokeStyle = '#0A1233';
		g.lineWidth = 4;
		g.strokeRect(84, 146, 34, 26);
	} else {
		g.fillRect(88, 100, 12, 56);
	}
	// head
	g.fillStyle = body;
	g.beginPath();
	g.ellipse(64, 36, 21, 24, 0, 0, TWO_PI);
	g.fill();
	return new THREE.CanvasTexture(c);
};

/** Text plate helper. */
const getTextTexture = (
	label: string,
	opts: {bg?: string; fg?: string; font?: number; w?: number; h?: number} = {}
): THREE.CanvasTexture => {
	const w = opts.w ?? 512;
	const h = opts.h ?? 160;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, w, h);
	if (opts.bg) {
		g.fillStyle = opts.bg;
		g.beginPath();
		const r = 24;
		g.moveTo(r, 0);
		g.arcTo(w, 0, w, h, r);
		g.arcTo(w, h, 0, h, r);
		g.arcTo(0, h, 0, 0, r);
		g.arcTo(0, 0, w, 0, r);
		g.closePath();
		g.fill();
	}
	g.fillStyle = opts.fg ?? WHITE;
	g.font = `bold ${opts.font ?? 84}px Arial, sans-serif`;
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(label, w / 2, h / 2 + 4);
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
}) => <SoftSprite position={position} scale={scale} color={color} opacity={Math.max(0, Math.min(1, opacity))} />;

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

/** Corridor walls / floor / ceiling — shared shell. */
const CorridorShell: React.FC<{runner?: boolean}> = ({runner = true}) => (
	<>
		<mesh position={[0, 0, -70]}>
			<planeGeometry args={[40, 30]} />
			<meshBasicMaterial color={DEEP} />
		</mesh>
		<mesh position={[0, -0.02, -40]} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[16, 220]} />
			<meshStandardMaterial color="#0D1538" roughness={0.9} />
		</mesh>
		{runner ? (
			<mesh position={[0, 0.03, -40]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[1.6, 220]} />
				<meshBasicMaterial color={GOLD} transparent opacity={0.32} depthWrite={false} />
			</mesh>
		) : null}
		<mesh position={[0, 10.4, -40]} rotation={[Math.PI / 2, 0, 0]}>
			<planeGeometry args={[16, 220]} />
			<meshStandardMaterial color="#080D28" roughness={0.9} />
		</mesh>
		<mesh position={[-6, 5.5, -40]} rotation={[0, Math.PI / 2, 0]}>
			<planeGeometry args={[220, 11]} />
			<meshStandardMaterial color="#111A48" roughness={0.9} />
		</mesh>
		<mesh position={[6, 5.5, -40]} rotation={[0, -Math.PI / 2, 0]}>
			<planeGeometry args={[220, 11]} />
			<meshStandardMaterial color="#111A48" roughness={0.9} />
		</mesh>
	</>
);

/** One corridor door with occupied lamp. */
const CorridorDoor: React.FC<{
	side: -1 | 1;
	z: number;
	label: string;
	occupied?: boolean;
	t: number;
	index: number;
}> = ({side, z, label, occupied = true, t, index}) => {
	const tex = useMemo(() => getDoorTexture(label, occupied), [label, occupied]);
	const lit = occupied ? 0.55 + 0.28 * Math.sin(t * 2.4 + index) : 0.12;
	return (
		<>
			<mesh position={[side * 5.85, 4.4, z]} rotation={[0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
				<planeGeometry args={[4.2, 8.4]} />
				<meshBasicMaterial map={tex} />
			</mesh>
			{occupied ? (
				<Glow
					position={[side * 5.1, 6.6, z]}
					scale={4.4}
					color={GOLD}
					opacity={lit}
				/>
			) : (
				<Glow position={[side * 5.1, 4.4, z]} scale={3.6} color={WHITE} opacity={0.4 + 0.2 * Math.sin(t * 3 + index)} />
			)}
			<GroundGlow position={[side * 4.6, 0.05, z]} scale={5} color={GOLD} opacity={occupied ? 0.22 : 0.1} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: full_hotel — occupied corridor + reception (manager & new guest)
// ---------------------------------------------------------------------------

const FullHotelScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const guestTex = useMemo(() => [getGuestTexture(0), getGuestTexture(1), getGuestTexture(2)], []);
	const deskTex = useMemo(() => getTextTexture('RECEPTION', {bg: '#131B44', fg: GOLD_HI, font: 56, w: 512, h: 128}), []);
	const doors = useMemo(
		() => Array.from({length: 12}, (_, i) => ({z: -4 - i * 9, n: i + 1})),
		[]
	);
	// S001 (phase<0.5): wide corridor of occupied rooms; S002: push to reception
	const receptionIn = smoothstep(0.18, 0.4, p);
	const bellPulse = 0.5 + 0.5 * Math.sin(t * 6);
	const managerWave = Math.sin(t * 2.2) * 0.5;

	return (
		<>
			<CorridorShell />
			{doors.map((d, i) => (
				<React.Fragment key={i}>
					<CorridorDoor side={-1} z={d.z} label={String(d.n)} t={t} index={i} />
					<CorridorDoor side={1} z={d.z - 4.5} label={String(d.n + 100)} t={t} index={i + 7} />
				</React.Fragment>
			))}

			{/* vanishing glow */}
			<Glow position={[0, 5.4, -126]} scale={46} color={GOLD} opacity={0.55 + 0.15 * Math.sin(t * 3)} />
			<Glow position={[0, 5.4, -126]} scale={18} color={WHITE} opacity={0.6} />

			{/* reception desk — foreground anchor */}
			<group position={[0, 0, 2.5]} visible={receptionIn > 0.02}>
				<mesh position={[0, 1.4, 0]}>
					<boxGeometry args={[5.6, 2.6, 2.6]} />
					<meshStandardMaterial color="#1A2354" roughness={0.6} metalness={0.15} />
				</mesh>
				<mesh position={[0, 2.9, 0]}>
					<boxGeometry args={[6, 0.35, 3]} />
					<meshStandardMaterial color={GOLD} roughness={0.35} metalness={0.5} emissive="#5A4210" emissiveIntensity={0.6} />
				</mesh>
				<mesh position={[0, 1.9, 1.34]}>
					<planeGeometry args={[3.6, 0.9]} />
					<meshBasicMaterial map={deskTex} transparent depthWrite={false} />
				</mesh>
				{/* service bell */}
				<mesh position={[2, 3.3, 0.4]}>
					<sphereGeometry args={[0.36, 20, 14, 0, TWO_PI, 0, Math.PI / 2]} />
					<meshStandardMaterial color={GOLD_HI} roughness={0.25} metalness={0.7} emissive="#7A5A18" emissiveIntensity={0.8} />
				</mesh>
				<Glow position={[2, 3.45, 0.5]} scale={2.4} color={GOLD} opacity={0.4 + bellPulse * 0.5 * receptionIn} />
				<GroundGlow position={[0, 0.05, 1.8]} scale={9} color={GOLD} opacity={0.3} />
			</group>

			{/* manager behind desk (gold tie = staff) */}
			<group position={[-1.3, 0, 1.2]} scale={receptionIn * 1.15}>
				<mesh position={[0, 2.5, 0]}>
					<planeGeometry args={[2.4, 4.8]} />
					<meshBasicMaterial map={guestTex[1]} transparent depthWrite={false} />
				</mesh>
				{/* waving arm hint via glow */}
				<Glow position={[1.3, 3.4 + managerWave * 0.4, 0.2]} scale={2.2} color={GOLD} opacity={0.35 + 0.2 * Math.sin(t * 4)} />
			</group>

			{/* new guest arriving (white + suitcase) */}
			<group
				position={[2.4 - smoothstep(0.05, 0.75, p) * 0.3, 0, 8 - smoothstep(0.05, 0.75, p) * 6]}
				scale={clamp(smoothstep(0.02, 0.2, p) * 1.1, 0.001, 1)}
			>
				<mesh position={[0, 2.5, 0]}>
					<planeGeometry args={[2.4, 4.8]} />
					<meshBasicMaterial map={guestTex[2]} transparent depthWrite={false} />
				</mesh>
				<Glow position={[0, 5.4, -0.2]} scale={3.4} color={WHITE} opacity={0.4 + 0.15 * Math.sin(t * 3)} />
				<GroundGlow position={[0, 0.05, 0.3]} scale={4} color={WHITE} opacity={0.25} />
			</group>

			<DustMotes t={t} count={26} span={[12, 10, 60]} color={GOLD_HI} size={0.13} opacity={0.5} />
			<BokehField t={t} count={8} z={-40} spread={[14, 12]} colors={[GOLD, WHITE]} sizeRange={[0.3, 0.7]} opacity={0.35} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: infinite_fly — endless corridor, numbers racing past
// ---------------------------------------------------------------------------

const InfiniteFlyScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const travel = p * 210;
	// room numbers that grow without end
	const numbers = useMemo(() => {
		const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '16', '24', '48', '96', '256', '1024'];
		return labels.map((label, i) => ({label, base: i * 11, side: i % 2 === 0 ? -1 : 1}));
	}, []);
	const doors = useMemo(() => Array.from({length: 18}, (_, i) => i), []);

	return (
		<>
			<CorridorShell />
			{doors.map((i) => {
				const z = -((i * 9 + travel) % 162) - 4;
				const camZ = 14 - p * 200;
				if (z > camZ + 14) return null;
				const n = Math.max(1, Math.round((i * 9 + travel) / 9) + 1);
				return (
					<React.Fragment key={i}>
						<CorridorDoor side={-1} z={z} label={String(n)} t={t} index={i} />
						<CorridorDoor side={1} z={z - 4.5} label={String(n + 1)} t={t} index={i + 5} />
					</React.Fragment>
				);
			})}

			{/* big gold numbers racing toward the camera */}
			{numbers.map((num, i) => {
				const z = -((num.base + travel * 1.35) % 198) - 6;
				const camZ = 14 - p * 200;
				if (z > camZ + 10) return null;
				const scale = 3.0;
				return (
					<group key={i} position={[num.side * 3.4, 7.6, z]} rotation={[0, num.side < 0 ? 0.35 : -0.35, 0]}>
						<mesh>
							<planeGeometry args={[scale, scale]} />
							<meshBasicMaterial map={getNumberTexture(num.label)} transparent depthWrite={false} />
						</mesh>
						<Glow position={[0, 0, -0.2]} scale={4.2} color={GOLD} opacity={0.2 + 0.1 * Math.sin(t * 5 + i)} />
					</group>
				);
			})}

			<Glow position={[0, 5.4, -140]} scale={44} color={GOLD} opacity={0.38 + 0.12 * Math.sin(t * 4)} />
			<Glow position={[0, 5.4, -140]} scale={16} color={WHITE} opacity={0.32} />
			<DustMotes t={t} count={26} span={[12, 10, 70]} color={GOLD_HI} size={0.12} opacity={0.4} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: guest_shift — side-scrolling corridor, everyone moves +1 (room 1 frees)
// ---------------------------------------------------------------------------

const GuestShiftScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const guestTex = useMemo(() => [getGuestTexture(0), getGuestTexture(1)], []);
	const shift = smoothstep(0.14, 0.72, p);
	const vacantIn = smoothstep(0.6, 0.78, p);
	const rooms = useMemo(() => Array.from({length: 9}, (_, i) => i + 1), []);

	return (
		<>
			{/* side wall */}
			<mesh position={[0, 5.5, -0.6]}>
				<planeGeometry args={[70, 12]} />
				<meshStandardMaterial color="#111A48" roughness={0.9} />
			</mesh>
			<mesh position={[0, -0.02, 8]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[80, 40]} />
				<meshStandardMaterial color="#0D1538" roughness={0.95} />
			</mesh>
			<mesh position={[0, 11.6, 4]} rotation={[Math.PI / 2, 0, 0]}>
				<planeGeometry args={[80, 30]} />
				<meshStandardMaterial color="#080D28" roughness={0.9} />
			</mesh>

			{rooms.map((n, i) => {
				const x = -20 + i * 5;
				const tex = useMemo(
					() => getDoorTexture(String(n), !(n === 1)),
					[n]
				);
				// guest currently occupying: original occupant of room n moved from n-1
				// visual: each guest slides from door x to door x+5 with stagger
				const stagger = clamp((shift - i * 0.05) / 0.7, 0, 1);
				const guestX = x - 5 + stagger * 5; // came from previous door, arrives at this one
				const hasGuest = i > 0 || shift > 0.9; // room 1 ends empty
				const guestOp = i === 0 ? 1 - vacantIn : 1;
				return (
					<React.Fragment key={n}>
						<mesh position={[x, 4.4, 0]}>
							<planeGeometry args={[4.2, 8.4]} />
							<meshBasicMaterial map={n === 1 && vacantIn > 0.5 ? getDoorTexture('1', false) : tex} />
						</mesh>
						<Glow
							position={[x, 6.7, 0.3]}
							scale={3.6}
							color={n === 1 && vacantIn > 0.5 ? WHITE : GOLD}
							opacity={n === 1 && vacantIn > 0.5 ? 0.65 + 0.25 * Math.sin(t * 5) : 0.5 + 0.2 * Math.sin(t * 2.4 + i)}
						/>
						{hasGuest && guestOp > 0.02 ? (
							<group position={[guestX, 0, 1.6]}>
								<mesh position={[0, 2.4, 0]}>
									<planeGeometry args={[2.3, 4.6]} />
									<meshBasicMaterial map={guestTex[i % 2]} transparent opacity={guestOp} depthWrite={false} />
								</mesh>
								<GroundGlow position={[0, 0.05, 0.4]} scale={3.4} color={GOLD} opacity={0.25 * guestOp} />
							</group>
						) : null}
					</React.Fragment>
				);
			})}

			{/* room-1 VACANT flash */}
			{vacantIn > 0.02 ? (
				<group position={[-20, 4.4, 0.4]} scale={vacantIn}>
					<mesh>
						<planeGeometry args={[5.4, 1.5]} />
						<meshBasicMaterial map={getTextTexture('VACANT', {bg: '#F5F7FF', fg: '#0A1233', font: 82, w: 512})} transparent depthWrite={false} />
					</mesh>
					<Glow position={[0, 0, 0.3]} scale={9} color={WHITE} opacity={0.5 + 0.3 * Math.sin(t * 5)} />
				</group>
			) : null}

			<Glow position={[0, 6, -30]} scale={60} color="#13205A" opacity={0.5} />
			<DustMotes t={t} count={24} span={[60, 10, 16]} color={GOLD_HI} size={0.12} opacity={0.45} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: hotel_split — overhead: guests double into evens, odds free up
// ---------------------------------------------------------------------------

const HotelSplitScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const guestTex = useMemo(() => [getGuestTexture(0), getGuestTexture(1)], []);
	const newTex = useMemo(() => getGuestTexture(0), []);
	const tileLabels = ['1', '2', '3', '4', '5', '6', '7', '8'];
	// phase A: gold guests start at doors 1-4; phase B: move to doors 2,4,6,8 (n -> 2n)
	const move = smoothstep(0.16, 0.55, p);
	const oddsFree = smoothstep(0.5, 0.64, p);
	const newIn = smoothstep(0.62, 0.86, p);

	return (
		<>
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[70, 50]} />
				<meshStandardMaterial color="#0B1236" roughness={0.95} />
			</mesh>
			<GroundGlow position={[0, 0.03, 0]} scale={54} color="#13205A" opacity={0.5} />

			{tileLabels.map((label, i) => {
				const x = -10.5 + i * 3;
				const odd = i % 2 === 0;
				const tex = useMemo(() => getDoorTexture(label, true), [label]);
				const free = odd && oddsFree > 0.5;
				return (
					<React.Fragment key={label}>
						{/* door tile lies flat-ish toward overhead camera */}
						<mesh position={[x, 0.1, 6]} rotation={[-Math.PI / 2.4, 0, 0]}>
							<planeGeometry args={[3.2, 4.6]} />
							<meshBasicMaterial map={free ? getDoorTexture(label, false) : tex} />
						</mesh>
						{/* odd/even colour code rim */}
						<mesh position={[x, 0.08, 6]} rotation={[-Math.PI / 2, 0, 0]}>
							<planeGeometry args={[3.7, 5.1]} />
							<meshBasicMaterial color={odd ? WHITE : GOLD} transparent opacity={0.5} depthWrite={false} />
						</mesh>
						<Glow
							position={[x, 0.6, 6]}
							scale={3.6}
							color={free ? WHITE : GOLD}
							opacity={free ? 0.6 + 0.25 * Math.sin(t * 5 + i) : 0.4 + 0.15 * Math.sin(t * 2 + i)}
						/>
					</React.Fragment>
				);
			})}

			{/* existing gold guests: start above doors 1-4, slide down onto doors 2,4,6,8 */}
			{[0, 1, 2, 3].map((i) => {
				const fromX = -10.5 + i * 3;
				const toX = -10.5 + (2 * (i + 1) - 1) * 3; // room n -> 2n (index of 2n)
				const m = clamp((move - i * 0.06) / 0.75, 0, 1);
				const x = fromX + (toX - fromX) * m;
				const z = -9 + m * 13;
				return (
					<group key={i} position={[x, 1.6 + Math.sin(t * 3 + i) * 0.2, z]} rotation={[0, Math.PI, 0]}>
						<mesh>
							<planeGeometry args={[1.8, 3.6]} />
							<meshBasicMaterial map={guestTex[i % 2]} transparent depthWrite={false} />
						</mesh>
						<Glow position={[0, 2.6, -0.3]} scale={4.4} color={GOLD} opacity={0.5 + 0.2 * Math.sin(t * 4 + i)} />
					</group>
				);
			})}

			{/* new white guests drop into odd doors */}
			{[0, 2, 4, 6].map((i, k) => {
				const x = -10.5 + i * 3;
				const drop = clamp((newIn - k * 0.08) / 0.6, 0, 1);
				if (drop < 0.02) return null;
				return (
					<group key={i} position={[x, 12 - drop * 9.4, 7]} scale={clamp(drop * 1.3, 0.001, 1)}>
						<mesh>
							<planeGeometry args={[1.8, 3.6]} />
							<meshBasicMaterial map={newTex} transparent depthWrite={false} />
						</mesh>
						<Glow position={[0, 2.6, -0.3]} scale={4.4} color={WHITE} opacity={0.55 + 0.2 * Math.sin(t * 5 + k)} />
					</group>
				);
			})}

			{/* n -> 2n hint arrows */}
			{move > 0.04
				? [0, 1, 2, 3].map((i) => {
						const fromX = -10.5 + i * 3;
						const toX = -10.5 + (2 * (i + 1) - 1) * 3;
						return (
							<mesh key={i} position={[(fromX + toX) / 2, 0.14, -1.5]} rotation={[-Math.PI / 2, 0, Math.atan2(toX - fromX, 15)]}>
								<planeGeometry args={[0.32, Math.hypot(toX - fromX, 15)]} />
								<meshBasicMaterial color={GOLD} transparent opacity={0.55 * move} depthWrite={false} />
							</mesh>
						);
				  })
				: null}

			<DustMotes t={t} count={22} span={[50, 14, 34]} color={GOLD_HI} size={0.13} opacity={0.45} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode: ship_match — corridor dissolves into an ancient wooden ship
// ---------------------------------------------------------------------------

const ShipMatchScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const doors = useMemo(() => Array.from({length: 8}, (_, i) => i), []);
	const plankTex = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 512;
		c.height = 256;
		const g = c.getContext('2d')!;
		g.fillStyle = '#4A3018';
		g.fillRect(0, 0, 512, 256);
		for (let y = 0; y < 256; y += 32) {
			g.fillStyle = y % 64 === 0 ? '#5A3A1E' : '#42290F';
			g.fillRect(0, y, 512, 30);
			g.strokeStyle = '#2E1B0A';
			g.lineWidth = 3;
			g.strokeRect(0, y, 512, 30);
		}
		return new THREE.CanvasTexture(c);
	}, []);
	const sailTex = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 256;
		c.height = 256;
		const g = c.getContext('2d')!;
		g.fillStyle = '#EFE7D2';
		g.fillRect(0, 0, 256, 256);
		g.fillStyle = '#D9CDB0';
		for (let y = 0; y < 256; y += 42) g.fillRect(0, y, 256, 6);
		g.fillStyle = '#F5B942';
		g.beginPath();
		g.arc(128, 120, 46, 0, TWO_PI);
		g.fill();
		g.fillStyle = '#4A3018';
		g.font = 'bold 60px Arial, sans-serif';
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.fillText('∞', 128, 124);
		return new THREE.CanvasTexture(c);
	}, []);

	const corridorFade = 1 - smoothstep(0.1, 0.5, p);
	const shipIn = smoothstep(0.16, 0.55, p);
	const sail = Math.sin(t * 1.4) * 0.06;
	const bob = Math.sin(t * 1.1) * 0.35;

	// match cut: door row stays visible while the ship crosses in
	return (
		<>
			{/* dark sea */}
			<mesh position={[0, -0.6, -30]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[160, 160]} />
				<meshStandardMaterial color="#050818" roughness={0.55} metalness={0.35} />
			</mesh>
			{/* graded sky */}
			<mesh position={[0, 22, -80]}>
				<planeGeometry args={[220, 90]} />
				<meshBasicMaterial color={DEEP} />
			</mesh>
			{/* gold horizon glow — motivated warm accent */}
			<Glow position={[6, 8, -74]} scale={64} color={GOLD} opacity={0.5 + 0.12 * Math.sin(t * 1.6)} />
			<Glow position={[6, 8, -74]} scale={26} color={GOLD_HI} opacity={0.55} />

			{/* corridor remnant — fades during the match cut */}
			{corridorFade > 0.02 ? (
				<group position={[0, 0, -6]} scale={1 - (1 - corridorFade) * 0.25}>
					<mesh position={[0, -0.02, 4]} rotation={[-Math.PI / 2, 0, 0]}>
						<planeGeometry args={[16, 60]} />
						<meshStandardMaterial color="#0D1538" roughness={0.9} transparent opacity={corridorFade} />
					</mesh>
					{doors.map((i) => (
						<React.Fragment key={i}>
							<mesh position={[-5.85, 4.4, i * -7]} rotation={[0, Math.PI / 2, 0]}>
								<planeGeometry args={[4.2, 8.4]} />
								<meshBasicMaterial map={getDoorTexture(String(i + 1), true)} transparent opacity={corridorFade} />
							</mesh>
							<mesh position={[5.85, 4.4, i * -7]} rotation={[0, -Math.PI / 2, 0]}>
								<planeGeometry args={[4.2, 8.4]} />
								<meshBasicMaterial map={getDoorTexture(String(i + 101), true)} transparent opacity={corridorFade} />
							</mesh>
						</React.Fragment>
					))}
				</group>
			) : null}

			{/* the ship */}
			<group position={[-1 + shipIn * 3, -0.4 + bob, -22 + shipIn * 6]} scale={0.7 + shipIn * 0.35} rotation={[0, 0.5, bob * 0.05]}>
				{/* hull */}
				<mesh position={[0, 1.6, 0]} rotation={[0, 0, 0]}>
					<boxGeometry args={[16, 3.4, 5]} />
					<meshStandardMaterial map={plankTex} roughness={0.85} />
				</mesh>
				{/* bow taper */}
				<mesh position={[9.6, 1.8, 0]} rotation={[0, 0, -Math.PI / 4]}>
					<boxGeometry args={[4.6, 3, 4.2]} />
					<meshStandardMaterial map={plankTex} roughness={0.85} />
				</mesh>
				{/* stern castle */}
				<mesh position={[-6.4, 4, 0]}>
					<boxGeometry args={[4, 2.6, 4.6]} />
					<meshStandardMaterial map={plankTex} roughness={0.85} />
				</mesh>
				{/* deck rail */}
				<mesh position={[0, 3.6, 0]}>
					<boxGeometry args={[15.4, 0.3, 5.2]} />
					<meshStandardMaterial color="#6B4726" roughness={0.8} />
				</mesh>
				{/* masts */}
				{[-3.2, 2.6].map((mx, i) => (
					<group key={i} position={[mx, 3.6, 0]} rotation={[0, 0, sail * (i ? -1 : 1)]}>
						<mesh position={[0, 4.9, 0]}>
							<cylinderGeometry args={[0.28, 0.36, 9.6, 10]} />
							<meshStandardMaterial color="#3A2410" roughness={0.9} />
						</mesh>
						{/* sails */}
						<mesh position={[0.4, 5.1, 0.1]} rotation={[0, 0.24, 0]}>
							<planeGeometry args={[6, 5]} />
							<meshStandardMaterial map={sailTex} side={THREE.DoubleSide} roughness={0.9} />
						</mesh>
						<mesh position={[-0.3, 8, 0.1]} rotation={[0, -0.2, 0]}>
							<planeGeometry args={[4.4, 3.2]} />
							<meshStandardMaterial map={sailTex} side={THREE.DoubleSide} roughness={0.9} />
						</mesh>
					</group>
				))}
				{/* lantern — motivated warm light */}
				<Glow position={[-6.4, 6, 2]} scale={4} color={GOLD} opacity={0.7 + 0.25 * Math.sin(t * 3.4)} />
				<GroundGlow position={[0, -0.5, 0]} scale={22} color={GOLD} opacity={0.3} />
				{/* wake */}
				<mesh position={[0, -0.45, 4]} rotation={[-Math.PI / 2, 0, 0]}>
					<planeGeometry args={[18, 3]} />
					<meshBasicMaterial color={WHITE} transparent opacity={0.16 + 0.06 * Math.sin(t * 3)} depthWrite={false} />
				</mesh>
			</group>

			{/* wave streaks */}
			{Array.from({length: 7}, (_, i) => (
				<mesh key={i} position={[-14 + i * 5 + Math.sin(t * 0.8 + i) * 2, -0.5, -6 - i * 5]} rotation={[-Math.PI / 2, 0, 0.2]}>
					<planeGeometry args={[7, 0.5]} />
					<meshBasicMaterial color={WHITE} transparent opacity={0.14} depthWrite={false} />
				</mesh>
			))}

			<BokehField t={t} count={14} z={-60} spread={[90, 30]} colors={[GOLD, WHITE]} sizeRange={[0.3, 0.9]} opacity={0.4} />
			<DustMotes t={t} count={26} span={[60, 18, 50]} color={GOLD_HI} size={0.13} opacity={0.5} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: HotelSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'full_hotel') {
			// forward tracking shot onto reception — ends framing desk + manager + guest
			camera.position.set(0.4 + Math.sin(p * Math.PI) * 0.4, 6.2 - e * 0.3, 17 - e * 4);
			camera.lookAt(0, 4 + e * 0.4, 1.5 - e * 1);
		} else if (mode === 'infinite_fly') {
			// continuous forward movement with gentle sway — lookAt must stay RELATIVE
			// (a fixed target flips the camera backwards once passed → black frame)
			const sway = Math.sin(p * Math.PI * 3) * 0.5;
			const camZ = 14 - p * 200;
			camera.position.set(sway, 5.4 + Math.sin(p * Math.PI * 4) * 0.25, camZ);
			camera.lookAt(sway * 0.4, 5.2, camZ - 60);
			camera.rotation.z = Math.sin(p * Math.PI * 2) * -0.025;
		} else if (mode === 'guest_shift') {
			// side-scrolling: start on the wave, end framed on door 1 as it empties
			camera.position.set(6 - e * 17, 6.4, 36 - e * 2);
			camera.lookAt(4 - e * 19, 4.4, 0);
		} else if (mode === 'hotel_split') {
			// overhead mathematical diagram — high descend so all 8 tiles fit portrait FOV
			camera.position.set(Math.sin(p * 0.7) * 2, 44 - e * 5, 16 - e * 3);
			camera.lookAt(0, 0, 3);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.04;
		} else {
			// ship_match — pull back lateral drift, sails + hull both in frame
			const sway = Math.sin(p * Math.PI) * 2;
			camera.position.set(-4 + e * 8 + sway, 7.5 - e * 0.5, 34 - e * 6);
			camera.lookAt(1 + e * 2, 5.6, -16);
			camera.rotation.z = Math.sin(p * Math.PI * 1.5) * -0.03;
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const HotelScene3D: React.FC<HotelScene3DProps> = (props) => {
	const {p: pRaw, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: HotelSceneMode = props.sceneMode ?? 'full_hotel';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	const bg = mode === 'ship_match' ? '#050818' : MIDNIGHT;
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 6, 17], fov: 50, near: 0.1, far: 500}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				<ambientLight intensity={0.7} color="#BFCBF5" />
				<directionalLight position={[12, 22, 16]} intensity={1.05} color="#FFFFFF" />
				<directionalLight position={[-14, 8, -6]} intensity={0.5} color={GOLD} />
				{mode === 'full_hotel' ? <FullHotelScene p={p} t={t} /> : null}
				{mode === 'infinite_fly' ? <InfiniteFlyScene p={p} t={t} /> : null}
				{mode === 'guest_shift' ? <GuestShiftScene p={p} t={t} /> : null}
				{mode === 'hotel_split' ? <HotelSplitScene p={p} t={t} /> : null}
				{mode === 'ship_match' ? <ShipMatchScene p={p} t={t} /> : null}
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
