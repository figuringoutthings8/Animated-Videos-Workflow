import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FONT_FAMILY, FontLoader} from '../Fonts';
import {CameraDriver, DetailedEarth, GlowingSun, IblEnv, SpaceBackdrop} from './CosmicScene3D';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {
	buildStarfieldArrays,
	clamp,
	getGlowSpriteTexture,
	getRayTexture,
	getRockTexture,
	getStarTexture,
	mulberry32,
	smoothstep,
} from './textures';
import {
	BokehField,
	CityRow,
	DustMotes,
	FresnelShell,
	GradientBackdrop,
	PulseRing,
	SkyDome,
	SoftSprite,
	StarPoints,
	StreetLamp,
	WaterSheet,
	buildCity,
	easeInOut,
	lerp,
	TWO_PI,
} from './AtmosphereShared';

export type AtmosphereMode =
	| 'doorway_skyfall'
	| 'doorway_aftermath'
	| 'atmosphere_layers'
	| 'atmosphere_systems'
	| 'vacuum_pressure'
	| 'vacuum_boil_macro'
	| 'ocean_boil_surface'
	| 'ocean_descent'
	| 'silent_city'
	| 'dark_earth_pivot'
	| 'abyss_currents';

export interface AtmosphereScene3DProps {
	sceneMode?: AtmosphereMode;
	progressStart?: number;
	progressTotal?: number;
	accent?: string;
	description?: string;
	narration?: string;
}

const useShotTiming = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const t = frame / Math.max(fps, 1);
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	return {frame, fps, t, p, durationInFrames};
};

// ---------------------------------------------------------------------------
// 1 + 2. The doorway: blue sky -> black space (opening) and the silent aftermath
// ---------------------------------------------------------------------------

const RoomInterior: React.FC<{t: number; dark: number; doorAngle: number}> = ({t, dark, doorAngle}) => {
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const rockTex = useMemo(() => getRockTexture(), []);
	const rimLight = 0.35 + 0.65 * (1 - dark);
	return (
		<group>
			{/* Interior floor, ceiling, side walls */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 3]} receiveShadow>
				<planeGeometry args={[5.2, 6.2]} />
				<meshStandardMaterial map={rockTex} color="#1B1815" roughness={0.66} metalness={0.14} />
			</mesh>
			<mesh position={[0, 3.3, 3]}>
				<boxGeometry args={[5.2, 0.16, 6.2]} />
				<meshStandardMaterial color="#1A1C1F" roughness={0.92} />
			</mesh>
			{[-2.6, 2.6].map((x) => (
				<mesh key={x} position={[x, 1.65, 3]} castShadow>
					<boxGeometry args={[0.18, 3.3, 6.2]} />
					<meshStandardMaterial map={rockTex} color="#232427" roughness={0.9} />
				</mesh>
			))}
			{/* Front wall around a wide terrace opening (x -1.2..1.2, y 0..2.36) */}
			<mesh position={[-1.9, 1.6, 0]} castShadow receiveShadow>
				<boxGeometry args={[1.4, 3.2, 0.24]} />
				<meshStandardMaterial map={rockTex} color="#232528" roughness={0.92} />
			</mesh>
			<mesh position={[1.9, 1.6, 0]} castShadow receiveShadow>
				<boxGeometry args={[1.4, 3.2, 0.24]} />
				<meshStandardMaterial map={rockTex} color="#232528" roughness={0.92} />
			</mesh>
			<mesh position={[0, 2.86, 0]} castShadow>
				<boxGeometry args={[2.4, 0.72, 0.24]} />
				<meshStandardMaterial map={rockTex} color="#232528" roughness={0.92} />
			</mesh>
			{/* Door casing */}
			{[
				{pos: [-1.27, 1.26, 0] as [number, number, number], size: [0.12, 2.54, 0.3] as [number, number, number]},
				{pos: [1.27, 1.26, 0] as [number, number, number], size: [0.12, 2.54, 0.3] as [number, number, number]},
				{pos: [0, 2.58, 0] as [number, number, number], size: [2.66, 0.13, 0.3] as [number, number, number]},
			].map((part, i) => (
				<mesh key={i} position={part.pos}>
					<boxGeometry args={part.size} />
					<meshStandardMaterial color="#3A2A1D" roughness={0.76} metalness={0.08} />
				</mesh>
			))}
			{/* Single glazed door swung wide open into the street (framing accent) */}
			<group position={[1.2, 0, 0]} rotation={[0, doorAngle, 0]}>
				<mesh position={[-0.61, 1.18, 0]} castShadow>
					<boxGeometry args={[1.2, 2.34, 0.055]} />
					<meshStandardMaterial color="#2E241C" roughness={0.84} metalness={0.05} />
				</mesh>
				<mesh position={[-0.61, 1.3, 0.035]}>
					<boxGeometry args={[0.98, 1.66, 0.02]} />
					<meshStandardMaterial color="#0D1B24" roughness={0.14} metalness={0.55} transparent opacity={0.45} />
				</mesh>
				<mesh position={[-1.1, 1.12, -0.05]}>
					<cylinderGeometry args={[0.026, 0.026, 0.26, 10]} />
					<meshStandardMaterial color="#B99655" roughness={0.34} metalness={0.85} />
				</mesh>
			</group>
			{/* Wall sconce just inside the opening (warm interior anchor) */}
			<mesh position={[-2.3, 1.95, 0.55]}>
				<boxGeometry args={[0.16, 0.3, 0.16]} />
				<meshStandardMaterial color="#2A2E34" roughness={0.5} metalness={0.6} />
			</mesh>
			<SoftSprite position={[-2.24, 1.95, 0.62]} scale={1.1} color="#FFC98A" opacity={0.55} />
			{/* Interior props: console table, lamp, rug, framed print */}
			<group position={[-1.9, 0, 1.3]}>
				<mesh position={[0, 0.8, 0]} castShadow>
					<boxGeometry args={[0.95, 0.06, 0.38]} />
					<meshStandardMaterial color="#33241A" roughness={0.48} metalness={0.12} />
				</mesh>
				{[
					[-0.4, 0.39, -0.12],
					[0.4, 0.39, -0.12],
					[-0.4, 0.39, 0.12],
					[0.4, 0.39, 0.12],
				].map(([x, y, z], i) => (
					<mesh key={i} position={[x, y, z]}>
						<cylinderGeometry args={[0.02, 0.02, 0.78, 8]} />
						<meshStandardMaterial color="#221710" roughness={0.62} />
					</mesh>
				))}
				<mesh position={[0.1, 1.02, 0]}>
					<sphereGeometry args={[0.09, 20, 14]} />
					<meshStandardMaterial color="#FFD9A0" emissive="#FFC372" emissiveIntensity={2.0} roughness={0.4} />
				</mesh>
				<SoftSprite position={[0.1, 1.02, 0]} scale={0.8} color="#FFC98A" opacity={0.55} />
			</group>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.008, 1.75]}>
				<planeGeometry args={[1.9, 1.2]} />
				<meshStandardMaterial color="#251B1E" roughness={0.95} />
			</mesh>
			<mesh position={[-2.49, 1.78, 2.2]} rotation={[0, Math.PI / 2, 0]}>
				<planeGeometry args={[0.74, 1.0]} />
				<meshStandardMaterial color="#16212C" roughness={0.7} metalness={0.2} />
			</mesh>
			{/* Pendant lamp with a warm pool of light */}
			<mesh position={[1.5, 3.0, 2.2]}>
				<cylinderGeometry args={[0.008, 0.008, 0.6, 6]} />
				<meshStandardMaterial color="#1A1D22" roughness={0.6} metalness={0.6} />
			</mesh>
			<mesh position={[1.5, 2.62, 2.2]}>
				<coneGeometry args={[0.24, 0.2, 24, 1, true]} />
				<meshStandardMaterial color="#2A2F36" side={THREE.DoubleSide} roughness={0.5} metalness={0.5} />
			</mesh>
			<SoftSprite position={[1.5, 2.52, 2.2]} scale={1.4} color="#FFD7A2" opacity={0.45} />
			{/* Ceiling glow so the interior header is never dead black */}
			<mesh position={[0, 3.24, 2.4]}>
				<planeGeometry args={[2.4, 0.5]} />
				<meshBasicMaterial color="#3A2A1E" transparent opacity={0.5} />
			</mesh>
			<SoftSprite position={[0, 3.18, 2.6]} scale={2.6} color="#FFB877" opacity={0.24} />
			{/* Daylight spill on the threshold */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 1.35]}>
				<planeGeometry args={[3.0, 2.2]} />
				<meshBasicMaterial
					map={glowTex}
					color="#CFE7FF"
					transparent
					opacity={0.26 * (1 - dark)}
					blending={THREE.AdditiveBlending}
					depthWrite={false}
				/>
			</mesh>
			{/* Door jamb rim light from the street */}
			{[
				{pos: [-0.8, 1.12, 0.02] as [number, number, number], scale: [0.5, 2.6, 1] as [number, number, number]},
				{pos: [0.8, 1.12, 0.02] as [number, number, number], scale: [0.5, 2.6, 1] as [number, number, number]},
			].map((l, i) => (
				<SoftSprite key={i} position={l.pos} scale={l.scale} color="#BFE3FF" opacity={0.12 * rimLight} />
			))}
			{/* Airborne dust inside the light path */}
			<DustMotes t={t} count={48} seed={17} span={[3.4, 2.8, 4.2]} centre={[0, 1.5, 1.3]} size={0.026} color="#FFE6BE" opacity={0.5} drift={0.6} />
		</group>
	);
};

