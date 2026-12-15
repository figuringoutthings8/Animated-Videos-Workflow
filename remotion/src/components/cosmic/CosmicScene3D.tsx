import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {GrainOverlay} from '../Primitives';
import {FONT_FAMILY, FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {
	buildStarfieldArrays,
	clamp,
	getEarthTextures,
	getGlowSpriteTexture,
	getIceTexture,
	getNebulaTexture,
	getOceanGradientTexture,
	getRayTexture,
	getRockTexture,
	getStarTexture,
	mulberry32,
	smoothstep,
} from './textures';

export type CosmicMode =
	| 'rogue_departure'
	| 'deep_space_drift'
	| 'thermal_earth'
	| 'ocean_freeze_cutaway'
	| 'under_ice_descent'
	| 'geothermal_vents'
	| 'frozen_surface'
	| 'underground_habitat'
	| 'archive_eruption_loop';

export interface CosmicScene3DProps {
	sceneMode?: CosmicMode;
	scene?: {
		mode?: CosmicMode;
		objects?: Array<{type?: string; model_file?: string; model_data?: string}>;
	};
	accent?: string;
	background?: string;
	foreground?: string;
	description?: string;
	narration?: string;
	progressStart?: number;
	progressTotal?: number;
}

const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const TWO_PI = Math.PI * 2;

const useShotTiming = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const t = frame / Math.max(fps, 1);
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	return {frame, fps, t, p, durationInFrames};
};

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
	const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
	const binary = atob(base64);
	const len = binary.length;
	const bytes = new Uint8Array(len);
	for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
	return bytes.buffer;
}

/**
 * Reliable GLB loader running in the OUTER DOM component (outside <ThreeCanvas>).
 * Calls delayRender synchronously in useState so Remotion ALWAYS blocks the frame
 * until GLTFLoader.parse() finishes decoding the embedded base64 ArrayBuffer.
 */
const useGlbData = (dataUrl?: string): GLTF | null => {
	const [gltf, setGltf] = useState<GLTF | null>(null);
	const [handle] = useState<number | null>(() =>
		dataUrl ? delayRender('CosmicScene3D: parse GLB') : null
	);
	useEffect(() => {
		if (!dataUrl || handle === null) return;
		let settled = false;
		let cancelled = false;
		const release = () => {
			if (!settled) {
				settled = true;
				continueRender(handle);
			}
		};
		try {
			const buf = dataUrlToArrayBuffer(dataUrl);
			new GLTFLoader().parse(
				buf,
				'',
				(parsed) => {
					parsed.scene.traverse((obj) => {
						const mesh = obj as THREE.Mesh;
						if (mesh.isMesh) {
							mesh.castShadow = true;
							mesh.receiveShadow = true;
							const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
							for (const m of mats) {
								if (m && 'side' in m) (m as THREE.Material).side = THREE.DoubleSide;
							}
						}
					});
					if (!cancelled) {
						setGltf(parsed);
					}
					release();
				},
				(err) => {
					console.error('CosmicScene3D GLB parse error:', err);
					release();
				}
			);
		} catch (err) {
			console.error('CosmicScene3D GLB decode error:', err);
			release();
		}
		return () => {
			cancelled = true;
		};
	}, [dataUrl, handle]);
	return gltf;
};

export const IblEnv: React.FC<{intensity?: number}> = ({intensity = 0.45}) => {
	const gl = useThree((s) => s.gl);
	const scene = useThree((s) => s.scene);
	useEffect(() => {
		const pmrem = new THREE.PMREMGenerator(gl);
		const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
		scene.environment = env.texture;
		scene.environmentIntensity = intensity;
		return () => {
			env.dispose();
			pmrem.dispose();
		};
	}, [gl, scene, intensity]);
	return null;
};

export const CameraDriver: React.FC<{pos: [number, number, number]; look: [number, number, number]; fov?: number}> = ({
	pos,
	look,
	fov = 52,
}) => {
	const camera = useThree((s) => s.camera);
	camera.position.set(pos[0], pos[1], pos[2]);
	camera.lookAt(look[0], look[1], look[2]);
	if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
		const persp = camera as THREE.PerspectiveCamera;
		if (Math.abs(persp.fov - fov) > 0.01) {
			persp.fov = fov;
			persp.updateProjectionMatrix();
		}
	}
	return null;
};

/** Multi-layer crisp pinpoint starfield (round glowing sprites — zero square blocks!) + smooth nebula sky. */
export const SpaceBackdrop: React.FC<{t: number; nebulaOpacity?: number; speedZ?: number}> = ({
	t,
	nebulaOpacity = 0.95,
	speedZ = 0,
}) => {
	const nebulaTex = useMemo(() => getNebulaTexture(), []);
	const starTex = useMemo(() => getStarTexture(), []);
	const nearStars = useMemo(() => buildStarfieldArrays(1100, 101, 14, 52), []);
	const farStars = useMemo(() => buildStarfieldArrays(1800, 202, 52, 125), []);
	return (
		<group rotation={[0, t * 0.012, 0]} position={[0, 0, speedZ]}>
			<mesh>
				<sphereGeometry args={[140, 36, 24]} />
				<meshBasicMaterial map={nebulaTex} side={THREE.BackSide} transparent opacity={nebulaOpacity} depthWrite={false} />
			</mesh>
			<points>
				<bufferGeometry>
					<bufferAttribute attach="attributes-position" count={farStars.positions.length / 3} array={farStars.positions} itemSize={3} />
					<bufferAttribute attach="attributes-color" count={farStars.colors.length / 3} array={farStars.colors} itemSize={3} />
				</bufferGeometry>
				<pointsMaterial map={starTex} vertexColors size={0.9} sizeAttenuation transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
			</points>
			<points>
				<bufferGeometry>
					<bufferAttribute attach="attributes-position" count={nearStars.positions.length / 3} array={nearStars.positions} itemSize={3} />
					<bufferAttribute attach="attributes-color" count={nearStars.colors.length / 3} array={nearStars.colors} itemSize={3} />
				</bufferGeometry>
				<pointsMaterial map={starTex} vertexColors size={0.55} sizeAttenuation transparent opacity={0.95} depthWrite={false} blending={THREE.AdditiveBlending} />
			</points>
		</group>
	);
};

