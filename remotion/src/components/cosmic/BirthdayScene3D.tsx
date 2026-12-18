import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {BokehField, DustMotes, SoftSprite, easeInOut} from './AtmosphereShared';
import {clamp, getGlowSpriteTexture, getRayTexture, mulberry32, smoothstep} from './textures';

export type BirthdaySceneMode =
	| 'room_fill'
	| 'calendar_orbit'
	| 'pair_lines'
	| 'equation_zoom'
	| 'match_closeup'
	| 'charts_reverse';

export interface BirthdayScene3DProps {
	sceneMode?: BirthdaySceneMode;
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
// Palette + textures — colorful mathematical mystery: cyan / purple / yellow
// ---------------------------------------------------------------------------

const CYAN = '#22D3EE';
const PURPLE = '#A855F7';
const YELLOW = '#FACC15';
const INDIGO = '#171033';

const getPersonTexture = (variant: number): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 128;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 128, 256);
	g.fillStyle = '#0C0A1A';
	// legs
	g.fillRect(44, 168, 16, 88);
	g.fillRect(68, 168, 16, 88);
	// torso
	g.beginPath();
	g.moveTo(38, 96);
	g.quadraticCurveTo(34, 64, 52, 54);
	g.lineTo(76, 54);
	g.quadraticCurveTo(94, 64, 90, 96);
	g.quadraticCurveTo(64, 108, 38, 96);
	g.closePath();
	g.fill();
	// arms
	if (variant === 0) {
		g.fillRect(28, 96, 12, 62);
		g.fillRect(88, 96, 12, 62);
	} else if (variant === 1) {
		g.fillRect(28, 96, 12, 62);
		// raised arm
		g.save();
		g.translate(92, 100);
		g.rotate(-0.9);
		g.fillRect(0, 0, 12, 58);
		g.restore();
	} else {
		// arms crossed hint — angled blocks
		g.save();
		g.translate(34, 104);
		g.rotate(0.7);
		g.fillRect(0, 0, 12, 46);
		g.restore();
		g.save();
		g.translate(94, 104);
		g.rotate(-0.7);
		g.fillRect(-12, 0, 12, 46);
		g.restore();
	}
	// head
	g.beginPath();
	g.ellipse(64, 34, 22, 25, 0, 0, TWO_PI);
	g.fill();
	const tex = new THREE.CanvasTexture(c);
	return tex;
};

/** Date badge — e.g. "JUL 12". */
const getDateTexture = (label: string, bg: string): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 128;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 256, 128);
	g.fillStyle = bg;
	const r = 22;
	g.beginPath();
	g.moveTo(r, 0);
	g.arcTo(256, 0, 256, 128, r);
	g.arcTo(256, 128, 0, 128, r);
	g.arcTo(0, 128, 0, 0, r);
	g.arcTo(0, 0, 256, 0, r);
	g.closePath();
	g.fill();
	g.strokeStyle = '#FFFFFF';
	g.lineWidth = 6;
	g.stroke();
	g.fillStyle = '#FFFFFF';
	g.font = 'bold 58px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(label, 128, 68);
	return new THREE.CanvasTexture(c);
};

/** The pairs equation — base without result, and the "= 253" result. */
const getEquationBaseTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 1024;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 1024, 256);
	g.fillStyle = '#F2ECFF';
	g.font = 'bold 150px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText('23 × 22 ÷ 2', 512, 132);
	return new THREE.CanvasTexture(c);
};

const getResultTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 512, 256);
	g.fillStyle = YELLOW;
	g.font = 'bold 190px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText('= 253', 256, 136);
	return new THREE.CanvasTexture(c);
};

/** Giant "253" hero numeral. */
const getBigNumTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 512;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 512, 512);
	g.fillStyle = YELLOW;
	g.font = 'bold 340px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText('253', 256, 276);
	return new THREE.CanvasTexture(c);
};

/** 365 hero numeral. */
const get365Texture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 384;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 512, 384);
	g.fillStyle = CYAN;
	g.font = 'bold 300px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText('365', 256, 200);
	return new THREE.CanvasTexture(c);
};