const YardExterior: React.FC<{t: number; dark: number; phase: 'reveal' | 'aftermath'}> = ({t, dark}) => {
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const rockTex = useMemo(() => getRockTexture(), []);
	const trees = useMemo(() => {
		const rand = mulberry32(741);
		return Array.from({length: 10}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 44,
			z: -15 - rand() * 28,
			h: 2.6 + rand() * 3.0,
			s: 0.9 + rand() * 0.7,
			color: ['#132018', '#101B16', '#16241C'][Math.floor(rand() * 3)],
		}));
	}, []);
	const hills = useMemo(() => {
		const rand = mulberry32(743);
		return Array.from({length: 6}, (_, i) => ({
			id: i,
			x: -46 + i * 18 + rand() * 8,
			z: -58 - rand() * 24,
			r: 18 + rand() * 16,
			h: 2.2 + rand() * 2.4,
		}));
	}, []);
	const star = 1 - dark;
	return (
		<group>
			{/* Garden ground + path */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, -30]} receiveShadow>
				<planeGeometry args={[90, 90]} />
				<meshStandardMaterial map={rockTex} color="#121A14" roughness={0.9} metalness={0.06} emissive="#0C1A20" emissiveIntensity={0.34} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.015, -6]}>
				<planeGeometry args={[2.6, 14]} />
				<meshStandardMaterial color="#232830" roughness={0.85} metalness={0.1} emissive="#1A2028" emissiveIntensity={0.4} />
			</mesh>
			{/* Low garden wall + hedge silhouettes framing the view */}
			<mesh position={[-5.2, 0.46, -7.6]} castShadow>
				<boxGeometry args={[6.2, 0.92, 0.6]} />
				<meshStandardMaterial color="#16241A" roughness={0.98} flatShading />
			</mesh>
			<mesh position={[5.2, 0.46, -7.6]} castShadow>
				<boxGeometry args={[6.2, 0.92, 0.6]} />
				<meshStandardMaterial color="#16241A" roughness={0.98} flatShading />
			</mesh>
			{trees.map((tree) => {
				const canopy = tree.color;
				return (
					<group key={tree.id} position={[tree.x, 0, tree.z]}>
						<mesh position={[0, tree.h * 0.42, 0]}>
							<cylinderGeometry args={[0.06, 0.11, tree.h * 0.84, 7]} />
							<meshStandardMaterial color="#0C1110" roughness={0.95} />
						</mesh>
						{[
							[0, tree.h * 1.0, 0, tree.s],
							[tree.s * 0.55, tree.h * 0.86, tree.s * 0.2, tree.s * 0.7],
							[-tree.s * 0.5, tree.h * 0.9, -tree.s * 0.25, tree.s * 0.65],
							[tree.s * 0.1, tree.h * 1.16, -tree.s * 0.1, tree.s * 0.6],
						].map(([dx, y, dz, sc], j) => (
							<mesh key={j} position={[dx, y, dz]} scale={[sc, sc * 1.15, sc]}>
								<icosahedronGeometry args={[1, 1]} />
								<meshStandardMaterial color={canopy} roughness={0.98} flatShading emissive="#0B1F2C" emissiveIntensity={0.28 + 0.3 * star} />
							</mesh>
						))}
					</group>
				);
			})}
			{/* Distant hills on the horizon */}
			{hills.map((h) => (
				<mesh key={h.id} position={[h.x, -0.4, h.z]}>
					<coneGeometry args={[h.r, h.h, 5, 1]} />
					<meshStandardMaterial color="#0A1216" roughness={0.98} flatShading emissive="#0A1620" emissiveIntensity={0.38} />
				</mesh>
			))}
			{/* Warm path light spilling from the doorway */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -2.2]}>
				<planeGeometry args={[3.4, 6.5]} />
				<meshBasicMaterial map={glowTex} color="#EBD3A8" transparent opacity={0.34 * (1 - dark)} blending={THREE.AdditiveBlending} depthWrite={false} />
			</mesh>
		</group>
	);
};

const DoorwayScene: React.FC<{t: number; p: number; phase: 'reveal' | 'aftermath'}> = ({t, p, phase}) => {
	const reveal = phase === 'reveal';
	const dark = reveal ? smoothstep(0.3, 0.88, p) : 1;
	const doorAngle = reveal ? lerp(1.24, 1.62, easeInOut(smoothstep(0.02, 0.46, p))) : 1.62;

	const walk = easeInOut(smoothstep(0.03, 0.66, p));
	const flinch = reveal ? Math.max(0, Math.sin((p - 0.3) * 46)) * (smoothstep(0.3, 0.34, p) - smoothstep(0.42, 0.52, p)) : 0;
	const bob = Math.sin(t * 5.0) * 0.011 * walk;

	const pos: [number, number, number] = reveal
		? [lerp(-0.06, 0.04, walk) + flinch * 0.03, 1.6 + bob + flinch * 0.02, lerp(2.75, -1.35, walk)]
		: [0.15, 1.74 + 0.05 * Math.sin(t * 0.7), lerp(-1.5, -2.6, easeInOut(p))];
	const look: [number, number, number] = reveal
		? [lerp(-0.3, -0.1, p), lerp(2.5, 5.2, smoothstep(0.3, 0.95, p)), -16]
		: [0.1, lerp(4.2, 10.5, smoothstep(0.02, 0.96, p)), -18];

	const sunDir: [number, number, number] = [-0.26, 0.24, -0.93];

	return (
		<>
			<CameraDriver pos={pos} look={look} fov={reveal ? 62 : 58} />
			<fogExp2 attach="fog" args={[reveal ? '#0A1420' : '#04070E', reveal ? 0.0065 : 0.005]} />
			<SkyDome
				t={t}
				dark={dark}
				cloud={reveal ? 1 - 0.95 * smoothstep(0.28, 0.72, p) : 0}
				sunDir={sunDir}
				sunIntensity={reveal ? 1 - 0.45 * dark : 1}
				radius={170}
			/>
			<ambientLight intensity={reveal ? lerp(0.42, 0.2, dark) : 0.24} color="#4A6A88" />
			<directionalLight position={[-52, 27, -96]} intensity={reveal ? lerp(1.5, 0.015, dark) : 0.2} color={reveal ? '#FFEBCB' : '#8FB6E0'} />
			{reveal ? <directionalLight position={[6, 10, 24]} intensity={0.22 * (1 - dark) + 0.05} color="#93B4D8" /> : null}
			<directionalLight position={[26, 34, 14]} intensity={0.34 * dark + (reveal ? 0 : 0.34)} color="#7FA8D8" />
			{reveal ? <pointLight position={[0.4, 2.5, 2.2]} intensity={7} distance={9} decay={1.9} color="#FFC98A" /> : null}
			{reveal ? <pointLight position={[0, 1.6, -1.3]} intensity={lerp(9, 0, dark)} distance={10} decay={2} color="#DCEBFF" /> : null}
			{reveal ? <RoomInterior t={t} dark={dark} doorAngle={doorAngle} /> : null}
			<YardExterior t={t} dark={dark} phase={phase} />
			{/* The sun itself: soft golden disc in daylight, stark white point once the air is gone */}
			<SoftSprite
				position={[-34, 30, -120]}
				scale={reveal ? lerp(26, 13, dark) : 13}
				color={reveal ? '#FFF4DA' : '#FFFFFF'}
				opacity={reveal ? lerp(0.85, 1, dark) : 1}
			/>
			<SoftSprite
				position={[-34, 30, -120]}
				scale={reveal ? lerp(74, 30, dark) : 30}
				color={reveal ? '#FFD9A0' : '#CFE6FF'}
				opacity={reveal ? lerp(0.26, 0.12, dark) : 0.12}
			/>
			<DustMotes t={t} count={54} seed={23} span={[11, 7, 12]} centre={[0, 2.4, -5]} size={0.032} color="#DCEBFF" opacity={reveal ? 0.26 + 0.34 * dark : 0.45} drift={reveal ? -0.45 : 0.3} />
			{/* Moment of collapse: a pressure wave leaving the doorway */}
			{reveal ? (
				<PulseRing
					position={[0, 0.07, -1.4]}
					radius={0.6 + smoothstep(0.3, 0.64, p) * 9}
					thickness={0.22}
					color="#CFE9FF"
					opacity={Math.sin(clamp((p - 0.3) / 0.34, 0, 1) * Math.PI) * 0.22}
					rotation={[Math.PI / 2, 0, 0]}
				/>
			) : null}
		</>
	);
};

// ---------------------------------------------------------------------------
// 3. Layered atmosphere around the rotating Earth
// ---------------------------------------------------------------------------

const LayersScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const ang = lerp(-0.26, 0.32, easeInOut(p));
	const dist = lerp(6.7, 7.6, easeInOut(p));
	const wisps = useMemo(() => {
		const rand = mulberry32(303);
		return Array.from({length: 26}, (_, i) => ({
			id: i,
			ang: rand() * TWO_PI,
			lat: (rand() - 0.5) * 1.5,
			r: 2.5 + rand() * 0.75,
			s: 0.35 + rand() * 0.8,
			ph: rand() * TWO_PI,
		}));
	}, []);
	return (
		<>
			<CameraDriver pos={[Math.sin(ang) * dist, 0.5 + 0.3 * p, Math.cos(ang) * dist]} look={[0, 0, 0]} fov={50} />
			<ambientLight intensity={0.16} color="#8FB6E0" />
			<directionalLight position={[-6, 5.5, -4]} intensity={1.15} color="#FFF2DE" />
			<SpaceBackdrop t={t} nebulaOpacity={0.95} />
			<GlowingSun position={[-9.5, 6.2, -9.5]} radius={1.05} t={t} intensity={0.5} />
			<DetailedEarth
				radius={1.55}
				rotY={t * 0.16}
				sunDir={[-0.55, 0.42, 0.5]}
				sunStrength={1.0}
				cityStrength={0.85}
				atmoColor="#6FD0FF"
			/>
			{/* Stacked atmospheric shells, revealed in order with the narration */}
			<FresnelShell radius={1.62} color="#A8ECFF" t={t} power={5.2} opacity={0.55 * smoothstep(0.05, 0.22, p)} bands={13} flow={0.7} />
			<FresnelShell radius={1.76} color="#5AC8FA" t={t} power={3.6} opacity={0.5 * smoothstep(0.2, 0.4, p)} bands={9} flow={0.55} />
			<FresnelShell radius={1.95} color="#3E86DA" t={t} power={2.7} opacity={0.44 * smoothstep(0.36, 0.55, p)} bands={6} flow={0.4} />
			<FresnelShell radius={2.2} color="#7B6BFF" t={t} power={2.1} opacity={0.3 * smoothstep(0.52, 0.72, p)} bands={4} flow={0.3} />
			<FresnelShell radius={2.52} color="#F4B544" t={t} power={1.7} opacity={0.2 * smoothstep(0.68, 0.9, p)} bands={3} flow={0.22} />
			{/* Outer wisps drifting away into space */}
			{wisps.map((w) => {
				const x = Math.cos(w.ang + t * 0.06) * w.r;
				const y = Math.sin(w.lat) * w.r * 0.9;
				const z = Math.sin(w.ang + t * 0.06) * w.r;
				return (
					<SoftSprite
						key={w.id}
						position={[x, y, z]}
						scale={w.s * (0.7 + 0.3 * Math.sin(t * 1.4 + w.ph))}
						color={w.r > 2.9 ? '#F4B544' : '#8FE0FF'}
						opacity={0.16 * smoothstep(0.4, 0.8, p)}
					/>
				);
			})}
			{/* Scientific orbit arcs for motion + scale */}
			{[1.9, 2.3, 2.7].map((r, i) => (
				<mesh key={r} rotation={[Math.PI * (0.36 + i * 0.08), t * 0.12 * (i % 2 === 0 ? 1 : -1), 0.24]}>
					<ringGeometry args={[r, r + 0.008, 96, 1, 0, Math.PI * (1.2 + i * 0.25)]} />
					<meshBasicMaterial color="#F4B544" transparent opacity={0.24 - i * 0.05} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			))}
			<DustMotes t={t} count={40} seed={71} span={[7, 6, 6]} centre={[0, 0, 3.4]} size={0.022} color="#CFE9FF" opacity={0.4} drift={0.4} />
		</>
	);
};

// ---------------------------------------------------------------------------
// 4. The three invisible systems: pressure, heat transport, radiation shield
// ---------------------------------------------------------------------------

const RadialBeam: React.FC<{
	dir: [number, number, number];
	radius: number;
	length: number;
	color: string;
	opacity: number;
	thickness?: number;
	offset?: [number, number, number];
}> = ({dir, radius, length, color, opacity, thickness = 0.008, offset = [0, 0, 0]}) => {
	const {position, quaternion} = useMemo(() => {
		const unit = new THREE.Vector3(...dir).normalize();
		const centre = unit.clone().multiplyScalar(radius).add(new THREE.Vector3(...offset));
		const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
		return {position: centre.toArray() as [number, number, number], quaternion: q};
	}, [dir, radius, offset]);
	return (
		<mesh position={position} quaternion={quaternion}>
			<cylinderGeometry args={[thickness, thickness * 0.35, length, 6]} />
			<meshBasicMaterial color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
		</mesh>
	);
};

const SystemsScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const ang = lerp(0.3, -0.18, easeInOut(p));
	const dist = lerp(6.8, 6.2, p);
	const pressure = smoothstep(0.02, 0.18, p) * (1 - smoothstep(0.46, 0.62, p));
	const heat = smoothstep(0.28, 0.44, p) * (1 - smoothstep(0.7, 0.84, p));
	const radiation = smoothstep(0.58, 0.72, p);

	const sunDirV = useMemo(() => new THREE.Vector3(0.68, 0.56, -0.48).normalize(), []);
	const perp = useMemo(() => new THREE.Vector3().crossVectors(sunDirV, new THREE.Vector3(0, 1, 0)).normalize(), [sunDirV]);
	const perp2 = useMemo(() => new THREE.Vector3().crossVectors(sunDirV, perp).normalize(), [sunDirV, perp]);

	const pressureRays = useMemo(() => {
		const rand = mulberry32(455);
		return Array.from({length: 34}, (_, i) => {
			const u = rand() * 2 - 1;
			const a = rand() * TWO_PI;
			const s = Math.sqrt(Math.max(0, 1 - u * u));
			return {id: i, dir: [Math.cos(a) * s, u, Math.sin(a) * s] as [number, number, number], ph: rand()};
		});
	}, []);

	const heatBands = useMemo(() => [0.62, 0.05, -0.55], []);

	const uvRays = useMemo(() => {
		const rand = mulberry32(909);
		return Array.from({length: 11}, (_, i) => {
			const a = rand() * TWO_PI;
			const r = 0.55 + rand() * 1.15;
			const offset = perp.clone().multiplyScalar(Math.cos(a) * r).add(perp2.clone().multiplyScalar(Math.sin(a) * r));
			return {id: i, offset: offset.toArray() as [number, number, number], ph: rand()};
		});
	}, [perp, perp2]);

	return (
		<>
			<CameraDriver pos={[Math.sin(ang) * dist, 0.42 + 0.24 * p, Math.cos(ang) * dist]} look={[0, 0, 0]} fov={50} />
			<ambientLight intensity={0.15} color="#8FB6E0" />
			<directionalLight position={[-5, 5, -3]} intensity={1.2} color="#FFF2DE" />
			<SpaceBackdrop t={t} nebulaOpacity={0.9} />
			<DetailedEarth
				radius={1.55}
				rotY={t * 0.2}
				sunDir={[-0.5, 0.4, 0.55]}
				sunStrength={1.0}
				cityStrength={0.9 + heat * 0.6}
				atmoColor={radiation > 0.2 ? '#9AC8FF' : '#6FD0FF'}
			/>
			<FresnelShell radius={1.68} color="#8FE4FF" t={t} power={4.2} opacity={0.4 + 0.35 * radiation} bands={10} flow={0.5} />

			{/* Pressure: gas pressing inward */}
			{pressure > 0.01
				? pressureRays.map((ray) => {
						const frac = ((t * 0.5 + ray.ph) % 1 + 1) % 1;
						const radius = lerp(3.05, 1.72, frac);
						const opacity = pressure * Math.sin(frac * Math.PI) * 0.65;
						return (
							<RadialBeam
								key={`pr${ray.id}`}
								dir={ray.dir}
								radius={radius}
								length={0.5}
								color="#9FE8FF"
								opacity={opacity}
								thickness={0.007}
							/>
						);
					})
				: null}
			{pressure > 0.01 ? (
				<FresnelShell radius={1.72} color="#5AC8FA" t={t} power={6.5} opacity={0.5 * pressure} bands={14} flow={0.9} />
			) : null}

			{/* Heat: warm bands redistributing from equator toward the poles */}
			{heat > 0.01
				? heatBands.map((lat, i) => {
						const y = Math.sin(lat) * 1.58;
						const r = Math.cos(lat) * 1.58;
						const a = t * (0.7 + i * 0.12) + i * 2.1;
						return (
							<group key={`hb${i}`}>
								<mesh rotation={[Math.PI / 2 + lat, 0, 0]} position={[0, y, 0]}>
									<torusGeometry args={[r, 0.006, 6, 96]} />
									<meshBasicMaterial color="#FFB55C" transparent opacity={0.42 * heat} blending={THREE.AdditiveBlending} depthWrite={false} />
								</mesh>
								<SoftSprite
									position={[Math.cos(a) * r, y, Math.sin(a) * r]}
									scale={0.24 + 0.06 * Math.sin(t * 3 + i)}
									color={i === 1 ? '#FFD08A' : '#FF8A3C'}
									opacity={0.85 * heat}
								/>
							</group>
						);
					})
				: null}
			{heat > 0.01 ? (
				<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
					<torusGeometry args={[1.6, 0.016, 8, 120]} />
					<meshBasicMaterial color="#FF7A2F" transparent opacity={0.32 * heat} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			) : null}

			{/* Radiation: UV streaks hitting the shield and scattering away */}
			{radiation > 0.01
				? uvRays.map((ray) => {
						const frac = ((t * 0.75 + ray.ph) % 1 + 1) % 1;
						const radius = lerp(4.3, 2.02, frac);
						const hit = frac > 0.86;
						const rayOpacity = radiation * (frac < 0.86 ? 0.75 : 0.0) * (0.45 + 0.55 * Math.sin(frac * Math.PI));
						const flash = hit ? (frac - 0.86) / 0.14 : 0;
						const impact = sunDirV.clone().multiplyScalar(2.02).add(new THREE.Vector3(...ray.offset)).toArray() as [number, number, number];
						return (
							<group key={`uv${ray.id}`}>
								{rayOpacity > 0.01 ? (
									<RadialBeam dir={sunDirV.toArray() as [number, number, number]} radius={radius} length={1.15} color="#C9A8FF" opacity={rayOpacity} thickness={0.006} offset={ray.offset} />
								) : null}
								{hit ? (
									<>
										<SoftSprite position={impact} scale={0.5 + flash * 0.9} color="#EADFFF" opacity={(1 - flash) * 0.9 * radiation} />
										<RadialBeam dir={perp.toArray() as [number, number, number]} radius={2.02 + flash * 0.35} length={0.6} color="#B48CFF" opacity={(1 - flash) * 0.7 * radiation} thickness={0.005} offset={ray.offset} />
										<RadialBeam dir={perp2.toArray() as [number, number, number]} radius={2.02 + flash * 0.3} length={0.55} color="#8FE0FF" opacity={(1 - flash) * 0.6 * radiation} thickness={0.005} offset={ray.offset} />
									</>
								) : null}
							</group>
						);
					})
				: null}
			{radiation > 0.01 ? (
				<FresnelShell radius={2.0} color="#9B7BFF" t={t} power={2.2} opacity={0.45 * radiation} bands={5} flow={0.5} />
			) : null}
			<DustMotes t={t} count={34} seed={31} span={[7, 6, 6]} centre={[0, 0, 3.2]} size={0.02} color="#CFE9FF" opacity={0.35} drift={0.4} />
		</>
	);
};

