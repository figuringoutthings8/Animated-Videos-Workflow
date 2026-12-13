import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {BackgroundGlow, Caption, GrainOverlay, ProgressLine} from '../components/Primitives';
import {FONT_FAMILY, FontLoader} from '../components/Fonts';

/**
 * ThreeShot — Blender-free 3D renderer composition.
 *
 * The entire scene is described declaratively in props.scene (see templates/three_scene.md).
 * Every animated value derives from useCurrentFrame(), so renders are deterministic and
 * frame-exact: the same manifest renders the same video on any machine, GPU or not.
 *
 * Model objects accept `model_file` (a project-relative GLB, e.g. built with Sculta).
 * The Python pipeline embeds it as `model_data` (base64 data URL) in the ephemeral
 * render props; `model_data` may also be provided directly for manual renders.
 */

export type Vec3 = [number, number, number];
export type AnimationSpec = {
	type?: 'none' | 'spin' | 'bob' | 'orbit' | 'pulse' | 'travel';
	axis?: 'x' | 'y' | 'z';
	/** Full turns over the whole shot (deterministic). Overrides `speed` when set. */
	turns?: number;
	/** Turns per second when `turns` is not set. Default 1. */
	speed?: number;
	/** Bob/orbit/pulse displacement amount in world units (default 0.2). */
	amplitude?: number;
	/** Orbit radius in world units; defaults to the object's initial distance from origin. */
	radius?: number;
	/** Travel: straight-line path with ease-in-out, frame-gated (e.g. a light pulse). */
	from?: Vec3;
	to?: Vec3;
	start_frame?: number;
	end_frame?: number;
};
export type ObjectSpec = {
	type?: 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'plane' | 'capsule' | 'octahedron' | 'model';
	/** Project-relative GLB path; the pipeline converts it to `model_data` before render. */
	model_file?: string;
	/** Base64 data URL of a GLB, injected by the pipeline (or set manually). */
	model_data?: string;
	position?: Vec3;
	rotation?: Vec3;
	/** Uniform number or [x,y,z]. Primitives are unit-sized before scaling. */
	scale?: number | Vec3;
	color?: string;
	metalness?: number;
	roughness?: number;
	wireframe?: boolean;
	opacity?: number;
	/** Self-illumination color (glowing accents such as dust motes). */
	emissive?: string;
	/** Emissive brightness, default 1. */
	emissive_intensity?: number;
	/** Frame at which the object disappears (inclusive visibility: frame < vanish_frame). */
	vanish_frame?: number;
	/** Frame at which the object appears (visible only from this frame on). */
	appear_frame?: number;
	animation?: AnimationSpec;
};
export type LightSpec = {
	type?: 'ambient' | 'directional' | 'point' | 'hemisphere';
	color?: string;
	intensity?: number;
	position?: Vec3;
	/** Hemisphere only: ground color. */
	ground_color?: string;
};
export type CameraSpec = {
	position?: Vec3;
	look_at?: Vec3;
	fov?: number;
	motion?: 'static' | 'orbit' | 'dolly' | 'pan' | 'zoom';
	/** Orbit: turns per second (default 0.25). Dolly/pan: interpolation speed factor (default 1). */
	speed?: number;
	/** Orbit radius; defaults to horizontal distance of `position` to origin. */
	radius?: number;
	/** Orbit camera height; defaults to `position` y. */
	height?: number;
	/** Dolly/pan start and end positions. */
	from?: Vec3;
	to?: Vec3;
};
export type GroundSpec = {size?: number; color?: string; grid?: boolean; y?: number};
export type SceneSpec = {
	background?: string;
	fog?: {color?: string; near?: number; far?: number};
	camera?: CameraSpec;
	lights?: LightSpec[];
	/** Set to false to omit the ground plane. */
	ground?: GroundSpec | false;
	objects?: ObjectSpec[];
	/** Authoring note only; ignored at render time. */
	hint?: string;
};
export type ThreeShotProps = {
	title?: string;
	body?: string;
	/** Injected by the pipeline from visual_description. */
	description?: string;
	/** Injected by the pipeline from narration. */
	narration?: string;
	background?: string;
	foreground?: string;
	accent?: string;
	scene?: SceneSpec;
	/** Show the title/body overlay on top of the 3D scene (default true when title/body exist). */
	show_overlay?: boolean;
};