/** High-detail Earth with lit continents, glossy oceans, glowing city clusters, clouds, Fresnel atmosphere. */
export const DetailedEarth: React.FC<{
	position?: [number, number, number];
	radius?: number;
	rotY: number;
	sunDir: [number, number, number];
	sunStrength?: number;
	frostAmount?: number;
	cityStrength?: number;
	atmoColor?: string;
}> = ({
	position = [0, 0, 0],
	radius = 1.6,
	rotY,
	sunDir,
	sunStrength = 1.0,
	frostAmount = 0.0,
	cityStrength = 1.0,
	atmoColor = '#5BC4FF',
}) => {
	const tex = useMemo(() => getEarthTextures(), []);
	const earthUniforms = useMemo(
		() => ({
			uAlbedo: {value: tex.albedo},
			uNight: {value: tex.night},
			uCloud: {value: tex.clouds},
			uSunDir: {value: new THREE.Vector3(...sunDir).normalize()},
			uSunStrength: {value: sunStrength},
			uFrost: {value: frostAmount},
			uCityStrength: {value: cityStrength},
			uCloudShift: {value: 0},
		}),
		[tex]
	);
	earthUniforms.uSunDir.value.set(...sunDir).normalize();
	earthUniforms.uSunStrength.value = sunStrength;
	earthUniforms.uFrost.value = frostAmount;
	earthUniforms.uCityStrength.value = cityStrength;
	earthUniforms.uCloudShift.value = rotY * 0.14;

	const atmoUniforms = useMemo(
		() => ({
			uColor: {value: new THREE.Color(atmoColor)},
			uSunDir: {value: new THREE.Vector3(...sunDir).normalize()},
			uStrength: {value: 1.0},
		}),
		[]
	);
	atmoUniforms.uColor.value.set(atmoColor);
	atmoUniforms.uSunDir.value.set(...sunDir).normalize();
	atmoUniforms.uStrength.value = 0.65 + 0.45 * sunStrength;

	const earthVert = `
		varying vec2 vUv;
		varying vec3 vNormalW;
		varying vec3 vViewPos;
		void main() {
			vUv = uv;
			vec4 worldPos = modelMatrix * vec4(position, 1.0);
			vNormalW = normalize(mat3(modelMatrix) * normal);
			vViewPos = cameraPosition - worldPos.xyz;
			gl_Position = projectionMatrix * viewMatrix * worldPos;
		}
	`;
	const earthFrag = `
		uniform sampler2D uAlbedo;
		uniform sampler2D uNight;
		uniform sampler2D uCloud;
		uniform vec3 uSunDir;
		uniform float uSunStrength;
		uniform float uFrost;
		uniform float uCityStrength;
		uniform float uCloudShift;
		varying vec2 vUv;
		varying vec3 vNormalW;
		varying vec3 vViewPos;
		void main() {
			vec3 N = normalize(vNormalW);
			vec3 V = normalize(vViewPos);
			vec3 L = normalize(uSunDir);
			float ndl = dot(N, L);
			float dayMask = smoothstep(-0.24, 0.34, ndl);
			vec3 albedo = texture2D(uAlbedo, vUv).rgb;
			vec3 frostCol = mix(vec3(0.42, 0.72, 0.92), vec3(0.86, 0.95, 1.0), smoothstep(0.12, 0.85, albedo.b));
			float polarBias = 0.38 + 0.62 * abs(vUv.y - 0.5) * 2.0;
			albedo = mix(albedo, frostCol, clamp(uFrost * polarBias, 0.0, 0.9));

			vec2 cloudUv = vec2(fract(vUv.x + uCloudShift), vUv.y);
			vec4 cloud = texture2D(uCloud, cloudUv);
			vec3 cloudCol = mix(vec3(0.55, 0.75, 0.92), vec3(0.96, 0.98, 1.0), clamp(uSunStrength, 0.25, 1.0));
			albedo = mix(albedo, cloudCol, cloud.a * 0.68);

			vec3 H = normalize(L + V);
			float oceanMask = smoothstep(0.32, 0.08, albedo.g - albedo.b);
			float spec = pow(max(dot(N, H), 0.0), 54.0) * oceanMask * (1.0 - cloud.a) * (1.0 - uFrost * 0.55);

			vec3 dayLit = albedo * (0.24 + 1.24 * max(ndl, 0.0) * max(uSunStrength, 0.35)) + vec3(1.0, 0.92, 0.78) * spec * 0.28 * max(uSunStrength, 0.3);
			vec3 nightAmb = albedo * mix(0.20, 0.34, uFrost) * vec3(0.52, 0.76, 1.0);
			vec3 cities = texture2D(uNight, vUv).rgb * (1.0 - dayMask * clamp(uSunStrength, 0.0, 1.0) * 0.78) * uCityStrength * (1.0 - cloud.a * 0.4) * 2.2;
			float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
			vec3 rim = mix(vec3(0.28, 0.76, 1.0), vec3(1.0, 0.78, 0.38), smoothstep(0.05, 0.85, max(ndl, 0.0)) * uSunStrength) * fres * 0.78;
			gl_FragColor = vec4(mix(nightAmb, dayLit, dayMask) + cities + rim, 1.0);
		}
	`;

	const atmoFrag = `
		uniform vec3 uColor;
		uniform vec3 uSunDir;
		uniform float uStrength;
		varying vec3 vNormalW;
		varying vec3 vViewPos;
		void main() {
			vec3 N = normalize(vNormalW);
			vec3 V = normalize(vViewPos);
			// On BackSide sphere, dot(N, V) == 0 at silhouette rim and -1 at center.
			// pow(-dot(N, V), 4.0) fades SEAMLESSLY to zero at outer boundary (no hard edge ring!).
			float glow = pow(clamp(-dot(N, V), 0.0, 1.0), 4.2);
			gl_FragColor = vec4(uColor, glow * 0.92 * uStrength);
		}
	`;

	return (
		<group position={position}>
			<mesh rotation={[0.24, rotY, 0.12]}>
				<sphereGeometry args={[radius, 52, 38]} />
				<shaderMaterial uniforms={earthUniforms} vertexShader={earthVert} fragmentShader={earthFrag} />
			</mesh>
			<mesh scale={1.22}>
				<sphereGeometry args={[radius, 40, 30]} />
				<shaderMaterial
					uniforms={atmoUniforms}
					vertexShader={earthVert}
					fragmentShader={atmoFrag}
					transparent
					depthWrite={false}
					blending={THREE.AdditiveBlending}
					side={THREE.BackSide}
				/>
			</mesh>
		</group>
	);
};

/** Blazing layered Sun with animated plasma granulation + additive corona sprites. */
export const GlowingSun: React.FC<{position: [number, number, number]; radius: number; t: number; intensity?: number}> = ({
	position,
	radius,
	t,
	intensity = 1.0,
}) => {
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const uniforms = useMemo(() => ({uTime: {value: 0}, uIntensity: {value: intensity}}), []);
	uniforms.uTime.value = t;
	uniforms.uIntensity.value = intensity;

	const frag = `
		uniform float uTime;
		uniform float uIntensity;
		varying vec3 vPos;
		varying vec3 vNorm;
		float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
		float noise(vec3 p) {
			vec3 i = floor(p); vec3 f = fract(p); f = f*f*(3.0-2.0*f);
			return mix(
				mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
				mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y),
				f.z
			);
		}
		void main() {
			vec3 p = normalize(vPos) * 4.5 + vec3(uTime * 0.22, -uTime * 0.14, uTime * 0.18);
			float n = noise(p) * 0.55 + noise(p * 2.2) * 0.30 + noise(p * 4.6) * 0.15;
			float limb = pow(clamp(abs(vNorm.z), 0.0, 1.0), 0.5);
			vec3 c1 = vec3(1.0, 0.34, 0.05);
			vec3 c2 = vec3(1.0, 0.78, 0.22);
			vec3 c3 = vec3(1.0, 0.97, 0.85);
			vec3 col = mix(c1, c2, smoothstep(0.25, 0.72, n));
			col = mix(col, c3, smoothstep(0.62, 0.95, n * limb));
			gl_FragColor = vec4(col * (1.1 + 0.5 * uIntensity), 1.0);
		}
	`;
	const vert = `
		varying vec3 vPos;
		varying vec3 vNorm;
		void main() {
			vPos = position;
			vNorm = normalize(normalMatrix * normal);
			gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		}
	`;

	return (
		<group position={position}>
			<mesh>
				<sphereGeometry args={[radius, 36, 28]} />
				<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} />
			</mesh>
			<sprite scale={[radius * 5.0, radius * 5.0, 1]}>
				<spriteMaterial map={glowTex} color="#FF9E3A" transparent opacity={0.78 * intensity} blending={THREE.AdditiveBlending} depthWrite={false} />
			</sprite>
			<sprite scale={[radius * 9.0, radius * 9.0, 1]}>
				<spriteMaterial map={glowTex} color="#FF681E" transparent opacity={0.26 * intensity} blending={THREE.AdditiveBlending} depthWrite={false} />
			</sprite>
			<sprite scale={[radius * 9.8, radius * 0.55, 1]}>
				<spriteMaterial map={glowTex} color="#FFE4B0" transparent opacity={0.4 * intensity} blending={THREE.AdditiveBlending} depthWrite={false} />
			</sprite>
		</group>
	);
};

// ---------------- INDIVIDUAL CINEMATIC SHOT MODES ----------------

/** S001: Wide cinematic departure — illuminated Earth rips off its golden orbit past blazing Sun. */
const RogueDepartureScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const escape = easeInOut(smoothstep(0.06, 1.0, p));
	const sunPos: [number, number, number] = [-1.45, 2.75, -5.2];
	const earthPos: [number, number, number] = [
		lerp(-0.2, 0.72, escape),
		lerp(-0.15, -0.92, escape),
		lerp(-0.3, 1.25, escape),
	];
	const orbitDots = useMemo(() => {
		const pts: Array<[number, number, number]> = [];
		for (let i = 0; i < 42; i++) {
			const ang = (i / 42) * TWO_PI;
			pts.push([sunPos[0] + Math.cos(ang) * 3.85, sunPos[1] - 0.85 + Math.sin(ang) * 1.45, sunPos[2] + Math.sin(ang) * 3.4 + 2.2]);
		}
		return pts;
	}, []);
	const escapeDots = useMemo(() => {
		const pts: Array<[number, number, number]> = [];
		for (let i = 0; i < 20; i++) {
			const k = i / 19;
			pts.push([lerp(-0.2, 1.45, k), lerp(-0.15, -1.4, k), lerp(-0.3, 2.2, k)]);
		}
		return pts;
	}, []);
	const shockScale = 1 + smoothstep(0.06, 0.72, p) * 5.2;
	const shockOpacity = Math.sin(clamp((p - 0.06) / 0.66, 0, 1) * Math.PI) * 0.65;

	return (
		<>
			<CameraDriver pos={[lerp(0.4, 0.85, p), lerp(0.55, 0.15, p), lerp(8.2, 8.8, p)]} look={[0.0, 0.35, -1.2]} fov={54} />
			<SpaceBackdrop t={t} nebulaOpacity={0.95} />
			<GlowingSun position={sunPos} radius={0.86} t={t} intensity={1.1} />
			{orbitDots.map((pos, i) => (
				<mesh key={`o-${i}`} position={pos}>
					<sphereGeometry args={[i % 3 === 0 ? 0.055 : 0.032, 8, 8]} />
					<meshBasicMaterial color={i % 2 === 0 ? '#F4B544' : '#FFD980'} transparent opacity={0.62} />
				</mesh>
			))}
			{escapeDots.map((pos, i) => {
				const vis = i / 19 <= escape + 0.14;
				return vis ? (
					<mesh key={`e-${i}`} position={pos}>
						<sphereGeometry args={[0.042, 8, 8]} />
						<meshBasicMaterial color="#7AD4FF" transparent opacity={0.45 + 0.45 * (i / 19)} />
					</mesh>
				) : null;
			})}
			{shockOpacity > 0.02 ? (
				<mesh position={[-1.45, 2.75, -5.2]} rotation={[Math.PI / 2.6, 0.3, 0]} scale={shockScale}>
					<ringGeometry args={[0.38, 0.43, 64]} />
					<meshBasicMaterial color="#FF9F38" transparent opacity={shockOpacity * 0.72} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			) : null}
			{/* Side-front key sun lighting so continents, oceans, clouds AND night cities read crisply */}
			<DetailedEarth
				position={earthPos}
				radius={1.18}
				rotY={t * 0.28 + 2.1}
				sunDir={[-0.78, 0.56, 0.72]}
				sunStrength={lerp(1.18, 0.65, escape)}
				frostAmount={escape * 0.14}
				cityStrength={lerp(0.85, 1.45, escape)}
				atmoColor={escape > 0.55 ? '#6AD2FF' : '#56B4FF'}
			/>
		</>
	);
};