// ---------------------------------------------------------------------------
// 5. Vacuum chamber: pressure collapses
// ---------------------------------------------------------------------------

const GlassSurface: React.FC<{radius: number; height: number; top?: boolean; opacity?: number}> = ({radius, height, top = false, opacity = 1}) => {
	const uniforms = useMemo(
		() => ({uOpacity: {value: opacity}, uTint: {value: new THREE.Color('#BFE3FF')}}),
		[]
	);
	uniforms.uOpacity.value = opacity;
	const vert = `
		varying vec3 vN; varying vec3 vV;
		void main() {
			vec4 wp = modelMatrix * vec4(position, 1.0);
			vN = normalize(mat3(modelMatrix) * normal);
			vV = normalize(cameraPosition - wp.xyz);
			gl_Position = projectionMatrix * viewMatrix * wp;
		}
	`;
	const frag = `
		uniform float uOpacity; uniform vec3 uTint;
		varying vec3 vN; varying vec3 vV;
		void main() {
			float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
			gl_FragColor = vec4(uTint, (f * 0.42 + 0.035) * uOpacity);
		}
	`;
	return (
		<>
			<mesh>
				<cylinderGeometry args={[radius, radius, height, 64, 1, true]} />
				<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} transparent depthWrite={false} side={THREE.DoubleSide} />
			</mesh>
			{top ? (
				<mesh position={[0, height / 2, 0]}>
					<sphereGeometry args={[radius, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
					<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} transparent depthWrite={false} side={THREE.DoubleSide} />
				</mesh>
			) : null}
		</>
	);
};

