import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {BokehField, DustMotes, SoftSprite, easeInOut, TWO_PI} from './AtmosphereShared';
import {clamp, getGlowSpriteTexture, getRayTexture, mulberry32, smoothstep} from './textures';

export type GameShowSceneMode =
	| 'stage_doors'
	| 'host_reveal'
	| 'spotlight_pair'
	| 'final_reveal'
	| 'crowd_23';

export interface GameShowScene3DProps {
	sceneMode?: GameShowSceneMode;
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

// ---------------------------------------------------------------------------
// Palette + local textures (playful mathematical suspense — red/blue/yellow)
// ---------------------------------------------------------------------------

const RED = '#E23B2E';
const BLUE = '#2E6BE2';
const YELLOW = '#FFD23F';
const CREAM = '#F4EFE2';

const getNumberTexture = (digit: string, bg: string): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 128;
	c.height = 128;
	const g = c.getContext('2d')!;
	g.fillStyle = bg;
	g.fillRect(0, 0, 128, 128);
	g.fillStyle = '#FFFFFF';
	g.font = 'bold 88px Arial, sans-serif';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillText(digit, 64, 70);
	const tex = new THREE.CanvasTexture(c);
	return tex;
};

const getGoatTexture = (): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 256, 256);
	g.fillStyle = '#141018';
	// body
	g.beginPath();
	g.ellipse(128, 158, 74, 44, 0, 0, TWO_PI);
	g.fill();
	// legs
	g.fillRect(74, 186, 14, 52);
	g.fillRect(164, 186, 14, 52);
	// neck + head
	g.beginPath();
	g.moveTo(178, 138);
	g.quadraticCurveTo(206, 116, 214, 86);
	g.quadraticCurveTo(232, 78, 236, 94);
	g.quadraticCurveTo(230, 110, 214, 114);
	g.quadraticCurveTo(206, 132, 186, 152);
	g.closePath();
	g.fill();
	// horns
	g.strokeStyle = '#141018';
	g.lineWidth = 9;
	g.beginPath();
	g.moveTo(208, 84);
	g.quadraticCurveTo(204, 58, 186, 48);
	g.stroke();
	g.beginPath();
	g.moveTo(220, 84);
	g.quadraticCurveTo(222, 60, 206, 46);
	g.stroke();
	// ear
	g.beginPath();
	g.ellipse(202, 96, 14, 7, 0.5, 0, TWO_PI);
	g.fill();
	// tail
	g.beginPath();
	g.ellipse(54, 132, 12, 8, -0.6, 0, TWO_PI);
	g.fill();
	const tex = new THREE.CanvasTexture(c);
	return tex;
};

/** Standing figure silhouette — host (suit) or contestant (casual). */
const getFigureTexture = (kind: 'host' | 'contestant'): THREE.CanvasTexture => {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 384;
	const g = c.getContext('2d')!;
	g.clearRect(0, 0, 256, 384);
	g.fillStyle = '#0E0B14';
	// legs / torso
	g.beginPath();
	g.moveTo(84, 384);
	g.lineTo(94, 250);
	g.quadraticCurveTo(100, 224, 128, 220);
	g.quadraticCurveTo(156, 224, 162, 250);
	g.lineTo(172, 384);
	g.lineTo(146, 384);
	g.lineTo(138, 300);
	g.lineTo(118, 300);
	g.lineTo(110, 384);
	g.closePath();
	g.fill();
	// torso
	g.beginPath();
	g.moveTo(96, 232);
	g.quadraticCurveTo(88, 190, 104, 158);
	g.lineTo(152, 158);
	g.quadraticCurveTo(168, 190, 160, 232);
	g.quadraticCurveTo(128, 244, 96, 232);
	g.closePath();
	g.fill();
	// arms
	g.beginPath();
	g.moveTo(100, 166);
	g.quadraticCurveTo(74, 196, 70, 246);
	g.lineTo(88, 250);
	g.quadraticCurveTo(94, 204, 114, 180);
	g.closePath();
	g.fill();
	if (kind === 'contestant') {
		// pointing arm toward doors
		g.beginPath();
		g.moveTo(154, 166);
		g.quadraticCurveTo(196, 150, 234, 140);
		g.lineTo(236, 156);
		g.quadraticCurveTo(198, 168, 158, 190);
		g.closePath();
		g.fill();
	} else {
		// host: open-palm sweep arm
		g.beginPath();
		g.moveTo(154, 166);
		g.quadraticCurveTo(198, 172, 232, 196);
		g.lineTo(226, 212);
		g.quadraticCurveTo(190, 192, 152, 192);
		g.closePath();
		g.fill();
		// suit lapel notch (cream V)
		g.fillStyle = CREAM;
		g.beginPath();
		g.moveTo(116, 160);
		g.lineTo(128, 196);
		g.lineTo(140, 160);
		g.closePath();
		g.fill();
	}
	// head
	g.fillStyle = '#0E0B14';
	g.beginPath();
	g.ellipse(128, 130, 30, 34, 0, 0, TWO_PI);
	g.fill();
	if (kind === 'host') {
		// slicked hair highlight
		g.fillStyle = CREAM;
		g.beginPath();
		g.ellipse(128, 112, 20, 7, 0, 0, TWO_PI);
		g.fill();
	}
	const tex = new THREE.CanvasTexture(c);
	return tex;
};