/** Curved calendar wall texture — 12 months of day grids. */
const getCalendarTexture = (): THREE.CanvasTexture => {
	const w = 2048;
	const h = 512;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d')!;
	g.fillStyle = '#F4EFE2';
	g.fillRect(0, 0, w, h);
	const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
	const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
	const colW = w / 12;
	for (let m = 0; m < 12; m++) {
		const x0 = m * colW;
		// month header
		g.fillStyle = m % 3 === 0 ? CYAN : m % 3 === 1 ? PURPLE : '#F59E0B';
		g.fillRect(x0 + 4, 8, colW - 8, 64);
		g.fillStyle = '#141020';
		g.font = 'bold 40px Arial, sans-serif';
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.fillText(months[m], x0 + colW / 2, 42);
		// day cells (up to 31 → grid 4 cols? use 5 cols × 7 rows-ish)
		const cols = 4;
		const cellW = (colW - 20) / cols;
		const cellH = 34;
		for (let d = 0; d < days[m]; d++) {
			const cx = x0 + 10 + (d % cols) * cellW;
			const cy = 92 + Math.floor(d / cols) * cellH;
			g.fillStyle = (m === 6 && d === 11) || (m === 2 && d === 13) ? YELLOW : '#E4DDF2';
			g.fillRect(cx + 2, cy + 2, cellW - 6, cellH - 6);
			g.strokeStyle = '#B9AEDB';
			g.lineWidth = 1.5;
			g.strokeRect(cx + 2, cy + 2, cellW - 6, cellH - 6);
		}
		// month divider
		g.fillStyle = '#C9BFE4';
		g.fillRect(x0, 0, 3, h);
	}
	const tex = new THREE.CanvasTexture(c);
	// The camera always views the arc from the room side (the cylinder's inner
	// face), which mirrors the map — pre-flip so months read left-to-right.
	tex.wrapS = THREE.RepeatWrapping;
	tex.repeat.x = -1;
	tex.offset.x = 1;
	return tex;
};

/** Two small chart textures for the finale boards. */
const getChartTexture = (rising: boolean): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 384;
	const g = c.getContext('2d')!;
	g.fillStyle = '#141026';
	g.fillRect(0, 0, 512, 384);
	g.strokeStyle = '#4B3F7A';
	g.lineWidth = 4;
	g.strokeRect(28, 28, 456, 328);
	// grid
	g.strokeStyle = '#2E2A50';
	g.lineWidth = 2;
	for (let i = 1; i < 5; i++) {
		g.beginPath();
		g.moveTo(28, 28 + i * 65);
		g.lineTo(484, 28 + i * 65);
		g.stroke();
	}
	g.fillStyle = rising ? CYAN : PURPLE;
	g.font = 'bold 34px Arial, sans-serif';
	g.textAlign = 'left';
	g.fillText(rising ? 'WITH MORE DATA' : 'CONCLUSION', 40, 70);
	return new THREE.CanvasTexture(c);
};

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const Glow: React.FC<{position: [number, number, number]; scale: number; color: string; opacity: number}> = ({
	position,
	scale,
	color,
	opacity,
}) => {
	const tex = useMemo(() => getGlowSpriteTexture(), []);
	return (
		<sprite position={position} scale={[scale, scale, 1]}>
			<spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
		</sprite>
	);
};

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
			<meshBasicMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
		</mesh>
	);
};

/** The 23 people — positions around the room circle, idle sway + entry slide. */
const usePeople = () =>
	useMemo(() => {
		const rand = mulberry32(23);
		return Array.from({length: 23}, (_, i) => {
			const a = (i / 23) * TWO_PI + (rand() - 0.5) * 0.22;
			const r = 6.2 + rand() * 4.6;
			return {
				id: i,
				baseX: Math.cos(a) * r,
				baseZ: Math.sin(a) * r * 0.72,
				variant: i % 3,
				ph: rand() * TWO_PI,
				delay: (i / 23) * 0.55 + rand() * 0.1,
				scale: 0.9 + rand() * 0.35,
			};
		});
	}, []);