const VacuumChamber: React.FC<{t: number; p: number; macro: boolean}> = ({t, p, macro}) => {
	const metal = useMemo(() => ({color: '#7B8794', roughness: 0.28, metalness: 0.92}), []);
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const airParticles = useMemo(() => {
		const rand = mulberry32(611);
		return Array.from({length: 84}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 1.5,
			y: rand() * 1.2,
			z: (rand() - 0.5) * 1.5,
			ph: rand(),
			s: 0.2 + rand() * 0.5,
		}));
	}, []);
	const bubbles = useMemo(() => {
		const rand = mulberry32(727);
		return Array.from({length: 26}, (_, i) => ({
			id: i,
			a: rand() * TWO_PI,
			r: Math.sqrt(rand()) * 0.4,
			ph: rand(),
			sp: 0.7 + rand() * 1.1,
			size: 0.012 + rand() * 0.026,
		}));
	}, []);
	const steam = useMemo(() => {
		const rand = mulberry32(831);
		return Array.from({length: 42}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 0.9,
			z: (rand() - 0.5) * 0.9,
			ph: rand(),
			sp: 0.35 + rand() * 0.5,
			s: 0.1 + rand() * 0.22,
		}));
	}, []);
	const evacuation = smoothstep(0.08, 0.6, p);
	const boiling = smoothstep(macro ? 0.02 : 0.5, macro ? 0.4 : 0.94, p);

	return (
		<group scale={0.74}>
			{/* Worktable */}
			<mesh position={[0, -0.12, 0]} receiveShadow>
				<boxGeometry args={[7, 0.22, 7]} />
				<meshStandardMaterial color="#11161C" roughness={0.42} metalness={0.55} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
				<planeGeometry args={[6.6, 6.6]} />
				<meshStandardMaterial color="#0C1116" roughness={0.22} metalness={0.7} />
			</mesh>
			{/* Chamber base plate + bell */}
			<mesh position={[0, 0.07, 0]} castShadow receiveShadow>
				<cylinderGeometry args={[1.06, 1.12, 0.14, 64]} />
				<meshStandardMaterial color="#6C7885" roughness={0.3} metalness={0.9} />
			</mesh>
			<group position={[0, 0.72, 0]}>
				<GlassSurface radius={0.94} height={1.16} top opacity={1} />
				<mesh position={[0, 0.58, 0]}>
					<torusGeometry args={[0.94, 0.018, 8, 72]} />
					<meshStandardMaterial {...metal} />
				</mesh>
				<mesh position={[0, -0.58, 0]}>
					<torusGeometry args={[0.94, 0.022, 8, 72]} />
					<meshStandardMaterial {...metal} />
				</mesh>
			</group>
			{/* Sampling dish + water */}
			<mesh position={[0, 0.235, 0]}>
				<cylinderGeometry args={[0.5, 0.44, 0.07, 48]} />
				<meshStandardMaterial color="#8FA6B4" roughness={0.24} metalness={0.75} />
			</mesh>
			<mesh position={[0, 0.272, 0]}>
				<cylinderGeometry args={[0.455, 0.455, 0.012, 48]} />
				<meshStandardMaterial color="#2A8AB4" roughness={0.08} metalness={0.2} emissive="#1E6E96" emissiveIntensity={0.5} />
			</mesh>
			{/* Valve + pipe on the right */}
			<group position={[1.02, 0.5, 0]}>
				<boxGeometry args={[0.26, 0.26, 0.26]} />
				<meshStandardMaterial {...metal} />
			</group>
			<mesh position={[1.45, 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
				<cylinderGeometry args={[0.075, 0.075, 0.62, 24]} />
				<meshStandardMaterial {...metal} />
			</mesh>
			<mesh position={[1.78, 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
				<cylinderGeometry args={[0.12, 0.12, 0.1, 24]} />
				<meshStandardMaterial color="#B8C4CF" roughness={0.2} metalness={0.95} />
			</mesh>
			<mesh position={[1.02, 0.68, 0]}>
				<torusGeometry args={[0.14, 0.018, 8, 32]} />
				<meshStandardMaterial color="#D05A3C" roughness={0.4} metalness={0.5} />
			</mesh>
			{/* Air molecules streaming out through the valve as pressure drops */}
			{airParticles.map((a) => {
				const k = ((t * (0.35 + evacuation * 1.4) + a.ph) % 1 + 1) % 1;
				const x = lerp(a.x, 1.9, k * k);
				const y = lerp(0.35 + a.y * 0.9, 0.52, k);
				const z = a.z * (1 - k);
				return (
					<SoftSprite
						key={a.id}
						position={[x, y, z]}
						scale={a.s * 0.07 * (1 - k * 0.6)}
						color="#CFE9FF"
						opacity={(1 - k) * 0.55 * (0.4 + 0.6 * evacuation)}
					/>
				);
			})}
			{/* Bubbles breaking on the water surface */}
			{bubbles.map((b) => {
				const k = ((t * b.sp + b.ph) % 1 + 1) % 1;
				const cx = Math.cos(b.a) * b.r;
				const cz = Math.sin(b.a) * b.r;
				const size = b.size * (0.4 + k * 1.4) * boiling;
				const popped = k > 0.82;
				return (
					<group key={b.id}>
						{!popped ? (
							<mesh position={[cx, 0.278 + k * 0.05, cz]}>
								<sphereGeometry args={[Math.max(size, 0.001), 12, 10]} />
								<meshStandardMaterial color="#D8F2FF" roughness={0.05} metalness={0.1} transparent opacity={0.75} emissive="#8FE0FF" emissiveIntensity={0.6} />
							</mesh>
						) : (
							<PulseRing position={[cx, 0.282, cz]} radius={0.004 + (k - 0.82) * 0.18} thickness={0.003} color="#BFEFFF" opacity={(1 - (k - 0.82) / 0.18) * 0.7 * boiling} />
						)}
					</group>
				);
			})}
		</group>
	);
};

const VacuumScene: React.FC<{t: number; p: number; macro: boolean}> = ({t, p, macro}) => {
	const pos: [number, number, number] = macro
		? [lerp(0.06, -0.02, p), lerp(0.46, 0.4, p), lerp(1.02, 0.82, p)]
		: [lerp(0.78, 0.52, p), lerp(1.96, 1.78, p), lerp(5.7, 5.1, p)];
	const look: [number, number, number] = macro ? [0, 0.3, 0] : [0.03, 0.6, 0];
	return (
		<>
			<CameraDriver pos={pos} look={look} fov={macro ? 38 : 34} />
			<fogExp2 attach="fog" args={['#04080E', macro ? 0.16 : 0.1]} />
			<IblEnv intensity={0.7} />
			<GradientBackdrop z={-14} top="#0B1622" bottom="#010306" glow="#1E5C86" glowY={0.55} glowOpacity={0.55} size={[70, 70]} />
			<BokehField t={t} count={22} seed={macro ? 41 : 19} z={-6} spread={[9, 8]} colors={['#3E8ED0', '#8ED8FF', '#F4B544']} sizeRange={[0.25, 0.85]} opacity={0.16} />
			<ambientLight intensity={0.13} color="#B9D6F0" />
			<spotLight position={[0.5, 3.4, 1.5]} angle={0.62} penumbra={0.65} intensity={26} color="#E6F2FF" castShadow />
			<pointLight position={[-1.5, 1.5, -1.5]} intensity={11} color="#4EC0FF" distance={9} decay={1.8} />
			<pointLight position={[1.7, 1.7, -1.9]} intensity={6} color="#FFB066" distance={8} decay={1.9} />
			<VacuumChamber t={t} p={p} macro={macro} />
			{macro ? (
				<>
					{/* Macro steam rising off the boiling water */}
					<BoilSteam t={t} p={p} />
				</>
			) : null}
			<DustMotes t={t} count={34} seed={97} span={[4, 3, 3]} centre={[0, 1.2, 1.2]} size={0.016} color="#DCEBFF" opacity={0.32} drift={0.5} />
			<SoftSprite position={[0, 1.6, -2.4]} scale={[9, 5, 1]} color="#1E5C86" opacity={0.16} />
		</>
	);
};

const BoilSteam: React.FC<{t: number; p: number}> = ({t, p}) => {
	const steam = useMemo(() => {
		const rand = mulberry32(1307);
		return Array.from({length: 46}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 0.86,
			z: (rand() - 0.5) * 0.86,
			ph: rand(),
			sp: 0.22 + rand() * 0.34,
			s: 0.08 + rand() * 0.2,
		}));
	}, []);
	const boiling = smoothstep(0.05, 0.5, p);
	return (
		<>
			{steam.map((s) => {
				const k = ((t * s.sp + s.ph) % 1 + 1) % 1;
				const y = 0.3 + k * 0.62;
				const x = s.x + Math.sin(k * 6 + s.ph * 6) * 0.05 * k;
				const op = Math.sin(k * Math.PI) * 0.5 * boiling;
				return <SoftSprite key={s.id} position={[x, y, s.z + Math.cos(k * 4) * 0.03]} scale={s.s * (0.6 + k * 1.9)} color="#DCF3FF" opacity={op} />;
			})}
		</>
	);
};

// ---------------------------------------------------------------------------
// 6. Boiling ocean surface
// ---------------------------------------------------------------------------

const OceanSurfaceScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const vapor = useMemo(() => {
		const rand = mulberry32(2027);
		return Array.from({length: 8}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 46,
			z: -6 - rand() * 40,
			ph: rand(),
			s: 1.4 + rand() * 2.6,
			rate: 0.09 + rand() * 0.06,
		}));
	}, []);
	const spray = useMemo(() => {
		const rand = mulberry32(2029);
		return Array.from({length: 60}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 16,
			y: 0.1 + rand() * 2.2,
			z: 4 + rand() * 12,
			ph: rand(),
			s: 0.03 + rand() * 0.07,
		}));
	}, []);
	const boil = smoothstep(0.05, 0.6, p);
	return (
		<>
			<CameraDriver
				pos={[lerp(-0.7, 0.85, p), lerp(2.5, 3.0, p), lerp(14.5, 12.2, p)]}
				look={[0, lerp(2.1, 2.5, p), -40]}
				fov={48}
			/>
			<fogExp2 attach="fog" args={['#041019', 0.0085]} />
			<SkyDome t={t} dark={1} cloud={0} sunDir={[-0.28, 0.62, -0.73]} sunIntensity={1} radius={220} />
			<GlowingSun position={[-26, 52, -70]} radius={2.2} t={t} intensity={0.35} />
			<ambientLight intensity={0.24} color="#4C7AA8" />
			<directionalLight position={[-20, 30, -40]} intensity={1.5} color="#FFF0D6" />
			<WaterSheet t={t} size={420} segments={150} amplitude={0.62} frequency={0.42} deep="#03101B" shallow="#17607F" boil={1} sunDir={[-0.25, 0.7, -0.66]} />
			{/* Rising vapor columns */}
			{vapor.map((v) => (
				<group key={v.id}>
					{Array.from({length: 16}, (_, j) => {
						const ph = (v.ph + j / 16) % 1;
						const k = ((t * v.rate + ph) % 1 + 1) % 1;
						const y = 0.3 + k * 16;
						const sway = Math.sin(k * 5 + v.ph * 8) * (1.2 + k * 3.4);
						const s = v.s * (0.5 + k * 2.4);
						const op = Math.sin(k * Math.PI) * 0.2 * boil;
						return (
							<SoftSprite
								key={j}
								position={[v.x + sway, y, v.z + Math.cos(k * 4 + v.ph * 5) * 1.6]}
								scale={[s * 1.5, s * 1.9, 1]}
								color="#D7EEFF"
								opacity={op}
							/>
						);
					})}
				</group>
			))}
			{/* Distant steam banks */}
			<BokehField t={t} count={14} seed={51} z={-46} spread={[70, 14]} colors={['#BFE0F5', '#7FB8D8']} sizeRange={[4, 10]} opacity={0.16} />
			{/* Surface spray + popping bubbles */}
			{spray.map((s) => {
				const y = ((s.y + t * 0.2) % 2.6) - 0.1;
				return (
					<SoftSprite
						key={s.id}
						position={[s.x + Math.sin(t * 0.8 + s.ph) * 0.4, y, s.z]}
						scale={s.s * (0.8 + 0.4 * Math.sin(t * 3 + s.ph))}
						color="#CDEFFF"
						opacity={0.45 * (1 - y / 2.6) * boil}
					/>
				);
			})}
			<SoftSprite position={[0, 1.4, -55]} scale={[60, 9, 1]} color="#2E7EA8" opacity={0.3} />
			<DustMotes t={t} count={40} seed={83} span={[16, 5, 14]} centre={[0, 2.4, 4]} size={0.03} color="#DCF1FF" opacity={0.4} drift={0.5} />
		</>
	);
};

// ---------------------------------------------------------------------------
// 7. Underwater descent: heat escapes, the sea turns hostile
// ---------------------------------------------------------------------------

const SurfaceCeiling: React.FC<{t: number; opacity: number}> = ({t, opacity}) => {
	const uniforms = useMemo(() => ({uTime: {value: 0}, uOpacity: {value: 1}}), []);
	uniforms.uTime.value = t;
	uniforms.uOpacity.value = opacity;
	const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
	const frag = `
		uniform float uTime; uniform float uOpacity; varying vec2 vUv;
		float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
		float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
			return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
		void main(){
			vec2 p = vUv * 9.0;
			float n = noise(p + vec2(uTime*0.25, uTime*0.18)) * 0.6 + noise(p*2.3 - vec2(uTime*0.4, 0.0)) * 0.4;
			float caustic = pow(abs(sin(n * 9.0 + uTime * 1.6)), 3.0);
			vec3 col = mix(vec3(0.02,0.12,0.19), vec3(0.45,0.85,1.0), caustic);
			gl_FragColor = vec4(col, uOpacity * (0.45 + 0.55 * caustic));
		}
	`;
	return (
		<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.02, -6]} renderOrder={3}>
			<planeGeometry args={[120, 120]} />
			<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
		</mesh>
	);
};

const OceanDescentScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const dive = easeInOut(smoothstep(0.02, 0.97, p));
	const camY = lerp(3.4, -10.5, dive);
	const fogDensity = lerp(0.012, 0.052, dive);
	const rayTex = useMemo(() => getRayTexture(), []);
	const rockTex = useMemo(() => getRockTexture(), []);
	const snow = useMemo(() => {
		const rand = mulberry32(3211);
		return Array.from({length: 150}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 26,
			y: (rand() - 0.5) * 30,
			z: (rand() - 0.5) * 26 - 4,
			s: 0.012 + rand() * 0.022,
			ph: rand(),
		}));
	}, []);
	const bubbles = useMemo(() => {
		const rand = mulberry32(3217);
		return Array.from({length: 40}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 10,
			z: -2 - rand() * 12,
			ph: rand(),
			s: 0.014 + rand() * 0.026,
			sp: 0.5 + rand() * 0.9,
		}));
	}, []);
	const ridges = useMemo(() => {
		const rand = mulberry32(3221);
		return Array.from({length: 7}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 34,
			z: -16 - rand() * 22,
			r: 2.4 + rand() * 4.2,
			h: 4 + rand() * 8,
			rot: rand() * Math.PI,
		}));
	}, []);
	return (
		<>
			<CameraDriver
				pos={[Math.sin(t * 0.25) * 0.4, camY, lerp(7.2, 4.4, dive)]}
				look={[0, lerp(1.4, -15.5, dive), -18]}
				fov={55}
			/>
			<fogExp2 attach="fog" args={['#03121C', fogDensity]} />
			<ambientLight intensity={lerp(0.5, 0.16, dive)} color="#3E7EA8" />
			<directionalLight position={[4, 18, 6]} intensity={lerp(1.6, 0.18, dive)} color="#CFEFFF" />
			<GradientBackdrop z={-46} top="#0A2A3C" bottom="#01060B" glow="#2E8FC0" glowY={0.78} glowOpacity={lerp(0.35, 0.1, dive)} size={[120, 120]} />
			<SurfaceCeiling t={t} opacity={1 - smoothstep(0.35, 0.72, dive)} />
			{/* God rays fade with depth */}
			{[-4.5, -2.4, 0.6, 3.1, 5.2].map((x, i) => (
				<mesh key={x} position={[x, lerp(2.0, -2.0, dive), -8 - i * 1.6]} rotation={[0, 0, (i - 2) * 0.05]}>
					<planeGeometry args={[2.6 + i * 0.4, 26]} />
					<meshBasicMaterial
						map={rayTex}
						color="#9FE0FF"
						transparent
						opacity={(0.24 - i * 0.018) * (1 - smoothstep(0.1, 0.6, dive))}
						blending={THREE.AdditiveBlending}
						depthWrite={false}
						side={THREE.DoubleSide}
					/>
				</mesh>
			))}
			{/* Seafloor ridges far below */}
			{ridges.map((r) => (
				<mesh key={r.id} position={[r.x, -16 - r.h / 2 + dive * 2, r.z]} rotation={[0, r.rot, 0]}>
					<coneGeometry args={[r.r, r.h, 10, 1]} />
					<meshStandardMaterial map={rockTex} color="#102C3A" roughness={0.95} flatShading />
				</mesh>
			))}
			{/* Marine snow */}
			{snow.map((s) => {
				const y = ((s.y + t * 0.22 + 15) % 30) - 15;
				return (
					<SoftSprite
						key={s.id}
						position={[s.x + Math.sin(t * 0.5 + s.ph) * 0.3, camY + y, s.z]}
						scale={s.s}
						color="#BFE6FF"
						opacity={0.35}
					/>
				);
			})}
			{/* Bubbles streaming up past the camera */}
			{bubbles.map((b) => {
				const k = ((t * b.sp + b.ph) % 1 + 1) % 1;
				const y = camY - 4 + k * 9;
				return (
					<mesh key={b.id} position={[b.x + Math.sin(k * 7 + b.ph * 4) * 0.2, y, b.z]}>
						<sphereGeometry args={[b.s, 10, 8]} />
						<meshStandardMaterial color="#DCF6FF" roughness={0.05} transparent opacity={0.5} emissive="#8FE0FF" emissiveIntensity={0.55} />
					</mesh>
				);
			})}
			{/* Heat escaping upward as warm rings */}
			{[0, 1, 2].map((i) => {
				const k = ((t * 0.28 + i * 0.33) % 1 + 1) % 1;
				return (
					<PulseRing
						key={i}
						position={[0, -2 + k * 6, -6]}
						radius={0.8 + k * 2.6}
						thickness={0.03 + k * 0.05}
						color="#FF9A4A"
						opacity={(1 - k) * 0.22 * (1 - smoothstep(0.3, 0.8, dive))}
						rotation={[Math.PI / 2, 0, 0]}
					/>
				);
			})}
			<DustMotes t={t} count={34} seed={113} span={[10, 10, 10]} centre={[0, camY - 2, -6]} size={0.02} color="#9FD8FF" opacity={0.3} drift={0.4} />
			<SoftSprite position={[0, camY - 3, -16]} scale={[34, 24, 1]} color="#0A3247" opacity={0.45} />
			<SoftSprite position={[0, camY + 2.5, -20]} scale={[40, 10, 1]} color="#1E6E8E" opacity={0.22} />
		</>
	);
};

// ---------------------------------------------------------------------------
// 8. Silent city: sound dies, clouds dissolve, the sky stays black
// ---------------------------------------------------------------------------

const SilentCityScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const rockTex = useMemo(() => getRockTexture(), []);
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const skyline = useMemo(() => {
		const spec = [
			{z: -58, n: 30, spread: 130, hMin: 7, hMax: 19},
			{z: -104, n: 34, spread: 195, hMin: 11, hMax: 28},
			{z: -158, n: 34, spread: 255, hMin: 16, hMax: 40},
		];
		return spec.map((sp, li) => {
			const rand = mulberry32(1301 + li * 37);
			return {
				key: li,
				z: sp.z,
				blocks: Array.from({length: sp.n}, (_, i) => ({
					id: i,
					x: (rand() - 0.5) * sp.spread,
					w: 3.4 + rand() * 7.6,
					h: lerp(sp.hMin, sp.hMax, rand()),
					d: 4 + rand() * 7,
				})),
			};
		});
	}, []);
	const windows = useMemo(() => {
		const rand = mulberry32(1409);
		const out: {id: string; pos: [number, number, number]; s: number; o: number; hot: boolean}[] = [];
		skyline.forEach((layer, li) => {
			const per = li === 0 ? 12 : li === 1 ? 7 : 3;
			layer.blocks.forEach((b) => {
				for (let j = 0; j < per; j++) {
					if (rand() > 0.58) continue;
					out.push({
						id: `${li}-${b.id}-${j}`,
						pos: [b.x + (rand() - 0.5) * b.w * 0.82, 1.1 + rand() * (b.h - 1.5), layer.z + b.d / 2 + 0.06],
						s: 0.2 + rand() * 0.28,
						o: 0.3 + rand() * 0.55,
						hot: rand() > 0.88,
					});
				}
			});
		});
		return out;
	}, [skyline]);
	const clouds = useMemo(() => {
		const rand = mulberry32(149);
		return Array.from({length: 9}, (_, i) => ({id: i, x: (rand() - 0.5) * 90, y: 30 + rand() * 16, z: -70 - rand() * 60, s: 12 + rand() * 18, ph: rand()}));
	}, []);
	const dissolve = smoothstep(0.12, 0.58, p);
	const dim = 1 - 0.45 * smoothstep(0.34, 0.96, p);
	const pan = easeInOut(smoothstep(0.02, 0.98, p));
	return (
		<>
			<CameraDriver pos={[lerp(-8.5, 6.5, pan), lerp(2.45, 2.95, pan), lerp(38, 33, pan)]} look={[lerp(-2.0, 2.0, pan), 13, -80]} fov={46} />
			<fogExp2 attach="fog" args={['#050A12', 0.0072]} />
			<SkyDome t={t} dark={1} cloud={1 - dissolve} sunDir={[-0.3, 0.62, -0.72]} sunIntensity={1} radius={230} />
			<GlowingSun position={[-46, 66, -96]} radius={1.7} t={t} intensity={0.22} />
			<ambientLight intensity={0.3} color="#33475E" />
			<directionalLight position={[-24, 40, -46]} intensity={0.5} color="#BFD4EA" />
			{/* Wet street running away from the camera */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -6]} receiveShadow>
				<planeGeometry args={[13, 110]} />
				<meshStandardMaterial map={rockTex} color="#131A22" roughness={0.62} metalness={0.34} />
			</mesh>
			{[-5.6, 5.6].map((x) => (
				<mesh key={x} position={[x, 0.09, -6]}>
					<boxGeometry args={[0.26, 0.18, 110]} />
					<meshStandardMaterial color="#20272F" roughness={0.9} metalness={0.1} />
				</mesh>
			))}
			{[-8.4, 8.4].map((x) => (
				<mesh key={`walk${x}`} position={[x, 0.07, -6]}>
					<boxGeometry args={[5.4, 0.14, 110]} />
					<meshStandardMaterial map={rockTex} color="#0A1017" roughness={0.96} metalness={0.04} />
				</mesh>
			))}
			{Array.from({length: 15}, (_, i) => (
				<mesh key={i} position={[0, 0.012, 22 - i * 6.5]}>
					<boxGeometry args={[0.15, 0.012, 2.4]} />
					<meshStandardMaterial color="#4A5460" roughness={0.7} metalness={0.2} emissive="#161C24" emissiveIntensity={0.3} />
				</mesh>
			))}
			{/* Skyline: three silhouette bands, no lighting needed */}
			{skyline.map((layer) => (
				<group key={layer.key}>
					{layer.blocks.map((b) => (
						<mesh key={b.id} position={[b.x, b.h / 2, layer.z]}>
							<boxGeometry args={[b.w, b.h, b.d]} />
							<meshStandardMaterial color="#050A11" roughness={1} metalness={0} />
						</mesh>
					))}
				</group>
			))}
			{/* Surviving lights: a handful of windows and rooftop beacons */}
			{windows.map((w) => (
				<SoftSprite key={w.id} position={w.pos} scale={w.s} color={w.hot ? '#FFE2B4' : '#FFC98A'} opacity={w.o * dim} />
			))}
			{skyline[0].blocks.filter((b) => b.h > 14).slice(0, 4).map((b) => (
				<SoftSprite key={`beacon-${b.id}`} position={[b.x, b.h + 0.5, skyline[0].z]} scale={0.42} color="#FF8F5A" opacity={0.5 * (0.6 + 0.4 * Math.sin(t * 3 + b.id)) * dim} />
			))}
			{/* Street lamps and their wet-road reflections */}
			<StreetLamp position={[-6.4, 0, 16]} height={5.6} withLight intensity={30} />
			<StreetLamp position={[6.4, 0, 5]} height={5.4} withLight intensity={24} />
			<StreetLamp position={[-6.4, 0, -10]} height={5.2} withLight intensity={16} />
			<StreetLamp position={[6.4, 0, -26]} height={5.2} />
			{[{x: -6.4, z: 16}, {x: 6.4, z: 5}, {x: -6.4, z: -10}].map((l) => (
				<group key={`pool-${l.x}-${l.z}`}>
					<mesh rotation={[-Math.PI / 2, 0, 0]} position={[l.x, 0.014, l.z + 0.8]}>
						<planeGeometry args={[8.5, 11]} />
						<meshBasicMaterial map={glowTex} color="#FFC98A" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
					</mesh>
					<mesh rotation={[-Math.PI / 2, 0, 0]} position={[l.x, 0.014, l.z + 8]}>
						<planeGeometry args={[2.6, 17]} />
						<meshBasicMaterial map={glowTex} color="#FFB877" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} />
					</mesh>
				</group>
			))}
			{/* One sign still burning on a dead street */}
			<mesh position={[-14.5, 8.2, -32]}>
				<boxGeometry args={[10, 16.4, 9]} />
				<meshStandardMaterial color="#060B12" roughness={1} metalness={0} />
			</mesh>
			<group position={[-14.5, 9.2, -27.4]}>
				<mesh>
					<boxGeometry args={[2.3, 0.74, 0.16]} />
					<meshStandardMaterial color="#2A2418" emissive="#F4B544" emissiveIntensity={1.25 * (1 - 0.5 * dissolve)} roughness={0.5} />
				</mesh>
				<SoftSprite position={[0, 0, 0.24]} scale={2.5} color="#F4B544" opacity={0.16 * (1 - 0.5 * dissolve)} />
			</group>
			{/* Clouds dissolving into nothing */}
			{clouds.map((c) => (
				<SoftSprite
					key={c.id}
					position={[c.x + Math.sin(t * 0.1 + c.ph) * 1.5, c.y, c.z]}
					scale={[c.s * 1.8, c.s * 0.7, 1]}
					color="#8FA6BC"
					opacity={0.34 * (1 - dissolve)}
				/>
			))}
			{/* Sound waves that die almost instantly (no medium) */}
			{[0, 1, 2].map((i) => {
				const k = ((t * 0.75 + i * 0.33) % 1 + 1) % 1;
				return (
					<PulseRing
						key={i}
						position={[-6.4, 5.45, 16]}
						radius={0.35 + k * 1.5}
						thickness={0.028}
						color="#9FD8FF"
						opacity={Math.max(0, 0.22 - k * 1.0)}
						rotation={[0, 0, 0]}
					/>
				);
			})}
			<DustMotes t={t} count={54} seed={151} span={[18, 7, 16]} centre={[0, 3.2, 6]} size={0.026} color="#9FD8FF" opacity={0.34} drift={0.5} />
			<SoftSprite position={[0, 12, -70]} scale={[110, 22, 1]} color="#12293C" opacity={0.3} />
		</>
	);
};