const getCarpetTexture = (): THREE.CanvasTexture => {
	const size = 256;
	const c = document.createElement('canvas');
	c.width = size;
	c.height = size;
	const g = c.getContext('2d')!;
	g.fillStyle = '#8E1B18';
	g.fillRect(0, 0, size, size);
	const rand = mulberry32(1975);
	for (let i = 0; i < 2400; i++) {
		g.fillStyle = rand() > 0.5 ? 'rgba(255,120,110,0.08)' : 'rgba(40,4,4,0.14)';
		g.fillRect(rand() * size, rand() * size, 2, 2);
	}
	const tex = new THREE.CanvasTexture(c);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	return tex;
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

/** Game-show door — hinged panel with number plaque; opens toward +x. */
const Door: React.FC<{
	position: [number, number, number];
	color: string;
	digit: string;
	digitBg: string;
	open?: number;
	scale?: number;
	panelOpacity?: number;
}> = ({position, color, digit, digitBg, open = 0, scale = 1, panelOpacity = 1}) => {
	const plaque = useMemo(() => getNumberTexture(digit, digitBg), [digit, digitBg]);
	const panelMat = {transparent: panelOpacity < 0.995, opacity: panelOpacity, depthWrite: panelOpacity > 0.5};
	return (
		<group position={position} scale={scale}>
			{/* frame */}
			<mesh position={[0, 3.6, -0.35]}>
				<boxGeometry args={[4.4, 7.6, 0.7]} />
				<meshStandardMaterial color="#3A3550" roughness={0.85} />
			</mesh>
			<mesh position={[0, 3.6, -0.28]}>
				<boxGeometry args={[3.7, 7.0, 0.5]} />
				<meshStandardMaterial color="#141020" roughness={0.9} />
			</mesh>
			{/* hinged panel */}
			<group rotation={[0, open * -1.35, 0]}>
				<group position={[-1.8, 0, 0]}>
					<mesh position={[1.8, 3.5, 0]}>
						<boxGeometry args={[3.6, 6.9, 0.34]} />
						<meshStandardMaterial color={color} roughness={0.55} metalness={0.05} {...panelMat} />
					</mesh>
					{/* inset panels */}
					<mesh position={[1.8, 5.1, 0.19]}>
						<boxGeometry args={[2.7, 2.2, 0.08]} />
						<meshStandardMaterial color={color} roughness={0.4} {...panelMat} />
					</mesh>
					<mesh position={[1.8, 2.1, 0.19]}>
						<boxGeometry args={[2.7, 2.6, 0.08]} />
						<meshStandardMaterial color={color} roughness={0.4} {...panelMat} />
					</mesh>
					{/* number plaque */}
					<mesh position={[1.8, 5.1, 0.26]}>
						<planeGeometry args={[1.5, 1.5]} />
						<meshBasicMaterial map={plaque} transparent={panelOpacity < 0.995} opacity={panelOpacity} />
					</mesh>
					{/* knob */}
					<mesh position={[3.2, 3.4, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
						<cylinderGeometry args={[0.16, 0.16, 0.3, 10]} />
						<meshStandardMaterial color="#C9A227" roughness={0.35} metalness={0.8} />
					</mesh>
				</group>
			</group>
		</group>
	);
};

/** Low-poly playful car (behind door 2). */
const ShowCar: React.FC<{position: [number, number, number]; scale?: number}> = ({position, scale = 1}) => (
	<group position={position} scale={scale}>
		<mesh position={[0, 0.95, 0]}>
			<boxGeometry args={[4.6, 1.1, 2.1]} />
			<meshStandardMaterial color={RED} roughness={0.35} metalness={0.4} />
		</mesh>
		<mesh position={[-0.3, 1.75, 0]}>
			<boxGeometry args={[2.4, 0.9, 1.85]} />
			<meshStandardMaterial color="#F7D9D6" roughness={0.2} metalness={0.3} />
		</mesh>
		{[
			[1.5, 0.95],
			[1.5, -0.95],
			[-1.5, 0.95],
			[-1.5, -0.95],
		].map(([x, z], i) => (
			<mesh key={i} position={[x, 0.5, z]} rotation={[0, 0, Math.PI / 2]}>
				<cylinderGeometry args={[0.5, 0.5, 0.34, 12]} />
				<meshStandardMaterial color="#17141C" roughness={0.9} />
			</mesh>
		))}
		<Glow position={[0, 1.4, 0]} scale={4} color="#FFD23F" opacity={0.35} />
	</group>
);

/** Spotlight cone from truss to stage floor (additive, feathered). */
const SpotCone: React.FC<{from: [number, number, number]; to: [number, number, number]; color: string; opacity: number; width?: number}> = ({
	from,
	to,
	color,
	opacity,
	width = 3.2,
}) => {
	const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
	const len = dir.length();
	const mid: [number, number, number] = [
		(from[0] + to[0]) / 2,
		(from[1] + to[1]) / 2,
		(from[2] + to[2]) / 2,
	];
	const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
	const euler = new THREE.Euler().setFromQuaternion(quat);
	return (
		<group position={mid} rotation={[euler.x, euler.y, euler.z]}>
			<mesh>
				<coneGeometry args={[width, len, 18, 1, true]} />
				<meshBasicMaterial
					color={color}
					transparent
					opacity={opacity}
					side={THREE.DoubleSide}
					depthWrite={false}
					blending={THREE.AdditiveBlending}
				/>
			</mesh>
		</group>
	);
};

// ---------------------------------------------------------------------------
// Stage core — curtain, platform, doors, figures, audience
// ---------------------------------------------------------------------------

const StageCore: React.FC<{
	p: number;
	t: number;
	doorsOpen: [number, number, number];
	doorGlow: [number, number, number];
	showPreview?: number;
	showGoat3?: number;
	showFigures?: {contestant: number; host: number};
	showCrowd?: number;
	collapse?: number;
	doorsPresence?: number;
}> = ({p, t, doorsOpen, doorGlow, showPreview = 0, showGoat3 = 0, showFigures, showCrowd = 0, collapse = 0, doorsPresence = 1}) => {
	const carpet = useMemo(() => getCarpetTexture(), []);
	const goat = useMemo(() => getGoatTexture(), []);
	const contestant = useMemo(() => getFigureTexture('contestant'), []);
	const host = useMemo(() => getFigureTexture('host'), []);
	const ray = useMemo(() => getRayTexture(), []);
	const crowd = useMemo(() => {
		const rand = mulberry32(23);
		return Array.from({length: 23}, (_, i) => ({
			id: i,
			x: -7.5 + (i % 8) * 2.15 + (rand() - 0.5) * 0.8,
			z: -1 + Math.floor(i / 8) * 3.4 + (rand() - 0.5) * 1.4,
			ph: rand() * TWO_PI,
			delay: rand() * 0.5,
		}));
	}, []);
	const doorX = [-4.6, 0, 4.6];
	const doorColors = [CREAM, CREAM, CREAM];
	const digitBgs = [RED, BLUE, YELLOW];
	// door3 collapse for final_reveal: slides behind door2 and fades
	const door3x = doorX[2] * (1 - collapse);
	const door3op = 1 - smoothstep(0.55, 0.95, collapse);
	return (
		<>
			<ambientLight intensity={0.62} color="#C9C4E8" />
			<directionalLight position={[0, 18, 16]} intensity={1.15} color="#FFF4DC" />
			<pointLight position={[0, 9, 8]} intensity={70} distance={48} decay={2} color="#FFE9B0" />
			<pointLight position={[-8, 5, 6]} intensity={35} distance={30} decay={2} color={RED} />
			<pointLight position={[8, 5, 6]} intensity={35} distance={30} decay={2} color={BLUE} />

			{/* curtain backdrop */}
			<mesh position={[0, 8, -7]}>
				<planeGeometry args={[46, 24]} />
				<meshStandardMaterial color="#1B2E7A" roughness={0.95} />
			</mesh>
			{Array.from({length: 14}, (_, i) => (
				<mesh key={i} position={[-21 + i * 3.2, 8, -6.6]}>
					<boxGeometry args={[1.4, 23, 0.9]} />
					<meshStandardMaterial color={i % 2 ? '#243B96' : '#1B2E7A'} roughness={0.95} />
				</mesh>
			))}
			{/* stage platform */}
			<mesh position={[0, -0.5, 0]}>
				<cylinderGeometry args={[13, 13.6, 1, 40]} />
				<meshStandardMaterial map={carpet} color="#B03A34" roughness={0.95} />
			</mesh>
			<mesh position={[0, -1.4, 0]}>
				<cylinderGeometry args={[13.8, 14.4, 1, 40]} />
				<meshStandardMaterial color="#2A2438" roughness={0.9} />
			</mesh>
			<GroundGlow position={[0, 0.02, 2]} scale={26} color="#FFE9B0" opacity={0.3} />
			{/* truss lights */}
			{[-6, 0, 6].map((x, i) => (
				<group key={i} position={[x, 15.5, 4]}>
					<mesh rotation={[Math.PI / 2, 0, 0]}>
						<cylinderGeometry args={[0.5, 0.7, 1.4, 10]} />
						<meshStandardMaterial color="#2A2438" roughness={0.6} metalness={0.4} />
					</mesh>
					<Glow position={[0, -0.6, 0]} scale={2.4} color={i === 1 ? YELLOW : i === 0 ? RED : BLUE} opacity={0.8} />
					<SpotCone
						from={[x, 15, 4]}
						to={[x * 0.8, 0, 1]}
						color={i === 1 ? YELLOW : i === 0 ? '#FF7A6E' : '#7FA8FF'}
						opacity={0.16}
						width={3.6}
					/>
					{/* rotating beams */}
					<mesh position={[0, -0.8, 0]} rotation={[0.5 + Math.sin(t * 0.7 + i) * 0.3, t * 0.5 + i, 0]}>
						<planeGeometry args={[26, 2.2]} />
						<meshBasicMaterial map={ray} color={i === 1 ? YELLOW : '#FFFFFF'} transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
					</mesh>
				</group>
			))}
			{/* doors (presence = 0 makes them sink away for the crowd match-cut) */}
			<group visible={doorsPresence > 0.02} scale={[1, Math.max(doorsPresence, 0.001), 1]}>
				<Door position={[doorX[0], 0, 0]} color={doorColors[0]} digit="1" digitBg={digitBgs[0]} open={doorsOpen[0]} panelOpacity={1 - showPreview * 0.92} />
				<Door position={[doorX[1], 0, 0]} color={doorColors[1]} digit="2" digitBg={digitBgs[1]} open={doorsOpen[1]} panelOpacity={1 - showPreview * 0.92} />
				{door3op > 0.03 ? (
					<group position={[door3x - doorX[2], 0, 0]} scale={[1, 1, door3op]}>
						<Door position={[doorX[2], 0, 0]} color={doorColors[2]} digit="3" digitBg={digitBgs[2]} open={doorsOpen[2]} panelOpacity={1 - showPreview * 0.92} />
					</group>
				) : null}
			</group>
			{/* goat behind door 3 — backlit by a warm doorway glow */}
			{showGoat3 > 0.02 ? (
				<>
					<mesh position={[doorX[2], 2.8, -0.8]}>
						<planeGeometry args={[4.4, 5.2]} />
						<meshBasicMaterial color="#FFE9B0" transparent opacity={0.92 * showGoat3} depthWrite={false} />
					</mesh>
					<mesh position={[doorX[2], 2.6, -0.55]} scale={showGoat3}>
						<planeGeometry args={[3.6, 3.6]} />
						<meshBasicMaterial map={goat} transparent opacity={showGoat3} depthWrite={false} />
					</mesh>
				</>
			) : null}
			{/* preview flash — car behind door2 + goats behind 1 & 3 (x-ray) */}
			{showPreview > 0.02 ? (
				<>
					{/* warm backlight behind each prize so silhouettes read */}
					{doorX.map((x, i) => (
						<mesh key={`glow${i}`} position={[x, 2.8, -0.85]}>
							<planeGeometry args={[4.2, 5.4]} />
							<meshBasicMaterial color={i === 1 ? '#FFF3D0' : '#FFDFC0'} transparent opacity={0.9 * showPreview} depthWrite={false} />
						</mesh>
					))}
					<mesh position={[doorX[0], 2.6, -0.5]} scale={showPreview}>
						<planeGeometry args={[3.4, 3.4]} />
						<meshBasicMaterial map={goat} transparent opacity={showPreview * 0.9} depthWrite={false} />
					</mesh>
					<group position={[doorX[1], 0.4, -0.6]} scale={showPreview * 0.62}>
						<ShowCar position={[0, 0, 0]} scale={1} />
					</group>
					<mesh position={[doorX[2], 2.6, -0.5]} scale={showPreview}>
						<planeGeometry args={[3.4, 3.4]} />
						<meshBasicMaterial map={goat} transparent opacity={showPreview * 0.9} depthWrite={false} />
					</mesh>
					{/* translucent door veils over the preview */}
					{doorX.map((x, i) => (
						<mesh key={i} position={[x, 3.5, 0.3]}>
							<boxGeometry args={[3.6, 6.9, 0.1]} />
							<meshBasicMaterial color={CREAM} transparent opacity={0.45 * showPreview} depthWrite={false} />
						</mesh>
					))}
				</>
			) : null}
			{/* figures */}
			{showFigures && showFigures.contestant > 0.02 ? (
				<mesh position={[-7.6, 3.1, 4.4]} scale={showFigures.contestant}>
					<planeGeometry args={[5, 7.5]} />
					<meshBasicMaterial map={contestant} transparent depthWrite={false} />
				</mesh>
			) : null}
			{showFigures && showFigures.host > 0.02 ? (
				<mesh position={[7.8, 3.3, 3.6]} scale={showFigures.host}>
					<planeGeometry args={[5, 7.5]} />
					<meshBasicMaterial map={host} transparent depthWrite={false} />
				</mesh>
			) : null}
			{/* crowd of 23 silhouettes */}
			{showCrowd > 0.02
				? crowd.map((c) => {
						const local = clamp((showCrowd - c.delay) / 0.4, 0, 1);
						if (local < 0.03) return null;
						const bob = Math.sin(t * 2.2 + c.ph) * 0.14;
						return (
							<mesh key={c.id} position={[c.x, 3.0 + bob, c.z]} scale={local}>
								<planeGeometry args={[2.6, 5.4]} />
								<meshBasicMaterial
									map={c.id % 3 === 0 ? host : contestant}
									transparent
									opacity={0.94}
									depthWrite={false}
								/>
							</mesh>
						);
				  })
				: null}
			{/* door glow accents (probability states) */}
			{doorGlow.map((g, i) =>
				g > 0.03 ? (
					<Glow
						key={i}
						position={[doorX[i], 4.2, 1.2]}
						scale={7 * g}
						color={i === 0 ? RED : i === 1 ? BLUE : YELLOW}
						opacity={0.55 * g + Math.sin(t * 3 + i) * 0.08}
					/>
				) : null
			)}
			{/* audience silhouette heads + flash twinkles (foreground depth) */}
			{Array.from({length: 9}, (_, i) => (
				<mesh key={i} position={[-9 + i * 2.3, -2.6, 12.5]} rotation={[0, 0, 0]}>
					<sphereGeometry args={[1.15, 12, 10]} />
					<meshBasicMaterial color="#07060C" />
				</mesh>
			))}
			<BokehField t={t} count={16} z={10} spread={[26, 8]} colors={['#FFFFFF', '#FFD23F', '#FF8A80']} sizeRange={[0.2, 0.7]} opacity={0.35} />
			<DustMotes t={t} count={18} span={[26, 12, 14]} centre={[0, 6, 2]} color="#FFF0C8" opacity={0.18} />
		</>
	);
};

// ---------------------------------------------------------------------------
// Mode scenes
// ---------------------------------------------------------------------------

/** `stage_doors` — hook: doors appear under the lights, fast push to the
 *  contestant, then the x-ray preview flashes car + goats. */
const StageDoorsScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const appear = smoothstep(0.04, 0.3, p);
	const preview = smoothstep(0.62, 0.74, p) * (1 - smoothstep(0.9, 1, p));
	const pushGlow = smoothstep(0.3, 0.5, p) * (1 - smoothstep(0.58, 0.7, p));
	return (
		<>
			<StageCore
				p={p}
				t={t}
				doorsOpen={[0, 0, 0]}
				doorGlow={[appear * 0.6, appear * 0.6, appear * 0.6]}
				showPreview={preview}
				showFigures={{contestant: smoothstep(0.28, 0.44, p), host: 0}}
			/>
			{/* entrance sparkle when doors pop in */}
			{appear < 1
				? [0, 1, 2].map((i) => {
						const x = [-4.6, 0, 4.6][i];
						const s = (1 - appear) * 0.9;
						return <SoftSprite key={i} position={[x, 6.5, 1]} scale={2.4 * s} color="#FFD23F" opacity={0.8 * s} />;
				  })
				: null}
			{pushGlow > 0.03 ? <Glow position={[-7.6, 4.5, 6]} scale={9 * pushGlow} color="#FFD23F" opacity={0.5 * pushGlow} /> : null}
		</>
	);
};

/** `host_reveal` — contestant picks door 1, host swings door 3 open on a goat. */
const HostRevealScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const open = smoothstep(0.18, 0.5, p);
	const goatIn = smoothstep(0.42, 0.6, p);
	const gasp = smoothstep(0.5, 0.62, p) * (1 - smoothstep(0.8, 0.95, p));
	return (
		<>
			<StageCore
				p={p}
				t={t}
				doorsOpen={[0, 0, open]}
				doorGlow={[smoothstep(0.02, 0.14, p) * (1 - smoothstep(0.3, 0.45, p)), 0, open * 0.4]}
				showGoat3={goatIn}
				showFigures={{contestant: 1, host: smoothstep(0.05, 0.2, p)}}
			/>
			{/* audience gasp rings + flashbulbs on reveal */}
			{gasp > 0.03
				? Array.from({length: 6}, (_, i) => {
						const a = (i / 6) * TWO_PI + t;
						return (
							<SoftSprite
								key={i}
								position={[4.6 + Math.cos(a) * 4, 4 + Math.sin(a) * 2.4, 2]}
								scale={1.6 * gasp}
								color="#FFFFFF"
								opacity={0.75 * gasp}
							/>
						);
				  })
				: null}
			{open > 0.6 ? <Glow position={[4.6, 3, 0.8]} scale={8} color="#FFD23F" opacity={0.35 + Math.sin(t * 4) * 0.1} /> : null}
		</>
	);
};

/** `spotlight_pair` — symmetric front view; two beams pin doors 1 and 2
 *  (door 3 stands open with the goat in shadow). */
const SpotlightPairScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const beams = smoothstep(0.08, 0.3, p);
	const pulse = 0.75 + Math.sin(t * 2.6) * 0.2;
	return (
		<>
			<StageCore
				p={p}
				t={t}
				doorsOpen={[0, 0, 1]}
				doorGlow={[beams * pulse, beams * pulse, 0.12]}
				showGoat3={0.55}
				showFigures={{contestant: 0.9, host: 0.85}}
			/>
			{/* the two pinning beams */}
			<SpotCone from={[-6, 15.5, 6]} to={[-4.6, 0, 1]} color="#FF9A90" opacity={0.34 * beams} width={3} />
			<SpotCone from={[6, 15.5, 6]} to={[0, 0, 1]} color="#90B4FF" opacity={0.34 * beams} width={3} />
			{/* suspense floor pulse */}
			<GroundGlow position={[-4.6, 0.04, 1.6]} scale={9} color={RED} opacity={0.4 * beams * pulse} />
			<GroundGlow position={[0, 0.04, 1.6]} scale={9} color={BLUE} opacity={0.4 * beams * pulse} />
		</>
	);
};