const People: React.FC<{
	t: number;
	entry: number;
	sway?: number;
	glowIds?: number[];
	badgeDate?: string;
}> = ({t, entry, sway = 1, glowIds = [], badgeDate}) => {
	const people = usePeople();
	const texes = useMemo(() => [getPersonTexture(0), getPersonTexture(1), getPersonTexture(2)], []);
	const badge = useMemo(() => getDateTexture(badgeDate ?? 'JUL 12', '#F59E0B'), [badgeDate]);
	return (
		<>
			{people.map((pp) => {
				const local = clamp((entry - pp.delay) / 0.3, 0, 1);
				if (local < 0.02) return null;
				// slide in from the room edge toward the spot
				const ang = Math.atan2(pp.baseZ, pp.baseX);
				const slide = (1 - ease(local)) * 7;
				const x = pp.baseX + Math.cos(ang) * slide;
				const z = pp.baseZ + Math.sin(ang) * slide;
				const bob = Math.sin(t * 2.1 + pp.ph) * 0.09 * sway;
				const isGlow = glowIds.includes(pp.id);
				return (
					<group key={pp.id}>
						<mesh position={[x, 2.55 * pp.scale + bob, z]} scale={pp.scale * local}>
							<planeGeometry args={[2.4, 4.9]} />
							<meshBasicMaterial
								map={texes[pp.variant]}
								color={isGlow ? '#FFE9A8' : '#E9E4FF'}
								transparent
								opacity={0.96}
								depthWrite={false}
							/>
						</mesh>
						{isGlow && entry > 0.85 ? (
							<>
								<mesh position={[x, 5.6 * pp.scale + bob, z]} scale={local}>
									<planeGeometry args={[2.8, 1.4]} />
									<meshBasicMaterial map={badge} transparent depthWrite={false} />
								</mesh>
								<Glow position={[x, 5.6 * pp.scale + bob, z + 0.1]} scale={5.5} color={YELLOW} opacity={0.55 + Math.sin(t * 5 + pp.ph) * 0.2} />
							</>
						) : null}
						<GroundGlow position={[x, 0.04, z]} scale={3.4} color={isGlow ? YELLOW : PURPLE} opacity={0.34 * local} />
					</group>
				);
			})}
		</>
	);
};

/** Room shell: floor, walls, ceiling light strips, back grid. */
const RoomShell: React.FC<{t: number}> = ({t}) => {
	const ray = useMemo(() => getRayTexture(), []);
	return (
		<>
			<ambientLight intensity={0.66} color="#CFC8FF" />
			<directionalLight position={[6, 16, 10]} intensity={1.05} color="#FFF6E0" />
			<pointLight position={[0, 9, 0]} intensity={90} distance={44} decay={2} color="#E9E4FF" />
			<pointLight position={[-10, 5, -8]} intensity={45} distance={30} decay={2} color={CYAN} />
			<pointLight position={[10, 5, -8]} intensity={45} distance={30} decay={2} color={PURPLE} />
			{/* floor */}
			<mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<circleGeometry args={[19, 44]} />
				<meshStandardMaterial color="#241A4D" roughness={0.7} metalness={0.15} />
			</mesh>
			<mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<ringGeometry args={[7.6, 8.1, 44]} />
				<meshBasicMaterial color={CYAN} transparent opacity={0.5} />
			</mesh>
			<GroundGlow position={[0, 0.03, 0]} scale={30} color="#5B4BB8" opacity={0.4} />
			{/* walls */}
			<mesh position={[0, 8, -16]}>
				<planeGeometry args={[44, 22]} />
				<meshStandardMaterial color="#1C1440" roughness={0.92} />
			</mesh>
			<mesh position={[-17, 8, 0]} rotation={[0, Math.PI / 2, 0]}>
				<planeGeometry args={[36, 22]} />
				<meshStandardMaterial color="#221852" roughness={0.92} />
			</mesh>
			<mesh position={[17, 8, 0]} rotation={[0, -Math.PI / 2, 0]}>
				<planeGeometry args={[36, 22]} />
				<meshStandardMaterial color="#221852" roughness={0.92} />
			</mesh>
			{/* wall grid glow strips */}
			{[-12, -6, 0, 6, 12].map((x, i) => (
				<mesh key={i} position={[x, 8, -15.8]}>
					<planeGeometry args={[0.24, 20]} />
					<meshBasicMaterial color={i % 2 ? CYAN : PURPLE} transparent opacity={0.55} />
				</mesh>
			))}
			{/* ceiling light bars */}
			{[-6, 0, 6].map((z, i) => (
				<mesh key={i} position={[0, 16.5, z]} rotation={[Math.PI / 2, 0, 0]}>
					<planeGeometry args={[22, 0.9]} />
					<meshBasicMaterial color="#FFF4D6" transparent opacity={0.85} />
				</mesh>
			))}
			{/* slow sweeping beams for secondary life */}
			{[0, 1].map((i) => (
				<mesh key={i} position={[i ? 7 : -7, 15.5, -4]} rotation={[0.7 + Math.sin(t * 0.5 + i * 2) * 0.2, t * 0.35 + i * 2.4, 0]}>
					<planeGeometry args={[24, 2]} />
					<meshBasicMaterial map={ray} color={i ? CYAN : PURPLE} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
				</mesh>
			))}
		</>
	);
};