const DEFAULT_SCENE: SceneSpec = {
	background: '#0B0E13',
	camera: {position: [5.6, 3.1, 6.8], look_at: [0, 0.7, 0], fov: 42, motion: 'orbit', speed: 0.16},
	lights: [
		{type: 'directional', position: [4.5, 7, 3.5], intensity: 1.25, color: '#FFF4E6'},
		{type: 'directional', position: [-5, 4, -3], intensity: 0.45, color: '#7F9CC4'},
		{type: 'ambient', intensity: 0.28, color: '#2A3550'},
		{type: 'point', position: [0, 3.6, -4], intensity: 16, color: '#E8B865'},
	],
	fog: {color: '#0B0E13', near: 12, far: 55},
	// ground extends well past the fog far plane so its edge never shows in frame
	ground: {size: 80, color: '#0D1117', grid: true},
	objects: [
		{type: 'box', position: [0, 0.55, 0], scale: [1.6, 1.1, 1.6], color: '#C9A227', metalness: 0.8, roughness: 0.28, animation: {type: 'spin', axis: 'y', turns: 0.6}},
		{type: 'sphere', position: [1.9, 0.42, -0.6], scale: 0.75, color: '#46526B', metalness: 0.55, roughness: 0.45, animation: {type: 'bob', amplitude: 0.18, speed: 0.5}},
		{type: 'cylinder', position: [-1.9, 0.45, -0.4], scale: [0.5, 0.85, 0.5], color: '#39414F', metalness: 0.4, roughness: 0.55, animation: {type: 'spin', axis: 'y', turns: -0.5}},
		// floating dust motes: tiny, slow, deterministic — depth without distraction
		{type: 'sphere', position: [2.4, 1.6, 1.4], scale: 0.05, color: '#E8B865', metalness: 0.6, roughness: 0.35, opacity: 0.5, emissive: '#E8B865', emissive_intensity: 0.9, animation: {type: 'bob', amplitude: 0.3, speed: 0.2}},
		{type: 'sphere', position: [-2.2, 2.1, 0.8], scale: 0.04, color: '#F3EBDD', metalness: 0.5, roughness: 0.4, opacity: 0.4, emissive: '#F3EBDD', emissive_intensity: 0.85, animation: {type: 'bob', amplitude: 0.4, speed: 0.16}},
		{type: 'sphere', position: [1.2, 2.6, -2.0], scale: 0.045, color: '#E8B865', metalness: 0.6, roughness: 0.35, opacity: 0.45, emissive: '#E8B865', emissive_intensity: 0.9, animation: {type: 'bob', amplitude: 0.35, speed: 0.24}},
		{type: 'sphere', position: [-1.5, 1.4, 2.2], scale: 0.035, color: '#7F9CC4', metalness: 0.5, roughness: 0.4, opacity: 0.4, emissive: '#7F9CC4', emissive_intensity: 0.8, animation: {type: 'bob', amplitude: 0.25, speed: 0.19}},
		{type: 'sphere', position: [3.0, 2.4, -1.2], scale: 0.04, color: '#F3EBDD', metalness: 0.5, roughness: 0.4, opacity: 0.35, emissive: '#F3EBDD', emissive_intensity: 0.8, animation: {type: 'bob', amplitude: 0.45, speed: 0.14}},
	],
};