/** `final_reveal` — the two-door group collapses into the one remaining door;
 *  camera zooms as the 2/3 glow transfers onto it. */
const FinalRevealScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const groupGlow = smoothstep(0.06, 0.28, p) * (1 - smoothstep(0.5, 0.68, p));
	const collapse = smoothstep(0.4, 0.78, p);
	const winner = smoothstep(0.72, 0.92, p);
	return (
		<>
			<StageCore
				p={p}
				t={t}
				doorsOpen={[0, 0, 1]}
				doorGlow={[0, Math.max(groupGlow * 0.8, winner), Math.max(groupGlow, 0.15)]}
				showGoat3={1 - collapse}
				showFigures={{contestant: 0.9, host: 1}}
				collapse={collapse}
			/>
			{/* group bracket glow over doors 2+3, then transfer streak to door2 */}
			{groupGlow > 0.04 ? (
				<Glow position={[2.3, 7.6, 1]} scale={11 * groupGlow} color="#FFD23F" opacity={0.5 * groupGlow} />
			) : null}
			{collapse > 0.05 && winner < 0.9 ? (
				<SoftSprite position={[4.6 * (1 - collapse) + 0.8, 5.2, 2]} scale={2.6} color="#FFD23F" opacity={0.85 * (1 - winner)} />
			) : null}
			{winner > 0.03 ? (
				<>
					<Glow position={[0, 4.6, 1.6]} scale={10 * winner} color="#FFD23F" opacity={0.65 * winner} />
					<GroundGlow position={[0, 0.05, 2]} scale={14} color="#FFD23F" opacity={0.5 * winner} />
				</>
			) : null}
		</>
	);
};