// ---------------------------------------------------------------------------
// Pair network lines between the 23 people
// ---------------------------------------------------------------------------

const PairNetwork: React.FC<{
	people: {baseX: number; baseZ: number}[];
	build: number;
	t: number;
}> = ({people, build, t}) => {
	const geometry = useMemo(() => {
		const pts: number[] = [];
		for (let i = 0; i < people.length; i++) {
			for (let j = i + 1; j < people.length; j++) {
				pts.push(people[i].baseX, 4.6, people[i].baseZ, people[j].baseX, 4.6, people[j].baseZ);
			}
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		return geo;
	}, [people]);
	const total = geometry.getAttribute('position').count;
	// reveal lines progressively (drawRange over segment pairs)
	const count = Math.max(0, Math.floor(total * clamp(build, 0, 1) / 2) * 2);
	geometry.setDrawRange(0, count);
	return (
		<>
			<lineSegments geometry={geometry}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} />
			</lineSegments>
			{/* endpoint click flashes while the network builds */}
			{build > 0.04 && build < 1
				? people.slice(0, 6).map((pp, i) => (
						<SoftSprite
							key={i}
							position={[pp.baseX, 4.6, pp.baseZ]}
							scale={1.1}
							color={i % 2 ? CYAN : YELLOW}
							opacity={0.5 + 0.5 * Math.sin(t * 6 + i * 1.3)}
						/>
				  ))
				: null}
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode scenes
// ---------------------------------------------------------------------------

/** `room_fill` — 23 people fill the room, two matching dates illuminate.
 *  The matched pair is pinned front-center so both badges stay inside the
 *  narrow portrait FOV; the rest of the crowd fills the circle behind them. */
const RoomFillScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const entry = smoothstep(0.03, 0.55, p);
	const match = smoothstep(0.6, 0.78, p);
	const texes = useMemo(() => [getPersonTexture(0), getPersonTexture(1), getPersonTexture(2)], []);
	const badge = useMemo(() => getDateTexture('JUL 12', '#F59E0B'), []);
	return (
		<>
			<RoomShell t={t} />
			<People t={t} entry={entry} badgeDate="JUL 12" />
			{/* pinned hero pair — the two who share a birthday */}
			{[
				{x: -2.7, v: 1},
				{x: 2.7, v: 0},
			].map((h, i) => {
				const local = clamp((entry - 0.1) / 0.3, 0, 1);
				const bob = Math.sin(t * 2.1 + i * 2.4) * 0.08;
				return (
					<group key={i} scale={Math.max(local, 0.001)}>
						<mesh position={[h.x, 2.6 + bob, 2.6]}>
							<planeGeometry args={[2.6, 5.2]} />
							<meshBasicMaterial map={texes[h.v]} color="#E9E4FF" transparent depthWrite={false} />
						</mesh>
						<GroundGlow position={[h.x, 0.05, 2.8]} scale={3.8} color={match > 0.5 ? YELLOW : PURPLE} opacity={0.45} />
						{match > 0.02 ? (
							<>
								<mesh position={[h.x, 6.3 + bob, 2.6]}>
									<planeGeometry args={[2.8, 1.4]} />
									<meshBasicMaterial map={badge} transparent depthWrite={false} />
								</mesh>
								<Glow position={[h.x, 6.3 + bob, 2.4]} scale={6 * match} color={YELLOW} opacity={0.55 * match + Math.sin(t * 5 + i) * 0.15} />
							</>
						) : null}
					</group>
				);
			})}
			{match > 0.03 ? (
				<SoftSprite
					position={[0, 7.6, 2.4]}
					scale={2.6 * match}
					color="#FFFFFF"
					opacity={0.7 * match * (0.6 + 0.4 * Math.sin(t * 7))}
				/>
			) : null}
			<BokehField t={t} count={14} z={-6} spread={[30, 10]} colors={[CYAN, PURPLE, YELLOW]} sizeRange={[0.25, 0.8]} opacity={0.4} />
			<DustMotes t={t} count={16} span={[30, 12, 16]} centre={[0, 7, -2]} color="#Dcd6ff" opacity={0.16} />
		</>
	);
};

/** `calendar_orbit` — a giant 365-day calendar wall unfolds and the camera circles. */
const CalendarOrbitScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const tex = useMemo(() => getCalendarTexture(), []);
	const n365 = useMemo(() => get365Texture(), []);
	const unfold = smoothstep(0.04, 0.4, p);
	const numIn = smoothstep(0.3, 0.5, p);
	// page flips sweep across the wall
	const flipSweep = (t * 0.55) % 1.4;
	return (
		<>
			<RoomShell t={t} />
			{/* curved calendar wall (cylinder segment) */}
			<group scale={[1, Math.max(unfold, 0.001), 1]}>
				<mesh position={[0, 6.2, -0.5]} rotation={[0, 0, 0]}>
					<cylinderGeometry args={[12.5, 12.5, 11.5, 48, 1, true, Math.PI * 0.78, Math.PI * 0.44]} />
					<meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.85} emissive="#8F86B8" emissiveIntensity={0.18} />
				</mesh>
			</group>
			{/* flipping page panels */}
			{[0, 1, 2].map((i) => {
				const local = clamp((flipSweep - i * 0.35) / 0.3, 0, 1);
				const a = Math.PI * (0.82 + local * 0.36);
				return (
					<mesh key={i} position={[Math.sin(a) * 12.1, 6.4, Math.cos(a) * 12.1]} rotation={[0, -a + Math.PI / 2, local * Math.PI * 0.9]}>
						<planeGeometry args={[3.4, 5.4]} />
						<meshStandardMaterial
							color="#F4EFE2"
							side={THREE.DoubleSide}
							transparent
							opacity={0.9 * (1 - Math.abs(local - 0.5) * 0.7)}
							roughness={0.8}
						/>
					</mesh>
				);
			})}
			{/* 365 hero numeral */}
			{numIn > 0.02 ? (
				<mesh position={[0, 13.4, -4]} scale={numIn}>
					<planeGeometry args={[7.2, 5.4]} />
					<meshBasicMaterial map={n365} transparent depthWrite={false} />
				</mesh>
			) : null}
			{numIn > 0.02 ? <Glow position={[0, 13.4, -4.3]} scale={12} color={CYAN} opacity={0.35 * numIn} /> : null}
			<People t={t} entry={1} />
			<BokehField t={t} count={12} z={-4} spread={[28, 12]} colors={[CYAN, YELLOW]} sizeRange={[0.2, 0.6]} opacity={0.35} />
		</>
	);
};