export const defaultThreeProps: ThreeShotProps = {
	title: '',
	body: 'A Blender-free Three.js scene, rendered deterministically frame by frame.',
	background: '#0B0E13',
	foreground: '#F3EBDD',
	accent: '#C9A227',
	scene: DEFAULT_SCENE,
};

const TWO_PI = Math.PI * 2;

const useShotTime = () => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const t = frame / Math.max(fps, 1);
	const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	return {frame, t, progress, durationInFrames};
};

/** Deterministic per-object transform evaluation. No randomness, no wall clock. */
const animatedTransform = (spec: ObjectSpec, t: number, progress: number, frame = 0) => {
	const basePos = (spec.position ?? [0, 0, 0]) as Vec3;
	const baseRot = (spec.rotation ?? [0, 0, 0]) as Vec3;
	const anim = spec.animation;
	let position: Vec3 = [basePos[0], basePos[1], basePos[2]];
	let rotation: Vec3 = [baseRot[0], baseRot[1], baseRot[2]];
	let scalePulse = 1;
	if (anim && anim.type && anim.type !== 'none') {
		const axisIndex = anim.axis === 'x' ? 0 : anim.axis === 'z' ? 2 : 1;
		const speed = anim.speed ?? 1;
		const amplitude = anim.amplitude ?? 0.2;
		if (anim.type === 'spin') {
			const turns = anim.turns ?? speed * Math.max(t, 0);
			const angle = anim.turns !== undefined ? anim.turns * progress * TWO_PI : turns * TWO_PI;
			rotation = [...baseRot] as Vec3;
			rotation[axisIndex] = baseRot[axisIndex] + angle;
		} else if (anim.type === 'bob') {
			position = [...basePos] as Vec3;
			position[1] = basePos[1] + amplitude * Math.sin(TWO_PI * speed * t);
		} else if (anim.type === 'orbit') {
			const radius = anim.radius ?? (Math.hypot(basePos[0], basePos[2]) || 2);
			const theta0 = Math.atan2(basePos[2], basePos[0]);
			const theta = theta0 + TWO_PI * speed * t;
			position = [Math.cos(theta) * radius, basePos[1], Math.sin(theta) * radius];
		} else if (anim.type === 'pulse') {
			scalePulse = 1 + (anim.amplitude ?? 0.1) * Math.sin(TWO_PI * speed * t);
		} else if (anim.type === 'travel') {
			const from = (anim.from ?? basePos) as Vec3;
			const to = (anim.to ?? basePos) as Vec3;
			const s0 = anim.start_frame ?? 0;
			const s1 = Math.max(anim.end_frame ?? s0 + 1, s0 + 1);
			const k = easeInOut(Math.min(Math.max((frame - s0) / (s1 - s0), 0), 1));
			position = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
		}
	}
	return {position, rotation, scalePulse};
};

const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