/** `crowd_23` — match cut: the doors dissolve upward into 23 silhouettes. */
const CrowdScene: React.FC<{p: number; t: number}> = ({p, t}) => {
	const doorsOut = 1 - smoothstep(0.0, 0.3, p);
	const crowdIn = smoothstep(0.18, 0.75, p);
	return (
		<>
			<StageCore
				p={p}
				t={t}
				doorsOpen={[0, 0, 1]}
				doorGlow={[doorsOut * 0.5, doorsOut * 0.5, doorsOut * 0.5]}
				showGoat3={doorsOut * 0.6}
				showCrowd={crowdIn}
				showFigures={{contestant: doorsOut, host: doorsOut}}
				doorsPresence={doorsOut}
			/>
			{/* rising dissolve motes where doors were */}
			{doorsOut > 0.05
				? Array.from({length: 12}, (_, i) => {
						const x = [-4.6, 0, 4.6][i % 3];
						const y = 1 + ((t * 2 + i * 0.8) % 7);
						return (
							<SoftSprite
								key={i}
								position={[x + ((i * 13) % 5) - 2, y, 1]}
								scale={0.7 * doorsOut}
								color={i % 2 ? '#FFD23F' : '#90B4FF'}
								opacity={0.7 * doorsOut * (1 - y / 8)}
							/>
						);
				  })
				: null}
			{crowdIn > 0.05 ? <Glow position={[0, 6, -2]} scale={26} color="#FFE9B0" opacity={0.3 * crowdIn} /> : null}
		</>
	);
};