/** `pair_lines` — every pair gets connected; overhead zoom shows the network grow. */
const PairLinesScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const people = usePeople();
	const build = smoothstep(0.08, 0.85, p);
	return (
		<>
			<RoomShell t={t} />
			<People t={t} entry={1} />
			<PairNetwork people={people} build={build} t={t} />
			{/* endpoint pulses where links land */}
			{people.slice(0, 8).map((pp, i) => (
				<SoftSprite
					key={i}
					position={[pp.baseX, 4.6, pp.baseZ]}
					scale={0.9 + 0.5 * Math.sin(t * 4 + i)}
					color={i % 2 ? CYAN : YELLOW}
					opacity={0.35 + 0.35 * Math.sin(t * 5 + i * 0.9)}
				/>
			))}
			<BokehField t={t} count={10} z={-5} spread={[26, 10]} colors={[PURPLE, CYAN]} sizeRange={[0.2, 0.55]} opacity={0.3} />
		</>
	);
};

/** `equation_zoom` — dynamic mathematical zoom past the floating 253. */
const EquationZoomScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const big = useMemo(() => getBigNumTexture(), []);
	const eq = useMemo(() => getEquationBaseTexture(), []);
	const res = useMemo(() => getResultTexture(), []);
	const inScale = smoothstep(0.05, 0.3, p);
	const resIn = smoothstep(0.15, 0.4, p);
	return (
		<>
			<RoomShell t={t} />
			<People t={t} entry={1} />
			{/* whip lines streaking past */}
			{Array.from({length: 10}, (_, i) => {
				const ph = (t * 0.5 + i * 0.1) % 1;
				const y = 3 + (i % 5) * 2.4;
				return (
					<mesh key={i} position={[-14 + ph * 28, y, -3 + (i % 3) * 3]} rotation={[0, 0, 0.12 - (i % 3) * 0.1]}>
						<planeGeometry args={[7, 0.16]} />
						<meshBasicMaterial
							color={i % 2 ? CYAN : YELLOW}
							transparent
							opacity={0.7 * Math.sin(ph * Math.PI)}
							depthWrite={false}
							blending={THREE.AdditiveBlending}
						/>
					</mesh>
				);
			})}
			{/* hero 253 */}
			<mesh position={[0, 9.5, -2]} scale={inScale}>
				<planeGeometry args={[11, 11]} />
				<meshBasicMaterial map={big} transparent depthWrite={false} />
			</mesh>
			<Glow position={[0, 9.5, -2.4]} scale={20 * inScale} color={YELLOW} opacity={0.4 * inScale + Math.sin(t * 4) * 0.08} />
			{/* equation strip below */}
			<mesh position={[0, 3.6, 1.5]} scale={[resIn, resIn, 1]}>
				<planeGeometry args={[10, 2.5]} />
				<meshBasicMaterial map={eq} transparent depthWrite={false} />
			</mesh>
			{resIn > 0.03 ? (
				<mesh position={[6.6, 3.6, 1.5]} scale={resIn}>
					<planeGeometry args={[5, 2.5]} />
					<meshBasicMaterial map={res} transparent depthWrite={false} />
				</mesh>
			) : null}
			<BokehField t={t} count={12} z={-4} spread={[26, 12]} colors={[YELLOW, CYAN]} sizeRange={[0.2, 0.7]} opacity={0.4} />
		</>
	);
};