/** Camera driver: recomputes the camera from frame-derived time on every render. */
const CameraRig: React.FC<{spec?: CameraSpec}> = ({spec}) => {
	const {t, progress} = useShotTime();
	const camera = useThree((state) => state.camera);
	const s = spec ?? {};
	const look = {x: (s.look_at ?? [0, 0.5, 0])[0], y: (s.look_at ?? [0, 0.5, 0])[1], z: (s.look_at ?? [0, 0.5, 0])[2]};
	const start = (s.position ?? [5.2, 3.4, 6.4]) as Vec3;
	let px = start[0];
	let py = start[1];
	let pz = start[2];
	const motion = s.motion ?? 'static';
	if (motion === 'orbit') {
		const radius = s.radius ?? Math.hypot(start[0], start[2]);
		const height = s.height ?? start[1];
		const theta = Math.atan2(start[2], start[0]) + TWO_PI * (s.speed ?? 0.25) * t;
		px = Math.cos(theta) * radius;
		py = height;
		pz = Math.sin(theta) * radius;
	} else if (motion === 'dolly') {
		const from = (s.from ?? start) as Vec3;
		const to = (s.to ?? [2.6, 1.7, 3.4]) as Vec3;
		const k = easeInOut(progress);
		px = from[0] + (to[0] - from[0]) * k;
		py = from[1] + (to[1] - from[1]) * k;
		pz = from[2] + (to[2] - from[2]) * k;
	} else if (motion === 'pan') {
		const from = (s.from ?? [-4, 2.4, 6]) as Vec3;
		const to = (s.to ?? [4, 2.4, 6]) as Vec3;
		px = from[0] + (to[0] - from[0]) * progress;
		py = from[1] + (to[1] - from[1]) * progress;
		pz = from[2] + (to[2] - from[2]) * progress;
	} else if (motion === 'zoom') {
		const dx = start[0] - look.x;
		const dy = start[1] - look.y;
		const dz = start[2] - look.z;
		const dist = Math.hypot(dx, dy, dz);
		const target = Math.max(dist * 0.35, 1.5);
		const k = dist === 0 ? 0 : 1 - (1 - target / dist) * progress;
		px = look.x + dx * k;
		py = look.y + dy * k;
		pz = look.z + dz * k;
	}
	camera.position.set(px, py, pz);
	camera.lookAt(look.x, look.y, look.z);
	const fov = s.fov;
	if (fov && (camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
		const perspective = camera as THREE.PerspectiveCamera;
		if (perspective.fov !== fov) {
			perspective.fov = fov;
			perspective.updateProjectionMatrix();
		}
	}
	return null;
};

/**
 * Image-based ambient from three's bundled RoomEnvironment (no network, fully
 * deterministic): metals pick up realistic reflections instead of reading flat.
 */
const EnvironmentLighting: React.FC<{intensity?: number}> = ({intensity = 0.4}) => {
	const gl = useThree((state) => state.gl);
	const scene = useThree((state) => state.scene);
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

/** Loads a GLB from a data URL without suspending; delayRender keeps Remotion waiting. */
const useGlbModel = (dataUrl?: string): GLTF | null => {
	const [gltf, setGltf] = useState<GLTF | null>(null);
	const [handle] = useState<number | null>(() => (dataUrl ? delayRender('ThreeShot: loading GLB model') : null));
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
			new GLTFLoader().load(
				dataUrl,
				(g) => {
					if (cancelled) {
						release();
						return;
					}
					setGltf(g);
					release();
				},
				undefined,
				(err) => {
					console.error('ThreeShot: GLB load failed', err);
					release();
				}
			);
		} catch (err) {
			console.error('ThreeShot: GLB load threw', err);
			release();
		}
		return () => {
			cancelled = true;
			release();
		};
	}, [dataUrl, handle]);
	return gltf;
};

const primitiveGeometry = (type: ObjectSpec['type'], color: string, metalness: number, roughness: number, wireframe: boolean, opacity: number, emissive = '#000000', emissiveIntensity = 1) => {
	const material = (
		<meshStandardMaterial
			color={color}
			metalness={metalness}
			roughness={roughness}
			wireframe={wireframe}
			transparent={opacity < 1}
			opacity={opacity}
			emissive={emissive}
			emissiveIntensity={emissiveIntensity}
		/>
	);
	switch (type) {
		case 'sphere':
			return (
				<>
					<sphereGeometry args={[0.5, 32, 24]} />
					{material}
				</>
			);
		case 'cylinder':
			return (
				<>
					<cylinderGeometry args={[0.5, 0.5, 1, 32]} />
					{material}
				</>
			);
		case 'cone':
			return (
				<>
					<coneGeometry args={[0.5, 1, 32]} />
					{material}
				</>
			);
		case 'torus':
			return (
				<>
					<torusGeometry args={[0.5, 0.18, 20, 48]} />
					{material}
				</>
			);
		case 'plane':
			return (
				<>
					<planeGeometry args={[1, 1]} />
					{material}
				</>
			);
		case 'capsule':
			return (
				<>
					<capsuleGeometry args={[0.35, 0.7, 8, 24]} />
					{material}
				</>
			);
		case 'octahedron':
			return (
				<>
					<octahedronGeometry args={[0.6, 0]} />
					{material}
				</>
			);
		case 'box':
		default:
			return (
				<>
					<boxGeometry args={[1, 1, 1]} />
					{material}
				</>
			);
	}
};