/** S002: Sun shrinks far behind as gorgeous crescent Earth drifts into interstellar darkness. */
const DeepSpaceDriftScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const drift = easeInOut(p);
	const sunPos: [number, number, number] = [lerp(-0.95, -0.45, drift), lerp(2.55, 2.85, drift), lerp(-11, -34, drift)];
	const streaks = useMemo(() => {
		const rand = mulberry32(5502);
		return Array.from({length: 80}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 9.5,
			y: (rand() - 0.5) * 14.0,
			z0: -18 + rand() * 28,
			len: 0.4 + rand() * 1.05,
			speed: 1.5 + rand() * 2.5,
		}));
	}, []);
	return (
		<>
			<CameraDriver pos={[lerp(-1.1, 0.6, drift), lerp(0.55, -0.1, drift), lerp(6.6, 7.6, drift)]} look={[0, 0.35, -0.5]} fov={52} />
			<SpaceBackdrop t={t} nebulaOpacity={0.96} speedZ={drift * 4} />
			<GlowingSun position={sunPos} radius={lerp(0.62, 0.22, drift)} t={t} intensity={lerp(1.0, 0.45, drift)} />
			{streaks.map((s) => {
				const z = ((s.z0 + t * s.speed * 2.5 + 18) % 28) - 18;
				return (
					<mesh key={s.id} position={[s.x, s.y, z]}>
						<boxGeometry args={[0.016, 0.016, s.len]} />
						<meshBasicMaterial color={s.id % 3 === 0 ? '#7CD4FF' : '#D8E8FF'} transparent opacity={0.34} />
					</mesh>
				);
			})}
			{/* Dramatic 3/4 terminator lighting: glowing blue sunlit limb + vivid amber city clusters on night hemisphere */}
			<DetailedEarth
				position={[0.12, -0.32, 0]}
				radius={1.34}
				rotY={t * 0.22 + 2.8}
				sunDir={[-0.85, 0.48, 0.42]}
				sunStrength={lerp(0.75, 0.30, drift)}
				frostAmount={lerp(0.14, 0.38, drift)}
				cityStrength={lerp(1.45, 2.0, drift)}
				atmoColor="#4FC3FF"
			/>
		</>
	);
};

/** S004: Thermal Earth GLSL shader (ZERO UV seam!) with smooth Fresnel heat corona. */
const ThermalEarthScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const tex = useMemo(() => getEarthTextures(), []);
	const freeze = easeInOut(smoothstep(0.06, 0.96, p));
	const uniforms = useMemo(
		() => ({
			uThermal: {value: tex.thermal},
			uFreeze: {value: freeze},
			uTime: {value: t},
		}),
		[tex]
	);
	uniforms.uFreeze.value = freeze;
	uniforms.uTime.value = t;

	const vert = `
		varying vec2 vUv;
		varying vec3 vNorm;
		varying vec3 vView;
		void main() {
			vUv = uv;
			vec4 wp = modelMatrix * vec4(position, 1.0);
			vNorm = normalize(mat3(modelMatrix) * normal);
			vView = cameraPosition - wp.xyz;
			gl_Position = projectionMatrix * viewMatrix * wp;
		}
	`;
	const frag = `
		uniform sampler2D uThermal;
		uniform float uFreeze;
		uniform float uTime;
		varying vec2 vUv;
		varying vec3 vNorm;
		varying vec3 vView;
		void main() {
			vec3 info = texture2D(uThermal, vUv).rgb;
			float baseHeat = info.r;
			float land = info.g;
			float polar = abs(vUv.y - 0.5) * 2.0;
			// Exact integer multiple of 2*PI eliminates the longitude wrap seam completely!
			float wave = sin(vUv.x * 6.2831853 * 4.0 + uTime * 1.4) * 0.032;
			float localTemp = clamp(baseHeat - uFreeze * (0.70 + polar * 0.44) + wave, 0.0, 1.0);

			vec3 icyDeep = vec3(0.05, 0.22, 0.52);
			vec3 icyMid = vec3(0.20, 0.68, 0.94);
			vec3 icyBright = vec3(0.82, 0.96, 1.0);
			vec3 warmAmber = vec3(0.98, 0.62, 0.16);
			vec3 hotOrange = vec3(1.0, 0.30, 0.06);
			vec3 hotYellow = vec3(1.0, 0.90, 0.44);

			vec3 col = mix(icyDeep, icyMid, smoothstep(0.0, 0.28, localTemp));
			col = mix(col, warmAmber, smoothstep(0.28, 0.54, localTemp));
			col = mix(col, hotOrange, smoothstep(0.54, 0.78, localTemp));
			col = mix(col, hotYellow, smoothstep(0.78, 1.0, localTemp));
			col = mix(col, icyBright, smoothstep(0.18, 0.0, localTemp) * land * 0.62);

			float contour = smoothstep(0.93, 0.98, abs(sin(localTemp * 26.0)));
			col += vec3(0.9, 0.96, 1.0) * contour * 0.14;

			float rim = pow(1.0 - max(dot(normalize(vNorm), normalize(vView)), 0.0), 2.8);
			vec3 rimCol = mix(vec3(1.0, 0.46, 0.14), vec3(0.35, 0.85, 1.0), uFreeze);
			gl_FragColor = vec4(col * (0.78 + 0.34 * land) + rimCol * rim * 0.95, 1.0);
		}
	`;

	const coronaUniforms = useMemo(
		() => ({uColor: {value: new THREE.Color('#FF7624')}, uOpacity: {value: 0.7}}),
		[]
	);
	coronaUniforms.uColor.value.set(freeze > 0.58 ? '#5BC4FF' : '#FF7624');
	coronaUniforms.uOpacity.value = 0.72 + 0.15 * Math.sin(t * 2.2);

	const coronaFrag = `
		uniform vec3 uColor;
		uniform float uOpacity;
		varying vec3 vNorm;
		varying vec3 vView;
		void main() {
			// Seamless BackSide halo — zero hard edge ring!
			float glow = pow(clamp(-dot(normalize(vNorm), normalize(vView)), 0.0, 1.0), 4.0);
			gl_FragColor = vec4(uColor, glow * uOpacity);
		}
	`;

	return (
		<>
			<CameraDriver pos={[lerp(0.6, 0.18, easeInOut(p)), lerp(0.65, 0.1, easeInOut(p)), lerp(7.1, 4.9, easeInOut(p))]} look={[0, 0.02, 0]} fov={50} />
			<SpaceBackdrop t={t} nebulaOpacity={0.92} />
			<mesh rotation={[0.20, t * 0.32 + 2.35, 0.08]}>
				<sphereGeometry args={[1.45, 56, 40]} />
				<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} />
			</mesh>
			{/* Smooth Fresnel radiating thermal halo — seamless fade to zero! */}
			<mesh scale={1.26 + 0.04 * Math.sin(t * 2.4)}>
				<sphereGeometry args={[1.45, 40, 28]} />
				<shaderMaterial
					uniforms={coronaUniforms}
					vertexShader={vert}
					fragmentShader={coronaFrag}
					transparent
					depthWrite={false}
					blending={THREE.AdditiveBlending}
					side={THREE.BackSide}
				/>
			</mesh>
		</>
	);
};