// ---------------------------------------------------------------------------
// Camera rigs — one eased primary move per shot (EP03 motion floor)
// ---------------------------------------------------------------------------

const CameraRig: React.FC<{p: number; mode: GameShowSceneMode}> = ({p, mode}) => {
	useFrame(({camera}) => {
		const e = ease(p);
		if (mode === 'stage_doors') {
			// fast push toward the contestant (0-0.45), then pull back wide so the
			// x-ray preview (0.62-0.9) frames all three doors
			const push = smoothstep(0.0, 0.45, p);
			const wide = smoothstep(0.5, 0.64, p);
			const px = -2.5 - push * 3.4;
			const py = 6.4 - push * 2.2;
			const pz = 24 - push * 9;
			const lx = -3.6 - push * 3.4;
			camera.position.set(px + ( -1.4 - px) * wide, py + (5.9 - py) * wide, pz + (23.5 - pz) * wide);
			camera.lookAt(lx + (0 - lx) * wide, 3.6, 1);
		} else if (mode === 'host_reveal') {
			// close-up on door 3, then swing toward the contestant
			const swing = smoothstep(0.35, 0.9, p);
			camera.position.set(6.4 - swing * 8.4, 4.2 - swing * 0.6, 13.5 + swing * 2);
			camera.lookAt(4.6 - swing * 9.6, 3.4, 0.5);
		} else if (mode === 'spotlight_pair') {
			// symmetrical front view with a slow breath-in
			camera.position.set(Math.sin(p * Math.PI) * 0.4, 5.2, 22.5 - e * 3);
			camera.lookAt(-2.3 + e * 0.4, 3.6, 0);
		} else if (mode === 'final_reveal') {
			// hold wide, then fast zoom to the remaining door
			const zoom = smoothstep(0.55, 1, p);
			camera.position.set(1.4 - e * 1.4, 5.6 - zoom * 1.6, 23 - zoom * 13);
			camera.lookAt(2.3 - zoom * 2.3, 3.6, 0);
		} else {
			// crowd_23 — pull back to fit all 23 people
			camera.position.set(Math.sin(p * 1.2) * 1.2, 5.4 + e * 2.4, 17 + e * 9);
			camera.lookAt(0, 3.4, -1);
		}
	});
	return null;
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const GameShowScene3D: React.FC<GameShowScene3DProps> = (props) => {
	const {p: pRaw, t} = useShotTiming();
	const {width, height, durationInFrames} = useVideoConfig();
	const mode: GameShowSceneMode = props.sceneMode ?? 'stage_doors';
	const phase = props.pathPhase;
	const p = phase === undefined || phase === null ? pRaw : phase + pRaw * 0.5;
	const bg =
		mode === 'crowd_23'
			? '#141230'
			: mode === 'final_reveal'
			? '#171026'
			: '#0E0C1E';
	return (
		<AbsoluteFill style={{backgroundColor: bg, filter: 'contrast(1.05) saturate(1.08)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				camera={{position: [0, 5, 22], fov: 50, near: 0.1, far: 400}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig p={p} mode={mode} />
				{mode === 'stage_doors' ? <StageDoorsScene p={p} t={t} /> : null}
				{mode === 'host_reveal' ? <HostRevealScene p={p} t={t} /> : null}
				{mode === 'spotlight_pair' ? <SpotlightPairScene p={p} t={t} /> : null}
				{mode === 'final_reveal' ? <FinalRevealScene p={p} t={t} /> : null}
				{mode === 'crowd_23' ? <CrowdScene p={p} t={t} /> : null}
			</ThreeCanvas>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.46) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#FFD23F" />
			<GrainOverlay opacity={0.05} />
		</AbsoluteFill>
	);
};