/** `match_closeup` — close-up on the two people who share a birthday. */
const MatchCloseupScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const people = usePeople();
	const texes = useMemo(() => [getPersonTexture(0), getPersonTexture(1), getPersonTexture(2)], []);
	const badge = useMemo(() => getDateTexture('JUL 12', '#F59E0B'), []);
	const chime = smoothstep(0.18, 0.4, p);
	// hero pair (ids 4 & 17) placed foreground-center for the close-up
	const pair = [
		{x: -2.3, variant: 1},
		{x: 2.3, variant: 0},
	];
	return (
		<>
			<RoomShell t={t} />
			{/* background crowd, softly out of the way */}
			{people
				.filter((pp) => pp.id !== 4 && pp.id !== 17)
				.slice(0, 12)
				.map((pp) => (
					<mesh key={pp.id} position={[pp.baseX * 1.35, 2.5 * pp.scale, pp.baseZ * 1.35 - 3]} scale={pp.scale * 0.8}>
						<planeGeometry args={[2.2, 4.6]} />
						<meshBasicMaterial map={texes[pp.variant]} color="#7E76B8" transparent opacity={0.55} depthWrite={false} />
					</mesh>
				))}
			{/* hero pair */}
			{pair.map((h, i) => {
				const bob = Math.sin(t * 2 + i * 2) * 0.06;
				return (
					<group key={i}>
						<mesh position={[h.x, 2.7 + bob, 3.2]}>
							<planeGeometry args={[3.4, 6.8]} />
							<meshBasicMaterial map={texes[h.variant]} color="#FFF3D0" transparent depthWrite={false} />
						</mesh>
						<mesh position={[h.x, 7.4 + bob, 3.2]} scale={chime}>
							<planeGeometry args={[4.6, 2.3]} />
							<meshBasicMaterial map={badge} transparent depthWrite={false} />
						</mesh>
						<Glow position={[h.x, 7.4 + bob, 3.0]} scale={9 * chime} color={YELLOW} opacity={0.55 * chime + Math.sin(t * 6 + i) * 0.12} />
						<GroundGlow position={[h.x, 0.05, 3.4]} scale={7} color={YELLOW} opacity={0.4 * chime} />
						{/* chime rings radiating */}
						{chime > 0.04
							? [0, 1].map((k) => {
									const rp = ((t * 0.8 + k * 0.5 + i * 0.25) % 1);
									return (
										<SoftSprite
											key={k}
											position={[h.x, 7.4, 3.1]}
											scale={2 + rp * 8}
											color="#FFF7DA"
											opacity={(1 - rp) * 0.5 * chime}
										/>
									);
							  })
							: null}
					</group>
				);
			})}
			{/* sparkle burst between them */}
			{chime > 0.05
				? Array.from({length: 8}, (_, i) => {
						const a = (i / 8) * TWO_PI + t * 1.4;
						return (
							<SoftSprite
								key={i}
								position={[Math.cos(a) * 3.4, 7.4 + Math.sin(a) * 2.2, 3.4]}
								scale={0.9}
								color={i % 2 ? YELLOW : '#FFFFFF'}
								opacity={0.7 * chime}
							/>
						);
				  })
				: null}
			<BokehField t={t} count={14} z={0} spread={[26, 12]} colors={[YELLOW, CYAN, PURPLE]} sizeRange={[0.25, 0.8]} opacity={0.45} />
		</>
	);
};