/** S005: Cinematic Ocean Cutaway — translucent deep gradient water, soft caustics, organic ice floes. */
const OceanFreezeCutawayScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const iceTex = useMemo(() => getIceTexture(), []);
	const rockTex = useMemo(() => getRockTexture(), []);
	const oceanGrad = useMemo(() => getOceanGradientTexture(), []);
	const rayTex = useMemo(() => getRayTexture(), []);
	const starTex = useMemo(() => getStarTexture(), []);
	const freeze = easeInOut(smoothstep(0.0, 0.95, p));

	const snow = useMemo(() => {
		const rand = mulberry32(6605);
		return Array.from({length: 120}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 7.6,
			y0: 1.0 + rand() * 5.2,
			z: (rand() - 0.5) * 7.6,
			s: 0.06 + rand() * 0.08,
			v: 0.45 + rand() * 0.85,
		}));
	}, []);
	const iceThickness = lerp(0.14, 0.72, freeze);
	const plates = useMemo(() => {
		const rand = mulberry32(6606);
		return Array.from({length: 12}, (_, i) => ({
			id: i,
			x: -1.6 + (i % 4) * 1.06 + (rand() - 0.5) * 0.28,
			z: -1.5 + Math.floor(i / 4) * 1.25 + (rand() - 0.5) * 0.28,
			r: 0.52 + rand() * 0.34,
			rot: rand() * TWO_PI,
			delay: rand() * 0.52,
		}));
	}, []);

	return (
		<>
			<CameraDriver pos={[lerp(4.4, 3.3, easeInOut(p)), lerp(2.8, 1.35, easeInOut(p)), lerp(7.0, 5.8, easeInOut(p))]} look={[0, -0.35, 0]} fov={50} />
			<SpaceBackdrop t={t} nebulaOpacity={0.85} />
			<ambientLight intensity={0.48} color="#6BA8E5" />
			<directionalLight position={[4, 7, 5]} intensity={1.7} color="#D8F2FF" castShadow shadow-bias={-0.002} />
			<pointLight position={[0, -1.6, 2.5]} intensity={16} color="#1CA4CC" />
			<pointLight position={[-3.5, 2.5, -2.5]} intensity={12} color="#72C6FF" />

			{/* Rocky seabed floor */}
			<mesh position={[0, -2.18, 0]}>
				<boxGeometry args={[4.3, 0.65, 4.3]} />
				<meshStandardMaterial map={rockTex} color="#1E2836" roughness={0.92} metalness={0.08} />
			</mesh>
			{/* Deep pelagic gradient liquid ocean volume */}
			<mesh position={[0, -0.45, 0]}>
				<boxGeometry args={[4.24, 2.85, 4.24]} />
				<meshStandardMaterial map={oceanGrad} color="#58C4F0" roughness={0.18} metalness={0.08} transparent opacity={0.84} emissive="#0A3A60" emissiveIntensity={0.42} />
			</mesh>
			{/* Soft feathered volumetric caustic light curtains cleanly in front of ocean/ice face */}
			{[-1.3, -0.45, 0.45, 1.3].map((x, idx) => (
				<mesh key={x} position={[x + Math.sin(t * 0.8 + idx) * 0.14, -0.4, 2.20]} rotation={[0, 0, -0.06 + idx * 0.04]}>
					<planeGeometry args={[0.85, 2.5]} />
					<meshBasicMaterial map={rayTex} color="#68DEFF" transparent opacity={0.28 + 0.08 * Math.sin(t * 1.9 + idx)} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			))}
			{/* Rising micro-bubbles */}
			{Array.from({length: 28}, (_, i) => {
				const bx = Math.sin(i * 2.1) * 1.55;
				const bz = Math.cos(i * 1.7) * 1.55;
				const by = -1.6 + ((t * (0.45 + (i % 5) * 0.1) + i * 0.27) % 2.3);
				return (
					<sprite key={i} position={[bx, by, bz]} scale={[0.14, 0.14, 1]}>
						<spriteMaterial map={starTex} color="#A6EEFF" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} />
					</sprite>
				);
			})}
			{/* Expanding crystalline surface ice slab (no self-shadow grid acne) */}
			<mesh position={[0, 0.98 - iceThickness * 0.34, 0]}>
				<boxGeometry args={[4.3, iceThickness, 4.3]} />
				<meshStandardMaterial
					map={iceTex}
					color="#BCEEFF"
					roughness={0.26}
					metalness={0.18}
					emissive="#2B86B8"
					emissiveIntensity={0.32}
					transparent
					opacity={0.94}
				/>
			</mesh>
			{/* Organic polygonal fractured ice floes spreading inward */}
			{plates.map((pl) => {
				const grow = smoothstep(pl.delay, pl.delay + 0.42, freeze);
				return grow > 0.02 ? (
					<mesh key={pl.id} position={[pl.x, 1.12 + grow * 0.05, pl.z]} rotation={[0, pl.rot, 0]} scale={[grow, grow, grow]}>
						<cylinderGeometry args={[pl.r, pl.r * 1.08, 0.18, 6]} />
						<meshStandardMaterial map={iceTex} color="#DCF7FF" roughness={0.24} metalness={0.22} emissive="#4CBCE8" emissiveIntensity={0.2} flatShading />
					</mesh>
				) : null;
			})}
			{/* Soft blowing snow sprites */}
			{snow.map((fl) => {
				const y = 0.7 + ((fl.y0 - t * fl.v * 1.15 + 6) % 5.6);
				return (
					<sprite key={fl.id} position={[fl.x + Math.sin(t + fl.id) * 0.2, y, fl.z]} scale={[fl.s, fl.s, 1]}>
						<spriteMaterial map={starTex} color="#E6F8FF" transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} />
					</sprite>
				);
			})}
		</>
	);
};

/** S006: Vertical dive beneath glowing crystalline ice shelf into deep insulated pelagic blue. */
const UnderIceDescentScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const iceTex = useMemo(() => getIceTexture(), []);
	const oceanGrad = useMemo(() => getOceanGradientTexture(), []);
	const rayTex = useMemo(() => getRayTexture(), []);
	const starTex = useMemo(() => getStarTexture(), []);
	const dive = easeInOut(p);
	const camY = lerp(1.2, -2.6, dive);
	const snow = useMemo(() => {
		const rand = mulberry32(7706);
		return Array.from({length: 130}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 9.5,
			y: -7.5 + rand() * 8.2,
			z: (rand() - 0.5) * 7.5,
			s: 0.06 + rand() * 0.09,
		}));
	}, []);
	const shafts = [-2.4, -0.8, 0.85, 2.35];

	return (
		<>
			<CameraDriver pos={[Math.sin(t * 0.35) * 0.26, camY, 5.6]} look={[0, lerp(0.15, -2.2, dive), -1.8]} fov={56} />
			<fog attach="fog" args={['#05243E', 3.5, 16.5]} />
			<ambientLight intensity={0.48} color="#5EC2EC" />
			<directionalLight position={[0, 8, 2]} intensity={1.45} color="#B8EEFF" />
			<pointLight position={[0, 0.6, 0.8]} intensity={14} color="#6CE0FF" />
			<pointLight position={[0, -5.0, -1]} intensity={14} color="#106A96" />

			{/* Seamless deep ocean vertical gradient dome — zero sharp horizon! */}
			<mesh>
				<sphereGeometry args={[28, 28, 20]} />
				<meshBasicMaterial map={oceanGrad} side={THREE.BackSide} />
			</mesh>

			{/* Wide sea-ice ceiling dissolving smoothly into pelagic fog */}
			<mesh position={[0, 1.48, -3.5]} rotation={[0.05, 0, 0]}>
				<boxGeometry args={[32, 1.45, 28]} />
				<meshStandardMaterial map={iceTex} color="#9CE2FF" emissive="#2B8EC0" emissiveIntensity={0.45} roughness={0.28} metalness={0.14} />
			</mesh>
			{Array.from({length: 22}, (_, i) => {
				const rx = (i % 6 - 2.5) * 1.55 + Math.sin(i * 3.1) * 0.35;
				const rz = -3.8 + Math.floor(i / 6) * 2.0;
				const len = 0.85 + (i % 4) * 0.42;
				return (
					<mesh key={i} position={[rx, 0.82 - len * 0.45, rz]} rotation={[Math.PI, i * 0.9, 0]}>
						<coneGeometry args={[0.42 + (i % 3) * 0.14, len, 6]} />
						<meshStandardMaterial map={iceTex} color="#B8ECFF" emissive="#2B92C8" emissiveIntensity={0.48} roughness={0.2} metalness={0.15} flatShading />
					</mesh>
				);
			})}
			{/* Soft feathered volumetric god-ray beam planes slanting down into liquid abyss */}
			{shafts.map((sx, idx) => (
				<mesh key={sx} position={[sx + Math.sin(t * 0.4 + idx) * 0.18, -2.1, -1.2 + (idx % 2) * 1.0]} rotation={[0, 0, -0.14 + idx * 0.07]}>
					<planeGeometry args={[2.1, 7.2]} />
					<meshBasicMaterial map={rayTex} color="#68DEFF" transparent opacity={0.24} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
				</mesh>
			))}
			{/* Drifting soft marine snow particles */}
			{snow.map((fl) => (
				<sprite key={fl.id} position={[fl.x + Math.sin(t * 0.7 + fl.id) * 0.18, fl.y + Math.cos(t * 0.4 + fl.id) * 0.12, fl.z]} scale={[fl.s, fl.s, 1]}>
					<spriteMaterial map={starTex} color={fl.id % 4 === 0 ? '#FFD080' : '#96E8FF'} transparent opacity={0.68} blending={THREE.AdditiveBlending} depthWrite={false} />
				</sprite>
			))}
		</>
	);
};