const ModelObject: React.FC<{spec: ObjectSpec; t: number; progress: number; frame: number}> = ({spec, t, progress, frame}) => {
	if (!spec.model_data && !spec.model_file) {
		console.warn('ThreeShot: model object has neither model_file nor model_data; skipping');
	}
	const gltf = useGlbModel(spec.model_data);
	const {position, rotation, scalePulse} = animatedTransform(spec, t, progress, frame);
	useEffect(() => {
		if (!gltf) return;
		gltf.scene.traverse((obj) => {
			const mesh = obj as THREE.Mesh;
			if (mesh.isMesh) {
				mesh.castShadow = true;
				mesh.receiveShadow = true;
			}
		});
	}, [gltf]);
	if (!gltf) {
		return null;
	}
	const scaleValue = spec.scale ?? 1;
	const scale: Vec3 = typeof scaleValue === 'number' ? [scaleValue * scalePulse, scaleValue * scalePulse, scaleValue * scalePulse] : [scaleValue[0] * scalePulse, scaleValue[1] * scalePulse, scaleValue[2] * scalePulse];
	return (
		<group position={position} rotation={rotation} scale={scale}>
			<primitive object={gltf.scene} />
		</group>
	);
};

const SceneObject: React.FC<{spec: ObjectSpec; t: number; progress: number; frame: number}> = ({spec, t, progress, frame}) => {
	// frame-gated visibility: vanish_frame/appear_frame drive events like the Sun disappearing
	if (spec.vanish_frame !== undefined && frame >= spec.vanish_frame) return null;
	if (spec.appear_frame !== undefined && frame < spec.appear_frame) return null;
	const {position, rotation, scalePulse} = animatedTransform(spec, t, progress, frame);
	const scaleValue = spec.scale ?? 1;
	const scale: Vec3 = typeof scaleValue === 'number' ? [scaleValue * scalePulse, scaleValue * scalePulse, scaleValue * scalePulse] : [scaleValue[0] * scalePulse, scaleValue[1] * scalePulse, scaleValue[2] * scalePulse];
	if ((spec.type ?? 'box') === 'model') {
		return <ModelObject spec={spec} t={t} progress={progress} frame={frame} />;
	}
	return (
		<mesh position={position} rotation={rotation} scale={scale} castShadow receiveShadow>
			{primitiveGeometry(spec.type, spec.color ?? '#F4B544', spec.metalness ?? 0.2, spec.roughness ?? 0.55, spec.wireframe ?? false, spec.opacity ?? 1, spec.emissive ?? '#000000', spec.emissive_intensity ?? 1)}
		</mesh>
	);
};

const Lights: React.FC<{lights?: LightSpec[]}> = ({lights}) => {
	const {t} = useShotTime();
	const specs = lights && lights.length ? lights : DEFAULT_SCENE.lights!;
	return (
		<>
			{specs.map((light, i) => {
				const type = light.type ?? 'ambient';
				const color = light.color ?? '#ffffff';
				let intensity = light.intensity ?? (type === 'ambient' ? 0.5 : 1);
				// gentle deterministic breathing on point lights: the scene feels alive
				if (type === 'point') {
					intensity *= 1 + 0.12 * Math.sin(Math.PI * 2 * 0.3 * t + i);
				}
				if (type === 'directional') {
					// first directional = key light: casts the grounding shadow
					const isKey = specs.findIndex((l) => (l.type ?? 'ambient') === 'directional') === i;
					return (
						<directionalLight
							key={i}
							position={light.position ?? [5, 8, 4]}
							intensity={intensity}
							color={color}
							castShadow={isKey}
							shadow-mapSize-width={1024}
							shadow-mapSize-height={1024}
							shadow-camera-left={-9}
							shadow-camera-right={9}
							shadow-camera-top={9}
							shadow-camera-bottom={-9}
							shadow-camera-near={0.5}
							shadow-camera-far={40}
							shadow-bias={-0.0004}
						/>
					);
				}
				if (type === 'point') {
					return <pointLight key={i} position={light.position ?? [2, 4, 2]} intensity={intensity} color={color} />;
				}
				if (type === 'hemisphere') {
					return <hemisphereLight key={i} args={[color, light.ground_color ?? '#22304a', intensity]} />;
				}
				return <ambientLight key={i} intensity={intensity} color={color} />;
			})}
		</>
	);
};