// 9. Dark Earth turning — the handoff to the next system
// ---------------------------------------------------------------------------

const DarkEarthScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const ang = lerp(-0.18, 0.34, easeInOut(p));
	const dist = lerp(6.5, 7.1, p);
	const pulse = 0.55 + 0.45 * Math.sin(t * 2.2);
	return (
		<>
			<CameraDriver pos={[Math.sin(ang) * dist, lerp(0.4, 0.9, p), Math.cos(ang) * dist]} look={[0, 0, 0]} fov={49} />
			<ambientLight intensity={0.12} color="#6E9EC8" />
			<directionalLight position={[-6, 4, -6]} intensity={0.22} color="#8FB6E0" />
			<SpaceBackdrop t={t} nebulaOpacity={1} />
			<GlowingSun position={[-13, 5.5, -11]} radius={0.85} t={t} intensity={0.3} />
			<DetailedEarth
				radius={1.7}
				rotY={t * 0.22}
				sunDir={[-0.6, 0.3, 0.55]}
				sunStrength={0.16}
				cityStrength={2.0}
				atmoColor="#3E7FB8"
			/>
			<FresnelShell radius={1.86} color="#4E9AE0" t={t} power={2.6} opacity={0.28} bands={7} flow={0.3} />
			{/* A living pulse of energy hidden deep in the ocean */}
			<group position={[0.85, -0.62, 1.2]}>
				<SoftSprite scale={0.5 + 0.25 * pulse} color="#F4B544" opacity={0.5 + 0.35 * pulse} />
				<PulseRing position={[0, 0, 0]} radius={0.32 + 0.4 * pulse} thickness={0.012} color="#FFD08A" opacity={0.5 * (1 - pulse * 0.4)} rotation={[0, 0, 0]} />
			</group>
			{[2.1, 2.45].map((r, i) => (
				<mesh key={r} rotation={[Math.PI * (0.42 + i * 0.1), t * (0.1 + i * 0.03), 0.2]}>
					<ringGeometry args={[r, r + 0.007, 96, 1, 0, Math.PI * 1.35]} />
					<meshBasicMaterial color="#F4B544" transparent opacity={0.2 - i * 0.06} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			))}
			<DustMotes t={t} count={44} seed={211} span={[8, 7, 6]} centre={[0, 0, 3.4]} size={0.022} color="#CFE9FF" opacity={0.4} drift={0.5} />
		</>
	);
};

// ---------------------------------------------------------------------------
// 10. Abyssal currents — dive into the next episode
// ---------------------------------------------------------------------------

const CurrentRibbon: React.FC<{
	points: [number, number, number][];
	color: string;
	opacity: number;
	t: number;
	radius?: number;
	speed?: number;
}> = ({points, color, opacity, t, radius = 0.045, speed = 0.35}) => {
	const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), [points]);
	const uniforms = useMemo(() => ({uTime: {value: 0}, uColor: {value: new THREE.Color(color)}, uOpacity: {value: opacity}}), []);
	uniforms.uTime.value = t * speed;
	uniforms.uColor.value.set(color);
	uniforms.uOpacity.value = opacity;
	const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
	const frag = `
		uniform float uTime; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
		void main(){
			float flow = 0.5 + 0.5 * sin((vUv.x * 22.0) - uTime * 10.0);
			float edges = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
			float core = pow(flow, 2.2);
			gl_FragColor = vec4(uColor, uOpacity * edges * (0.25 + 0.75 * core));
		}
	`;
	return (
		<mesh>
			<tubeGeometry args={[curve, 140, radius, 10, false]} />
			<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
		</mesh>
	);
};