/** S007: Abyssal hydrothermal chimneys (Sculta GLB) + soft billowing plumes + sinuous extremophiles! */
const GeothermalVentsScene: React.FC<{t: number; p: number; gltf: GLTF | null}> = ({t, p, gltf}) => {
	const rockTex = useMemo(() => getRockTexture(), []);
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const oceanGrad = useMemo(() => getOceanGradientTexture(), []);
	const drift = easeInOut(p);

	const ventCopies = useMemo(() => {
		if (!gltf) return null;
		const makeClone = () => {
			const c = gltf.scene.clone(true);
			c.traverse((o) => {
				const m = o as THREE.Mesh;
				if (m.isMesh) {
					m.castShadow = true;
					m.receiveShadow = true;
					const srcMats = Array.isArray(m.material) ? m.material : [m.material];
					const clonedMats = srcMats.map((mat) => {
						const sm = (mat as THREE.MeshStandardMaterial).clone();
						if (sm?.isMeshStandardMaterial) {
							if (sm.name?.includes('magma')) {
								sm.emissive.set('#FF7A1C');
								sm.emissiveIntensity = 3.0;
							} else {
								sm.color.multiplyScalar(1.3);
								sm.roughness = 0.82;
							}
						}
						return sm;
					});
					m.material = Array.isArray(m.material) ? clonedMats : clonedMats[0];
				}
			});
			return c;
		};
		return [makeClone(), makeClone(), makeClone()];
	}, [gltf]);

	const flagellumGeo = useMemo(() => {
		const pts = [
			new THREE.Vector3(-0.05, 0, 0),
			new THREE.Vector3(-0.14, 0.025, 0.01),
			new THREE.Vector3(-0.23, -0.022, -0.01),
			new THREE.Vector3(-0.32, 0.018, 0.01),
			new THREE.Vector3(-0.40, -0.012, 0),
		];
		return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0085, 6, false);
	}, []);

	const embers = useMemo(() => {
		const rand = mulberry32(8807);
		return Array.from({length: 110}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 1.4,
			z: (rand() - 0.5) * 1.2,
			h: rand() * 5.0,
			r: 0.25 + rand() * 0.45,
			speed: 0.65 + rand() * 1.0,
			cluster: i % 3,
		}));
	}, []);

	const microbes = useMemo(() => {
		const rand = mulberry32(8809);
		return Array.from({length: 11}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 3.8,
			y: 0.2 + rand() * 2.8,
			z: -0.6 + rand() * 1.8,
			s: 0.048 + rand() * 0.036,
			phase: rand() * TWO_PI,
			gold: rand() > 0.5,
		}));
	}, []);

	const ventAnchors: Array<{pos: [number, number, number]; scale: number; rotY: number; throatY: number}> = [
		{pos: [0.0, -1.75, -0.3], scale: 0.96, rotY: 0.25, throatY: 1.48},
		{pos: [-1.7, -1.75, -1.6], scale: 0.76, rotY: 1.6, throatY: 0.85},
		{pos: [1.7, -1.75, -1.75], scale: 0.72, rotY: -1.1, throatY: 0.75},
	];

	return (
		<>
			<CameraDriver
				pos={[lerp(-1.0, 0.75, drift), lerp(0.9, 0.55, drift), lerp(7.0, 5.4, drift)]}
				look={[0, lerp(0.15, 0.45, drift), -0.4]}
				fov={52}
			/>
			<fog attach="fog" args={['#061420', 6, 22]} />
			<ambientLight intensity={0.62} color="#3B7EA8" />
			<directionalLight position={[-3, 7, 5]} intensity={1.75} color="#78D4FF" />
			<directionalLight position={[4, 3, 2]} intensity={0.65} color="#FF9642" />
			<pointLight position={[0, 1.8, 1.2]} intensity={30} color="#FF7A24" />
			<pointLight position={[-1.7, 0.9, -0.4]} intensity={18} color="#FF6818" />
			<pointLight position={[1.7, 0.8, -0.6]} intensity={16} color="#FF5A14" />

			{/* Deep pelagic blue-black water dome */}
			<mesh>
				<sphereGeometry args={[28, 24, 16]} />
				<meshBasicMaterial map={oceanGrad} color="#2B6486" side={THREE.BackSide} />
			</mesh>

			{/* Dark abyssal seabed */}
			<mesh position={[0, -1.75, -1.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[26, 26]} />
				<meshStandardMaterial map={rockTex} color="#343F4E" roughness={0.92} metalness={0.14} />
			</mesh>
			{/* Soft radiant lava pools around vent bases (no sharp intersecting ribbons!) */}
			{ventAnchors.map((v, idx) => (
				<mesh key={`lp-${idx}`} position={[v.pos[0], -1.73, v.pos[2] + 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
					<planeGeometry args={[3.4, 3.4]} />
					<meshBasicMaterial map={glowTex} color="#FF5A14" transparent opacity={0.48 + 0.12 * Math.sin(t * 2.4 + idx)} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			))}

			{/* Sculta hydrothermal chimney models */}
			{ventCopies
				? ventCopies.map((sceneObj, idx) => (
						<group key={`vent-${idx}`} position={ventAnchors[idx].pos} scale={ventAnchors[idx].scale} rotation={[0, ventAnchors[idx].rotY, 0]}>
							<primitive object={sceneObj} />
						</group>
				  ))
				: null}

			{/* Soft billowing glowing mineral smoke plume sprites & sparks */}
			{ventAnchors.map((v, idx) => (
				<sprite key={`vp-${idx}`} position={[v.pos[0], v.throatY, v.pos[2]]} scale={[2.1, 2.1, 1]}>
					<spriteMaterial map={glowTex} color="#FF7A20" transparent opacity={0.68 + 0.14 * Math.sin(t * 3.8 + idx)} blending={THREE.AdditiveBlending} depthWrite={false} />
				</sprite>
			))}
			{embers.map((e) => {
				const a = ventAnchors[e.cluster];
				const cycle = ((t * e.speed * 0.4 + e.h / 5.0) % 1 + 1) % 1;
				const spread = 0.2 + cycle * 1.15;
				const x = a.pos[0] + e.x * spread * 0.5 + Math.sin(t * 1.5 + e.id) * 0.12;
				const y = a.throatY + cycle * 4.2;
				const z = a.pos[2] + e.z * spread * 0.45;
				const isSpark = e.id % 3 === 0;
				const sz = isSpark ? 0.14 * (1 - cycle * 0.5) : e.r * (1.2 + cycle * 2.4);
				return (
					<sprite key={e.id} position={[x, y, z]} scale={[sz, sz, 1]}>
						<spriteMaterial
							map={glowTex}
							color={isSpark ? '#FFC264' : '#FF5A1A'}
							transparent
							opacity={(1 - cycle) * (isSpark ? 0.88 : 0.20)}
							blending={THREE.AdditiveBlending}
							depthWrite={false}
						/>
					</sprite>
				);
			})}

			{/* Delicate bioluminescent extremophiles drifting along rising thermal currents */}
			{microbes.map((m) => {
				const mx = m.x + Math.sin(t * 0.85 + m.phase) * 0.30;
				const my = m.y + Math.cos(t * 0.62 + m.phase * 1.3) * 0.18;
				const mz = m.z + Math.sin(t * 0.5 + m.phase) * 0.22;
				const col = m.gold ? '#FFD46C' : '#3EF2DC';
				const heading = Math.PI * 0.35 + (m.id % 5) * 0.36;
				return (
					<group key={m.id} position={[mx, my, mz]} rotation={[0.14, (m.id % 3 - 1) * 0.4, heading + Math.sin(t * 0.8 + m.phase) * 0.22]}>
						<mesh scale={[1.45, 0.62, 0.62]}>
							<sphereGeometry args={[m.s * 0.85, 14, 10]} />
							<meshStandardMaterial color={col} emissive={col} emissiveIntensity={1.6} transparent opacity={0.76} roughness={0.22} />
						</mesh>
						<mesh geometry={flagellumGeo} scale={(m.s * 0.8) / 0.065} rotation={[Math.sin(t * 6.5 + m.phase) * 0.18, 0, Math.cos(t * 6.5 + m.phase) * 0.14]}>
							<meshBasicMaterial color={col} transparent opacity={0.58} />
						</mesh>
						<sprite scale={[m.s * 5.2, m.s * 5.2, 1]}>
							<spriteMaterial map={glowTex} color={col} transparent opacity={0.38} blending={THREE.AdditiveBlending} depthWrite={false} />
						</sprite>
					</group>
				);
			})}
		</>
	);
};

/** S008: Haunting frozen twilight landscape — faceted evergreen forests & frosted soil rows under aurora sky. */
const FrozenSurfaceScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const iceTex = useMemo(() => getIceTexture(), []);
	const rockTex = useMemo(() => getRockTexture(), []);
	const starTex = useMemo(() => getStarTexture(), []);
	const rayTex = useMemo(() => getRayTexture(), []);
	const frost = easeInOut(p);

	const trees = useMemo(() => {
		const rand = mulberry32(9908);
		return Array.from({length: 34}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 9.0,
			z: -1.6 - rand() * 8.2,
			h: 1.05 + rand() * 1.45,
			r: 0.34 + rand() * 0.24,
			rot: rand() * TWO_PI,
		}));
	}, []);
	const snow = useMemo(() => {
		const rand = mulberry32(9909);
		return Array.from({length: 130}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * 9,
			y0: rand() * 6.5,
			z: -4 + rand() * 9,
			v: 1.2 + rand() * 1.6,
			s: 0.05 + rand() * 0.08,
		}));
	}, []);

	return (
		<>
			<CameraDriver pos={[lerp(-1.1, 0.38, frost), lerp(1.75, 1.22, frost), lerp(6.8, 5.4, frost)]} look={[0, 0.72, -3.2]} fov={52} />
			<SpaceBackdrop t={t} nebulaOpacity={0.96} />
			<fog attach="fog" args={['#0B1C34', 6, 22]} />
			<ambientLight intensity={0.46} color="#7CBCE8" />
			<directionalLight position={[-4, 6, 4]} intensity={1.3} color="#A6DFFF" />
			<pointLight position={[0, 0.9, 1.5]} intensity={10} color="#52B6EE" />

			{/* Matte subtle aurora ribbons sweeping softly across upper twilight sky */}
			{[-1.5, 0.3, 1.9].map((ax, idx) => (
				<mesh key={ax} position={[ax + Math.sin(t * 0.35 + idx) * 0.3, 3.0, -5.8]} rotation={[0, 0.12, 0.28 - idx * 0.14]}>
					<planeGeometry args={[5.4, 6.2]} />
					<meshBasicMaterial map={rayTex} color={idx === 1 ? '#3CD6B8' : '#42A8E8'} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
				</mesh>
			))}

			{/* Matte dark soil shifting cleanly to frosted crust */}
			<mesh position={[0, 0, -2.5]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[28, 28]} />
				<meshStandardMaterial
					map={frost > 0.35 ? iceTex : rockTex}
					color={frost > 0.45 ? '#5E92B4' : '#25313C'}
					roughness={lerp(0.95, 0.72, frost)}
					metalness={0.04}
					emissive="#0C2438"
					emissiveIntensity={0.08 + frost * 0.12}
				/>
			</mesh>
			{/* Wide low matte snow-dusted soil mounds (replaces glossy dark tubes!) */}
			{[-2.4, -1.55, -0.78, 0, 0.78, 1.55, 2.4].map((fx, i) => (
				<mesh key={i} position={[fx, 0.02, 1.35]} rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1.0, 0.26]}>
					<cylinderGeometry args={[0.17, 0.23, 5.2, 10]} />
					<meshStandardMaterial color={frost > 0.4 ? '#587E98' : '#303940'} roughness={0.96} metalness={0.0} />
				</mesh>
			))}
			{/* Creeping glowing frost wave edge sweeping across farm & forest */}
			<mesh position={[0, 0.11, lerp(5.2, -5.8, frost)]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[18, 1.4]} />
				<meshBasicMaterial map={rayTex} color="#9AEBFF" transparent opacity={0.36} blending={THREE.AdditiveBlending} depthWrite={false} />
			</mesh>
			{/* 3-tier faceted pine silhouettes turning icy evergreen */}
			{trees.map((tr) => (
				<group key={tr.id} position={[tr.x, 0, tr.z]} rotation={[0, tr.rot, 0]}>
					<mesh position={[0, tr.h * 0.16, 0]}>
						<cylinderGeometry args={[0.05, 0.085, tr.h * 0.36, 6]} />
						<meshStandardMaterial color="#1F242C" roughness={0.94} />
					</mesh>
					<mesh position={[0, tr.h * 0.48, 0]}>
						<coneGeometry args={[tr.r, tr.h * 0.62, 6]} />
						<meshStandardMaterial color={frost > 0.35 ? '#468AB4' : '#183A30'} roughness={0.72} flatShading />
					</mesh>
					<mesh position={[0, tr.h * 0.78, 0]}>
						<coneGeometry args={[tr.r * 0.76, tr.h * 0.54, 6]} />
						<meshStandardMaterial color={frost > 0.3 ? '#66AED4' : '#1E4C3E'} roughness={0.62} flatShading />
					</mesh>
					<mesh position={[0, tr.h * 1.04, 0]}>
						<coneGeometry args={[tr.r * 0.48, tr.h * 0.44, 6]} />
						<meshStandardMaterial color={frost > 0.25 ? '#9CD8F4' : '#265E4D'} roughness={0.45} flatShading />
					</mesh>
				</group>
			))}
			{/* Soft blizzard sprites */}
			{snow.map((s) => (
				<sprite key={s.id} position={[((s.x + t * 2.1) % 9) - 4.5, ((s.y0 - t * s.v + 6.5) % 6.5), s.z]} scale={[s.s, s.s, 1]}>
					<spriteMaterial map={starTex} color="#DCF6FF" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} />
				</sprite>
			))}
		</>
	);
};