const Ground: React.FC<{ground?: GroundSpec | false}> = ({ground}) => {
	if (ground === false) {
		return null;
	}
	const spec = ground ?? {};
	const size = spec.size ?? 24;
	const y = spec.y ?? 0;
	return (
		<>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
				<planeGeometry args={[size, size]} />
				<meshStandardMaterial color={spec.color ?? '#1a2333'} roughness={0.9} metalness={0.05} />
			</mesh>
			{spec.grid ? (
				<gridHelper
					args={[size, Math.round(size / 2), '#2c3c55', '#243247']}
					position={[0, y + 0.02, 0]}
					material-transparent
					material-opacity={0.4}
					material-depthWrite={false}
				/>
			) : null}
		</>
	);
};

export const ThreeShot: React.FC<ThreeShotProps> = (props) => {
	const {t, progress, frame} = useShotTime();
	const {width, height} = useVideoConfig();
	const scene = props.scene ?? DEFAULT_SCENE;
	const background = props.background ?? scene.background ?? '#101722';
	const foreground = props.foreground ?? '#F3EBDD';
	const accent = props.accent ?? '#F4B544';
	const objects = scene.objects ?? [];
	const showOverlay = props.show_overlay ?? Boolean(props.title || props.body);
	const caption = props.body || props.narration || props.description || '';
	return (
		<AbsoluteFill style={{backgroundColor: background, filter: 'contrast(1.05) saturate(1.06)'}}>
			<FontLoader />
			<ThreeCanvas
				width={width}
				height={height}
				gl={{antialias: true}}
				shadows
				camera={{position: (scene.camera?.position ?? [5.2, 3.4, 6.4]) as Vec3, fov: scene.camera?.fov ?? 45, near: 0.1, far: 200}}
				style={{position: 'absolute', top: 0, left: 0}}
			>
				<CameraRig spec={scene.camera} />
				<EnvironmentLighting />
				<Lights lights={scene.lights} />
				<Ground ground={scene.ground} />
				{scene.fog ? <fog attach="fog" args={[scene.fog.color ?? background, scene.fog.near ?? 10, scene.fog.far ?? 60]} /> : null}
				{objects.map((spec, i) => (
					<SceneObject key={`${spec.type ?? 'box'}-${i}`} spec={spec} t={t} progress={progress} frame={frame} />
				))}
			</ThreeCanvas>
			<BackgroundGlow color={accent} />
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.36) 100%)', pointerEvents: 'none'}} />
			<ProgressLine color={accent} />
			<GrainOverlay />
			{showOverlay ? (
				<AbsoluteFill style={{boxSizing: 'border-box', padding: '9% 8% 15%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', pointerEvents: 'none'}}>
					<div>{props.title ? <div style={{fontFamily: FONT_FAMILY, fontSize: 22, fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase', color: accent}}>{props.title}</div> : null}</div>
					<div>{caption ? <Caption text={caption} color={foreground} /> : null}</div>
				</AbsoluteFill>
			) : null}
		</AbsoluteFill>
	);
};