const AbyssBackdrop: React.FC<{glow: number}> = ({glow}) => {
	const uniforms = useMemo(() => ({uGlow: {value: 0}}), []);
	uniforms.uGlow.value = glow;
	const vert = `varying vec3 vPos; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
	const frag = `
		uniform float uGlow; varying vec3 vPos;
		void main(){
			float y = vPos.y;
			vec3 col = mix(vec3(0.004, 0.024, 0.043), vec3(0.094, 0.412, 0.525), smoothstep(-7.4, 5.6, y));
			col += vec3(1.0, 0.70, 0.27) * exp(-pow((y + 6.1) / 2.6, 2.0)) * uGlow;
			col *= 0.86 + 0.14 * smoothstep(-9.0, 2.0, y);
			gl_FragColor = vec4(col, 1.0);
		}
	`;
	return (
		<mesh position={[0, 0, -9]}>
			<planeGeometry args={[46, 46]} />
			<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} />
		</mesh>
	);
};

const AbyssScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const dive = easeInOut(smoothstep(0.0, 0.9, p));
	const loopOn = smoothstep(0.45, 0.78, p);
	const surface: [number, number, number][] = useMemo(
		() => Array.from({length: 9}, (_, i) => [lerp(-14, 14, i / 8), 3.1 + Math.sin(i * 1.1) * 0.22, -2.2] as [number, number, number]),
		[]
	);
	const streams = useMemo(
		() => [
			{
				points: [[-15, 1.9, -1.6], [-7, 1.1, -2.1], [0, 0.5, -2.6], [7, 1.3, -3.2], [15, 2.0, -3.6]] as [number, number, number][],
				color: '#4EE6C8',
				opacity: 0.5,
				radius: 0.05,
				speed: 0.4,
			},
			{
				points: [[-15, -0.4, -3.0], [-7.5, -1.4, -3.4], [0, -0.6, -3.9], [7.5, -1.8, -4.4], [15, -1.0, -4.8]] as [number, number, number][],
				color: '#F4B544',
				opacity: 0.42,
				radius: 0.045,
				speed: 0.3,
			},
			{
				points: [[-15, -2.6, -4.6], [-7, -3.4, -5.0], [0, -2.4, -5.4], [7, -3.2, -5.8], [15, -2.2, -6.2]] as [number, number, number][],
				color: '#8FE0FF',
				opacity: 0.36,
				radius: 0.04,
				speed: 0.24,
			},
		],
		[]
	);
	const motes = useMemo(() => {
		const rand = mulberry32(4111);
		return Array.from({length: 90}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 22,
			y: (rand() - 0.5) * 12,
			z: -1 - rand() * 5,
			s: 0.02 + rand() * 0.05,
			ph: rand(),
			gold: rand() > 0.82,
		}));
	}, []);
	return (
		<>
			<CameraDriver
				pos={[Math.sin(t * 0.14) * 0.24, lerp(0.9, -0.5, dive), lerp(11.5, 9.4, dive)]}
				look={[0, lerp(1.4, -1.9, dive), 0]}
				fov={50}
			/>
			<ambientLight intensity={0.42} color="#2E6E92" />
			<AbyssBackdrop glow={0.08 + 0.2 * loopOn} />
			{/* the surface, far above */}
			<CurrentRibbon points={surface} color="#9FE6FF" opacity={0.42} t={t} radius={0.05} speed={0.5} />
			<SoftSprite position={[0, 3.4, -3.4]} scale={[18, 1.8, 1]} color="#7FD4F0" opacity={0.16} />
			{/* descending shafts of the last light */}
			{[0, 1, 2].map((i) => (
				<SoftSprite
					key={`shaft-${i}`}
					position={[lerp(-5.5, 5.5, i / 2), lerp(1.4, 2.2, i / 2), -2.6 - i * 0.4]}
					scale={[1.1 + i * 0.25, 7.5, 1]}
					color="#5FB6D8"
					opacity={0.13 * (1 - dive * 0.5)}
				/>
			))}
			{streams.map((st, i) => (
				<CurrentRibbon key={i} points={st.points} color={st.color} opacity={st.opacity * (0.35 + 0.65 * smoothstep(0.03, 0.24, p))} t={t} radius={st.radius} speed={st.speed} />
			))}
			{motes.map((m) => {
				const drift = (t * 0.16 + m.ph) % 1;
				return (
					<SoftSprite
						key={m.id}
						position={[m.x + Math.sin(t * 0.5 + m.ph * 6) * 0.22, m.y + Math.cos(t * 0.4 + m.ph * 4) * 0.18 - drift * 0.4, m.z]}
						scale={m.s}
						color={m.gold ? '#FFCF8E' : '#9CF2E4'}
						opacity={0.3 + 0.3 * Math.sin(drift * Math.PI)}
					/>
				);
			})}
			{/* destination: the glow the story dives toward */}
			<group position={[0, -6.4, -7]}>
				<SoftSprite scale={7.5 + 0.6 * Math.sin(t * 1.5)} color="#F4B544" opacity={0.16 * loopOn} />
				<SoftSprite scale={3.2 + 0.3 * Math.sin(t * 1.1)} color="#FFE0A8" opacity={0.2 * loopOn} />
				<SoftSprite scale={0.95 + 0.1 * Math.sin(t * 2.2)} color="#FFF7E8" opacity={0.34 * loopOn} />
			</group>
			{/* Final darkening: hand off to the next episode */}
			{p > 0.92 ? (
				<mesh position={[0, 0, 3]} renderOrder={8}>
					<planeGeometry args={[40, 40]} />
					<meshBasicMaterial color="#01050A" transparent opacity={smoothstep(0.92, 1.0, p) * 0.7} depthWrite={false} />
				</mesh>
			) : null}
		</>
	);
};

// ---------------------------------------------------------------------------
// DOM overlays (one informational element at a time — EP01 text-budget rule)
// ---------------------------------------------------------------------------

const pillStyle: React.CSSProperties = {
	fontFamily: FONT_FAMILY,
	fontSize: 26,
	fontWeight: 700,
	letterSpacing: 1,
	padding: '6px 12px',
	borderRadius: 10,
	background: 'rgba(4, 12, 24, 0.6)',
	textShadow: '0 2px 10px rgba(0,0,0,0.6)',
};

const CompositionBar: React.FC<{p: number}> = ({p}) => {
	const reveal = smoothstep(0.18, 0.5, p);
	const n2 = smoothstep(0.22, 0.55, p);
	const o2 = smoothstep(0.42, 0.75, p);
	if (reveal < 0.01) return null;
	return (
		<div style={{position: 'absolute', left: 54, bottom: '13%', opacity: reveal, pointerEvents: 'none'}}>
			<div style={{...pillStyle, color: '#BFE0F5', fontSize: 20, letterSpacing: 2, background: 'transparent', padding: '0 0 10px 2px', opacity: n2}}>
				N2 78%
			</div>
			<div style={{width: 300, height: 12, borderRadius: 8, overflow: 'hidden', background: 'rgba(255,255,255,0.12)', display: 'flex'}}>
				<div style={{width: `${78 * reveal}%`, height: '100%', background: 'linear-gradient(90deg, #3E86DA, #5AC8FA)'}} />
				<div style={{width: `${21 * reveal * o2}%`, height: '100%', background: 'linear-gradient(90deg, #8FE0FF, #C9F4FF)'}} />
				<div style={{width: `${1 * reveal}%`, height: '100%', background: '#F4B544'}} />
				<div style={{flex: 1, height: '100%', background: 'rgba(255,255,255,0.10)'}} />
			</div>
			<div style={{...pillStyle, color: '#8FE0FF', fontSize: 20, letterSpacing: 2, background: 'transparent', padding: '10px 0 0 2px', opacity: o2}}>
				O2 21%
			</div>
		</div>
	);
};

const PressureGauge: React.FC<{p: number}> = ({p}) => {
	const value = Math.round(lerp(1013, 0, easeInOut(smoothstep(0.1, 0.86, p))));
	const needle = lerp(-58, 58, easeInOut(smoothstep(0.1, 0.86, p)));
	const appear = smoothstep(0.02, 0.14, p);
	return (
		<div style={{position: 'absolute', left: 44, bottom: '17%', opacity: appear, pointerEvents: 'none'}}>
			<svg width={198} height={124} viewBox="0 0 210 130">
				<defs>
					<linearGradient id="gaugeFace" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="rgba(10,22,36,0.92)" />
						<stop offset="100%" stopColor="rgba(4,10,18,0.92)" />
					</linearGradient>
				</defs>
				<path d="M 15 112 A 90 90 0 0 1 195 112" fill="none" stroke="rgba(160,200,235,0.28)" strokeWidth="10" strokeLinecap="round" />
				<path d="M 15 112 A 90 90 0 0 1 195 112" fill="none" stroke="url(#gaugeFace)" strokeWidth="7" strokeLinecap="round" />
				{Array.from({length: 13}, (_, i) => {
					const a = Math.PI - (i / 12) * Math.PI;
					const x1 = 105 + Math.cos(a) * 78;
					const y1 = 112 - Math.sin(a) * 78;
					const x2 = 105 + Math.cos(a) * 86;
					const y2 = 112 - Math.sin(a) * 86;
					return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i > 9 ? '#FF8F5A' : 'rgba(180,220,255,0.55)'} strokeWidth={i % 3 === 0 ? 2.4 : 1.2} />;
				})}
				<g transform={`rotate(${needle} 105 112)`}>
					<line x1={105} y1={112} x2={105} y2={38} stroke="#FFD08A" strokeWidth="3.4" strokeLinecap="round" />
					<circle cx={105} cy={112} r={6} fill="#FFD08A" />
				</g>
				<text x={105} y={92} textAnchor="middle" fill={value > 300 ? '#D6ECFF' : '#FF9A66'} fontFamily={FONT_FAMILY} fontSize="30" fontWeight="700">
					{value}
				</text>
				<text x={105} y={126} textAnchor="middle" fill="rgba(190,220,245,0.7)" fontFamily={FONT_FAMILY} fontSize="16" fontWeight="700" letterSpacing="2">
					hPa
				</text>
			</svg>
		</div>
	);
};

// ---------------------------------------------------------------------------
// Top-level composition
// ---------------------------------------------------------------------------

export const AtmosphereScene3D: React.FC<AtmosphereScene3DProps> = (props) => {
	const {t, p, durationInFrames} = useShotTiming();
	const {width, height} = useVideoConfig();
	const mode: AtmosphereMode = props.sceneMode ?? 'doorway_skyfall';
	const shadows = mode === 'vacuum_pressure' || mode === 'vacuum_boil_macro' || mode === 'silent_city' || mode.includes('doorway');
	return (
		<AbsoluteFill style={{backgroundColor: '#02050D', filter: 'contrast(1.05) saturate(1.07)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				shadows={shadows}
				camera={{position: [0, 0, 8], fov: 52, near: 0.08, far: 320}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				{mode === 'doorway_skyfall' ? <DoorwayScene t={t} p={p} phase="reveal" /> : null}
				{mode === 'doorway_aftermath' ? <DoorwayScene t={t} p={p} phase="aftermath" /> : null}
				{mode === 'atmosphere_layers' ? <LayersScene t={t} p={p} /> : null}
				{mode === 'atmosphere_systems' ? <SystemsScene t={t} p={p} /> : null}
				{mode === 'vacuum_pressure' ? <VacuumScene t={t} p={p} macro={false} /> : null}
				{mode === 'vacuum_boil_macro' ? <VacuumScene t={t} p={p} macro /> : null}
				{mode === 'ocean_boil_surface' ? <OceanSurfaceScene t={t} p={p} /> : null}
				{mode === 'ocean_descent' ? <OceanDescentScene t={t} p={p} /> : null}
				{mode === 'silent_city' ? <SilentCityScene t={t} p={p} /> : null}
				{mode === 'dark_earth_pivot' ? <DarkEarthScene t={t} p={p} /> : null}
				{mode === 'abyss_currents' ? <AbyssScene t={t} p={p} /> : null}
			</ThreeCanvas>

			{mode === 'atmosphere_layers' ? <CompositionBar p={p} /> : null}
			{mode === 'vacuum_pressure' ? <PressureGauge p={p} /> : null}

			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, rgba(0,0,0,0.48) 100%)',
					pointerEvents: 'none',
				}}
			/>
			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};