/** `charts_reverse` — the calendar becomes two charts whose lines reverse. */
const ChartsReverseScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const tex = useMemo(() => getCalendarTexture(), []);
	const chartA = useMemo(() => getChartTexture(true), []);
	const chartB = useMemo(() => getChartTexture(false), []);
	const calOut = 1 - smoothstep(0.0, 0.3, p);
	const boardsIn = smoothstep(0.18, 0.45, p);
	const reverse = smoothstep(0.45, 0.8, p);
	// dynamic line geometries: y morphs from rising to falling
	const lineA = useMemo(() => {
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3));
		return geo;
	}, []);
	const lineB = useMemo(() => {
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3));
		return geo;
	}, []);
	const updateLine = (geo: THREE.BufferGeometry, up: boolean, rev: number, tt: number) => {
		const arr = geo.getAttribute('position') as THREE.BufferAttribute;
		for (let i = 0; i < 24; i++) {
			const x = -4.4 + (i / 23) * 8.8;
			const trendRising = up ? i / 23 : 1 - i / 23;
			const trendFalling = up ? 1 - i / 23 : i / 23;
			const wobble = Math.sin(i * 1.7 + tt * 3) * 0.14;
			const y = -2.2 + (trendRising + (trendFalling - trendRising) * rev) * 4.4 + wobble;
			arr.setXYZ(i, x, y, 0);
		}
		arr.needsUpdate = true;
	};
	useFrame(() => {
		updateLine(lineA, true, reverse, t);
		updateLine(lineB, false, reverse, t);
	});
	const glitch = smoothstep(0.5, 0.62, p) * (1 - smoothstep(0.78, 0.95, p));
	return (
		<>
			<RoomShell t={t} />
			{/* calendar shrinking away */}
			{calOut > 0.02 ? (
				<mesh position={[0, 6.2 * calOut, -0.5]} scale={[calOut, Math.max(calOut, 0.001), calOut]}>
					<cylinderGeometry args={[12.5, 12.5, 11.5, 40, 1, true, Math.PI * 0.78, Math.PI * 0.44]} />
					<meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.85} transparent opacity={calOut} />
				</mesh>
			) : null}
			{/* two chart boards */}
			{[
				{x: -5.4, tex: chartA, line: lineA, color: CYAN},
				{x: 5.4, tex: chartB, line: lineB, color: PURPLE},
			].map((b, i) => (
				<group key={i} position={[b.x, 7.6, -1]} scale={boardsIn}>
					<mesh>
						<planeGeometry args={[9.4, 7]} />
						<meshStandardMaterial map={b.tex} roughness={0.75} emissive="#3B3468" emissiveIntensity={0.3} />
					</mesh>
					<lineSegments geometry={b.line} position={[0, 0, 0.12]}>
						<lineBasicMaterial color={b.color} transparent opacity={0.95} depthWrite={false} blending={THREE.AdditiveBlending} />
					</lineSegments>
					{/* reversal flash */}
					{glitch > 0.03 ? (
						<>
							<mesh position={[0.18 * Math.sin(t * 40), 0.1 * Math.cos(t * 33), 0.1]}>
								<planeGeometry args={[9.4, 7]} />
								<meshBasicMaterial color={i ? '#FF4D6D' : '#4DF0FF'} transparent opacity={0.22 * glitch} depthWrite={false} blending={THREE.AdditiveBlending} />
							</mesh>
							<Glow position={[0, 0, 0.6]} scale={12} color="#FFFFFF" opacity={0.3 * glitch} />
						</>
					) : null}
				</group>
			))}
			<People t={t} entry={1} sway={0.7} />
			<BokehField t={t} count={12} z={-3} spread={[28, 12]} colors={[CYAN, PURPLE, YELLOW]} sizeRange={[0.2, 0.7]} opacity={0.4} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: BirthdaySceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'room_fill') {
			// wide overhead descending push that stays wide enough to hold both badges
			camera.position.set(Math.sin(p * 0.9) * 3.0, 18.5 - e * 4.5, 16.5 - e * 2.5);
			camera.lookAt(0, 4.4, 0);
		} else if (mode === 'calendar_orbit') {
			// circle the calendar (continuous across phase halves)
			const a = -0.55 + p * 1.7;
			camera.position.set(Math.sin(a) * 17, 7.4 + Math.sin(p * Math.PI) * 2.2, Math.cos(a) * 17 - 2);
			camera.lookAt(0, 6.4, -4);
		} else if (mode === 'pair_lines') {
			// overhead zoom out as the network grows
			camera.position.set(Math.sin(p * 0.7) * 2.5, 24 - e * 7.5, 6.5 - e * 2.5);
			camera.lookAt(0, 2.5, 0);
		} else if (mode === 'equation_zoom') {
			// dynamic mathematical zoom: dive past the hero numeral with a roll
			camera.position.set(-6 + e * 11, 8.6 + Math.sin(p * Math.PI) * 2.4, 16 - e * 12);
			camera.lookAt(0, 8.2 - e * 3.4, -1);
			camera.rotation.z = Math.sin(p * Math.PI) * -0.06;
		} else if (mode === 'match_closeup') {
			// slow push onto the pair with slight lateral drift
			camera.position.set(-1.6 + e * 2.6, 6.4 - e * 0.8, 13.5 - e * 4.4);
			camera.lookAt(0.4, 6.2, 3.2);
		} else {
			// charts_reverse — whip from calendar side onto the boards
			const w = smoothstep(0.1, 0.5, p);
			camera.position.set(-8 + w * 8 + e * 1.5, 8.5, 16 - w * 3.5);
			camera.lookAt(-4 + w * 4, 7.4, -1);
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const BirthdayScene3D: React.FC<BirthdayScene3DProps> = (props) => {
	const {p: pRaw, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: BirthdaySceneMode = props.sceneMode ?? 'room_fill';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	const bg =
		mode === 'charts_reverse'
			? '#120D28'
			: mode === 'equation_zoom'
			? '#150F30'
			: '#171033';
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.1)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 14, 15], fov: 50, near: 0.1, far: 400}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				{mode === 'room_fill' ? <RoomFillScene p={p} t={t} /> : null}
				{mode === 'calendar_orbit' ? <CalendarOrbitScene p={p} t={t} /> : null}
				{mode === 'pair_lines' ? <PairLinesScene p={p} t={t} /> : null}
				{mode === 'equation_zoom' ? <EquationZoomScene p={p} t={t} /> : null}
				{mode === 'match_closeup' ? <MatchCloseupScene p={p} t={t} /> : null}
				{mode === 'charts_reverse' ? <ChartsReverseScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#22D3EE" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