/** S009: Surface-to-underground dive into brightly lit Sculta `habitat_dome.glb`! */
const UndergroundHabitatScene: React.FC<{t: number; p: number; gltf: GLTF | null}> = ({t, p, gltf}) => {
	const rockTex = useMemo(() => getRockTexture(), []);
	const iceTex = useMemo(() => getIceTexture(), []);
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const starTex = useMemo(() => getStarTexture(), []);
	const plunge = easeInOut(smoothstep(0.0, 0.62, p));
	const orbit = smoothstep(0.50, 1.0, p);

	const camY = lerp(5.0, -1.75, plunge);
	const camZ = lerp(8.8, 8.6, plunge);
	const camX = Math.sin(orbit * Math.PI * 0.42) * 1.45;
	const lookY = lerp(2.2, -2.85, plunge);

	const habitatScene = useMemo(() => {
		if (!gltf) return null;
		const c = gltf.scene.clone(true);
		c.traverse((o) => {
			const m = o as THREE.Mesh;
			if (m.isMesh) {
				m.castShadow = false;
				m.receiveShadow = false;
				const srcMats = Array.isArray(m.material) ? m.material : [m.material];
				const clonedMats = srcMats.map((mat) => {
					const sm = (mat as THREE.MeshStandardMaterial).clone();
					if (sm?.isMeshStandardMaterial) {
						if (sm.name?.includes('amber')) {
							sm.emissive.set('#FFA228');
							sm.emissiveIntensity = 2.4;
						} else if (sm.name?.includes('cyan')) {
							sm.emissive.set('#38DCFF');
							sm.emissiveIntensity = 2.3;
						} else if (sm.name?.includes('hydro')) {
							sm.emissive.set('#2EF0B8');
							sm.emissiveIntensity = 2.1;
						} else {
							sm.color.multiplyScalar(2.1);
						}
					}
					return sm;
				});
				m.material = Array.isArray(m.material) ? clonedMats : clonedMats[0];
			}
		});
		return c;
	}, [gltf]);

	return (
		<>
			<CameraDriver pos={[camX, camY, camZ]} look={[0, lookY, -0.3]} fov={54} />
			<fog attach="fog" args={['#0B101A', 8, 28]} />
			<ambientLight intensity={0.82} color="#7DA8DC" />
			<directionalLight position={[4, 7, 6]} intensity={2.0} color="#E6F0FF" castShadow />
			<pointLight position={[0, -0.6, 3.2]} intensity={42} color="#FFB654" />
			<pointLight position={[0, -4.4, 0.2]} intensity={32} color="#FF6418" />
			<pointLight position={[-2.6, -2.0, 1.4]} intensity={26} color="#40ECC0" />

			{/* Top frozen crust visible at dive start */}
			<mesh position={[0, 3.8, -0.6]}>
				<boxGeometry args={[12, 0.7, 10]} />
				<meshStandardMaterial map={iceTex} color="#B2E8FF" roughness={0.28} emissive="#2274A8" emissiveIntensity={0.42} />
			</mesh>
			{/* Cavern back rock strata wall */}
			<mesh position={[0, -1.0, -3.8]}>
				<boxGeometry args={[15, 11.5, 1.2]} />
				<meshStandardMaterial map={rockTex} color="#343D4D" roughness={0.9} metalness={0.12} />
			</mesh>
			{/* Cavern floor + side framing buttresses */}
			<mesh position={[0, -3.92, -0.2]} receiveShadow>
				<boxGeometry args={[15, 0.6, 10]} />
				<meshStandardMaterial map={rockTex} color="#28303E" roughness={0.92} />
			</mesh>
			{[-4.4, 4.4].map((sx, idx) => (
				<mesh key={sx} position={[sx, -1.2, -0.6]} rotation={[0, idx === 0 ? 0.18 : -0.18, 0]}>
					<boxGeometry args={[2.2, 9.6, 5.2]} />
					<meshStandardMaterial map={rockTex} color="#28303E" roughness={0.92} />
				</mesh>
			))}

			{/* Recessed radiant geothermal floor glow under foundation (no vertical toothpicks!) */}
			<mesh position={[0, -3.6, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[6.8, 5.8]} />
				<meshBasicMaterial map={glowTex} color="#FF6818" transparent opacity={0.58 + 0.12 * Math.sin(t * 2.4)} blending={THREE.AdditiveBlending} depthWrite={false} />
			</mesh>

			{/* Sculta Underground Research Habitat Dome */}
			{habitatScene ? (
				<group key="hab-dome" position={[0, -3.62, -0.2]} scale={0.78} rotation={[0, -0.32 + orbit * 0.36, 0]}>
					<primitive object={habitatScene} />
				</group>
			) : null}

			{/* Overhead rotating holographic cooling ring */}
			<mesh position={[0, -0.85, -0.2]} rotation={[Math.PI / 2, 0, t * 0.55]}>
				<ringGeometry args={[1.95, 2.05, 48]} />
				<meshBasicMaterial color="#4EE6C8" transparent opacity={0.48} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
			</mesh>
			{/* Rising warm atmospheric steam/dust sprites */}
			{Array.from({length: 36}, (_, i) => {
				const x = Math.sin(i * 3.3) * 2.9;
				const z = -1.6 + (i % 6) * 0.65;
				const y = -3.4 + ((t * 0.45 + i * 0.3) % 4.5);
				return (
					<sprite key={i} position={[x, y, z]} scale={[0.10, 0.10, 1]}>
						<spriteMaterial map={starTex} color={i % 2 === 0 ? '#FFD080' : '#6CEAD0'} transparent opacity={0.62} blending={THREE.AdditiveBlending} depthWrite={false} />
					</sprite>
				);
			})}
		</>
	);
};

/** S010: Zoom-out -> Archive fragment rings & tectonic globe -> volcanic orange eruption loop! */
const ArchiveEruptionLoopScene: React.FC<{t: number; p: number}> = ({t, p}) => {
	const glowTex = useMemo(() => getGlowSpriteTexture(), []);
	const rockTex = useMemo(() => getRockTexture(), []);
	const rayTex = useMemo(() => getRayTexture(), []);

	const zoomOut = smoothstep(0.0, 0.34, p);
	const archiveIn = smoothstep(0.28, 0.46, p) * (1 - smoothstep(0.62, 0.72, p));
	const erupt = smoothstep(0.56, 1.0, p);
	const orangeWash = smoothstep(0.76, 1.0, p);

	// Build rugged displaced volcanic caldera cone geometry (NO flat triangle!)
	const calderaGeo = useMemo(() => {
		const g = new THREE.CylinderGeometry(0.65, 3.6, 3.2, 28, 8, false);
		const pos = g.attributes.position as THREE.BufferAttribute;
		const rand = mulberry32(4410);
		for (let i = 0; i < pos.count; i++) {
			const y = pos.getY(i);
			const x = pos.getX(i);
			const z = pos.getZ(i);
			const r = Math.hypot(x, z);
			if (r > 0.15) {
				const ridge = Math.sin(Math.atan2(z, x) * 7.0) * 0.18 + (rand() - 0.5) * 0.16;
				const k = 1 + ridge * smoothstep(-1.6, 1.6, -y);
				pos.setX(i, x * k);
				pos.setZ(i, z * k);
			}
		}
		g.computeVertexNormals();
		return g;
	}, []);

	const embers = useMemo(() => {
		const rand = mulberry32(1010);
		return Array.from({length: 130}, (_, i) => ({
			id: i,
			ang: rand() * TWO_PI,
			spd: 0.65 + rand() * 1.4,
			spread: 0.35 + rand() * 3.1,
			sz: 0.14 + rand() * 0.32,
			ph: rand(),
		}));
	}, []);

	return (
		<>
			<CameraDriver pos={[0, lerp(0.15, 0.0, zoomOut), lerp(5.4, 12.2, zoomOut) - erupt * 6.4]} look={[0, 0, 0]} fov={52} />
			<SpaceBackdrop t={t} nebulaOpacity={1 - orangeWash * 0.78} />
			<ambientLight intensity={0.42 + erupt * 0.65} color="#FF9250" />
			<pointLight position={[0, 1.2, 1.8]} intensity={35 * erupt} color="#FF6B18" />

			{/* Act 1: Rogue Earth zooming out to tiny glowing orange ember dot */}
			{p < 0.44 ? (
				<DetailedEarth
					position={[0, 0, 0]}
					radius={lerp(1.42, 0.08, zoomOut)}
					rotY={t * 0.45}
					sunDir={[-0.6, 0.65, 0.55]}
					sunStrength={0.42}
					frostAmount={0.72}
					cityStrength={1.3 - zoomOut * 0.8}
					atmoColor={zoomOut > 0.62 ? '#FF9238' : '#58C4FF'}
				/>
			) : null}

			{/* Glowing center transition seed dot */}
			<sprite position={[0, 0, 0]} scale={[lerp(0.5, 4.4, smoothstep(0.28, 0.66, p)), lerp(0.5, 4.4, smoothstep(0.28, 0.66, p)), 1]}>
				<spriteMaterial map={glowTex} color="#FF8826" transparent opacity={smoothstep(0.22, 0.36, p) * 0.92} blending={THREE.AdditiveBlending} depthWrite={false} />
			</sprite>

			{/* Act 2: Archive geometric reticle rings & hotspot globe */}
			{archiveIn > 0.01 ? (
				<group>
					<DetailedEarth
						position={[0, 0, 0]}
						radius={1.12 * (0.65 + 0.35 * archiveIn)}
						rotY={t * 0.85}
						sunDir={[0.6, 0.35, 1.0]}
						sunStrength={0.85}
						frostAmount={0.05}
						cityStrength={2.0}
						atmoColor="#FF9E3C"
					/>
					{/* Stylish tilted segmented Archive compass arcs */}
					{[1.55, 2.05, 2.55].map((r, i) => (
						<mesh key={r} rotation={[Math.PI * 0.38 - i * 0.14, t * (i % 2 === 0 ? 0.5 : -0.4), t * 0.28]}>
							<ringGeometry args={[r, r + (i === 1 ? 0.05 : 0.025), 64, 1, 0, i === 0 ? Math.PI * 1.4 : Math.PI * 1.75]} />
							<meshBasicMaterial color={i === 1 ? '#FF8F2E' : '#F4B544'} transparent opacity={archiveIn * (0.88 - i * 0.15)} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
						</mesh>
					))}
					{[
						[0.85, 0.35, 0.82],
						[-0.72, 0.52, 0.72],
						[0.25, -0.64, 0.9],
						[-0.48, -0.34, 0.98],
					].map(([hx, hy, hz], idx) => (
						<sprite key={idx} position={[hx, hy, hz]} scale={[0.52 + 0.18 * Math.sin(t * 6 + idx), 0.52 + 0.18 * Math.sin(t * 6 + idx), 1]}>
							<spriteMaterial map={glowTex} color="#FF5C14" transparent opacity={archiveIn} blending={THREE.AdditiveBlending} depthWrite={false} />
						</sprite>
					))}
				</group>
			) : null}

			{/* Act 3: Rugged displaced volcanic caldera + towering feathered fire/ash plume + glowing sparks! */}
			{erupt > 0.01 ? (
				<group position={[0, lerp(-2.5, -1.35, erupt), 0]}>
					<mesh geometry={calderaGeo} position={[0, -1.0, -0.5]} rotation={[0, Math.PI, 0]}>
						<meshStandardMaterial
							map={rockTex}
							bumpMap={rockTex}
							bumpScale={0.28}
							color="#321B14"
							roughness={0.92}
							emissive="#A82C06"
							emissiveMap={rockTex}
							emissiveIntensity={1.45 * erupt}
							flatShading
						/>
					</mesh>
					{/* Radiant caldera fire core + soft atmospheric lava glow */}
					<sprite position={[0, 0.72, -0.35]} scale={[4.4, 2.6, 1]}>
						<spriteMaterial map={glowTex} color="#FF8822" transparent opacity={clamp(erupt * 0.95, 0, 0.88)} blending={THREE.AdditiveBlending} depthWrite={false} />
					</sprite>
					<sprite position={[0, 0.84, -0.35]} scale={[2.5, 1.5, 1]}>
						<spriteMaterial map={glowTex} color="#FFE484" transparent opacity={clamp(erupt * 1.15, 0, 0.95)} blending={THREE.AdditiveBlending} depthWrite={false} />
					</sprite>
					{/* Towering incandescent eruption column */}
					<mesh position={[0, 2.8, -0.3]}>
						<planeGeometry args={[4.4 + erupt * 3.0, 6.8]} />
						<meshBasicMaterial map={rayTex} color="#FF6814" transparent opacity={clamp(erupt * 0.92, 0, 0.9)} blending={THREE.AdditiveBlending} depthWrite={false} />
					</mesh>
					{/* Finer surging ash & fiery ember cloud */}
					{embers.map((e) => {
						const k = ((erupt * 1.2 * e.spd + e.ph) % 1 + 1) % 1;
						const r = k * e.spread;
						const ex = Math.cos(e.ang) * r;
						const ez = Math.sin(e.ang) * r * 0.65;
						const ey = 0.65 + k * 5.4 - k * k * 0.9;
						const isCore = e.id % 3 === 0;
						const s = isCore ? e.sz * 1.05 : e.sz * (0.9 + k * 1.4);
						return (
							<sprite key={e.id} position={[ex, ey, ez]} scale={[s, s, 1]}>
								<spriteMaterial
									map={glowTex}
									color={isCore ? '#FFE894' : '#FF5E14'}
									transparent
									opacity={(1 - k * 0.45) * clamp(erupt * 1.4, 0, 0.95)}
									blending={THREE.AdditiveBlending}
									depthWrite={false}
								/>
							</sprite>
						);
					})}
				</group>
			) : null}

			{orangeWash > 0.01 ? (
				<mesh position={[0, 0, 3.2]}>
					<planeGeometry args={[14, 24]} />
					<meshBasicMaterial color="#FF6414" transparent opacity={orangeWash * 0.72} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			) : null}
		</>
	);
};

// ---------------- SLEEK MINIMAL 2D SCIENTIFIC OVERLAYS ----------------

const TempGradientRail: React.FC<{p: number; labelTop: string; labelBot: string; mode: 'dropping' | 'stratified'}> = ({
	p,
	labelTop,
	labelBot,
	mode,
}) => {
	const yPct = mode === 'dropping' ? lerp(8, 92, easeInOut(smoothstep(0.06, 0.94, p))) : lerp(14, 78, easeInOut(p));
	const pillStyle: React.CSSProperties = {
		fontFamily: FONT_FAMILY,
		fontSize: 22,
		fontWeight: 700,
		padding: '4px 10px',
		borderRadius: 8,
		background: 'rgba(4, 12, 24, 0.62)',
		textShadow: '0 2px 8px rgba(0,0,0,0.65)',
	};
	return (
		<div
			style={{
				position: 'absolute',
				right: 48,
				top: '28%',
				height: '44%',
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'flex-end',
				pointerEvents: 'none',
				opacity: smoothstep(0.0, 0.14, p),
			}}
		>
			<div style={{...pillStyle, color: mode === 'dropping' ? '#FFB864' : '#96E4FF', marginBottom: 10}}>{labelTop}</div>
			<div
				style={{
					position: 'relative',
					width: 14,
					flex: 1,
					borderRadius: 14,
					background:
						mode === 'dropping'
							? 'linear-gradient(180deg, #FF5C1A 0%, #F4B544 36%, #5AC8FA 74%, #1A4E94 100%)'
							: 'linear-gradient(180deg, #A8EAFF 0%, #3E9AD4 40%, #0C5682 100%)',
					boxShadow: '0 0 18px rgba(0,0,0,0.5)',
					border: '1px solid rgba(255,255,255,0.22)',
				}}
			>
				<div
					style={{
						position: 'absolute',
						left: -10,
						top: `${yPct}%`,
						width: 34,
						height: 6,
						borderRadius: 4,
						background: '#FFFFFF',
						boxShadow: '0 0 12px rgba(255,255,255,0.88)',
						transform: 'translateY(-50%)',
					}}
				/>
			</div>
			<div style={{...pillStyle, color: mode === 'dropping' ? '#7CD4FF' : '#FFB864', marginTop: 10}}>{labelBot}</div>
		</div>
	);
};

const OrbitalArcOverlay: React.FC<{p: number}> = ({p}) => (
	<svg
		viewBox="0 0 1080 1920"
		style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', opacity: 0.42 * (1 - p * 0.4)}}
	>
		<ellipse cx={390} cy={620} rx={520} ry={210} fill="none" stroke="#F4B544" strokeWidth="1.6" strokeDasharray="10 14" transform="rotate(-14 390 620)" />
		<path d="M 480 810 Q 670 960 910 1240" fill="none" stroke="#5BC4FF" strokeWidth="2.4" strokeDasharray="14 10" strokeDashoffset={-p * 320} />
	</svg>
);

export const CosmicScene3D: React.FC<CosmicScene3DProps> = (props) => {
	const {t, p, durationInFrames} = useShotTiming();
	const {width, height} = useVideoConfig();
	const mode: CosmicMode = props.sceneMode ?? props.scene?.mode ?? 'rogue_departure';
	const modelData = props.scene?.objects?.find((o) => o.model_data)?.model_data;
	// Parse embedded GLB in OUTER DOM component so Remotion blocks frame capture until ready!
	const loadedGltf = useGlbData(
		mode === 'geothermal_vents' || mode === 'underground_habitat' ? modelData : undefined
	);
	const orangeOverlay = mode === 'archive_eruption_loop' ? smoothstep(0.76, 1.0, p) : 0;

	return (
		<AbsoluteFill style={{backgroundColor: '#02050D', filter: 'contrast(1.06) saturate(1.08)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				shadows={mode === 'ocean_freeze_cutaway' || mode === 'underground_habitat'}
				camera={{position: [0, 0, 8], fov: 52, near: 0.1, far: 300}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<IblEnv intensity={mode === 'geothermal_vents' || mode === 'underground_habitat' ? 0.65 : 0.35} />
				{mode === 'rogue_departure' ? <RogueDepartureScene t={t} p={p} /> : null}
				{mode === 'deep_space_drift' ? <DeepSpaceDriftScene t={t} p={p} /> : null}
				{mode === 'thermal_earth' ? <ThermalEarthScene t={t} p={p} /> : null}
				{mode === 'ocean_freeze_cutaway' ? <OceanFreezeCutawayScene t={t} p={p} /> : null}
				{mode === 'under_ice_descent' ? <UnderIceDescentScene t={t} p={p} /> : null}
				{mode === 'geothermal_vents' ? <GeothermalVentsScene t={t} p={p} gltf={loadedGltf} /> : null}
				{mode === 'frozen_surface' ? <FrozenSurfaceScene t={t} p={p} /> : null}
				{mode === 'underground_habitat' ? <UndergroundHabitatScene t={t} p={p} gltf={loadedGltf} /> : null}
				{mode === 'archive_eruption_loop' ? <ArchiveEruptionLoopScene t={t} p={p} /> : null}
			</ThreeCanvas>

			{mode === 'rogue_departure' ? <OrbitalArcOverlay p={p} /> : null}
			{mode === 'thermal_earth' ? <TempGradientRail p={p} labelTop="+15°C" labelBot="-200°C" mode="dropping" /> : null}
			{mode === 'under_ice_descent' ? <TempGradientRail p={p} labelTop="-200°C" labelBot="+2°C" mode="stratified" /> : null}

			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.40) 100%)',
					pointerEvents: 'none',
				}}
			/>

			{orangeOverlay > 0.01 ? (
				<AbsoluteFill
					style={{
						background: `radial-gradient(circle at 50% 45%, rgba(255,190,72,${orangeOverlay * 0.92}) 0%, rgba(255,96,18,${orangeOverlay * 0.88}) 52%, rgba(165,36,8,${orangeOverlay * 0.86}) 100%)`,
						pointerEvents: 'none',
					}}
				/>
			) : null}

			<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} />
			<GrainOverlay opacity={0.045} />
		</AbsoluteFill>
	);
};
