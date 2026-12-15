import React, {useMemo} from 'react';
import * as THREE from 'three';
import {
	buildStarfieldArrays,
	clamp,
	getGlowSpriteTexture,
	getStarTexture,
	mulberry32,
	smoothstep,
} from './textures';

/**
 * Shared cinematic building blocks for the atmosphere episode.
 *
 * Every helper is deterministic (no Math.random at render time) so frame
 * captures are reproducible, and every sprite uses a soft radial texture
 * (never a square point cloud) to keep the studio finish of EP05.
 */

export const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const TWO_PI = Math.PI * 2;

/** Soft additive glow sprite (pinpoint stars, dust, bokeh, steam, flares). */
export const SoftSprite: React.FC<{
	position?: [number, number, number];
	scale?: number | [number, number, number];
	color?: string;
	opacity?: number;
	rotation?: number;
	map?: THREE.Texture;
}> = ({position = [0, 0, 0], scale = 1, color = '#FFFFFF', opacity = 1, rotation = 0, map}) => {
	const fallback = useMemo(() => getGlowSpriteTexture(), []);
	const size: [number, number, number] = typeof scale === 'number' ? [scale, scale, 1] : scale;
	return (
		<sprite position={position} scale={size}>
			<spriteMaterial
				map={map ?? fallback}
				color={color}
				transparent
				opacity={opacity}
				rotation={rotation}
				blending={THREE.AdditiveBlending}
				depthWrite={false}
			/>
		</sprite>
	);
};

/** Dense three-layer pinpoint starfield on a sphere shell. */
export const StarPoints: React.FC<{
	count?: number;
	seed?: number;
	innerR?: number;
	outerR?: number;
	size?: number;
	opacity?: number;
}> = ({count = 1400, seed = 7, innerR = 40, outerR = 110, size = 0.85, opacity = 0.9}) => {
	const tex = useMemo(() => getStarTexture(), []);
	const data = useMemo(() => buildStarfieldArrays(count, seed, innerR, outerR), [count, seed, innerR, outerR]);
	return (
		<points>
			<bufferGeometry>
				<bufferAttribute attach="attributes-position" count={data.positions.length / 3} array={data.positions} itemSize={3} />
				<bufferAttribute attach="attributes-color" count={data.colors.length / 3} array={data.colors} itemSize={3} />
			</bufferGeometry>
			<pointsMaterial
				map={tex}
				vertexColors
				size={size}
				sizeAttenuation
				transparent
				opacity={opacity}
				depthWrite={false}
				blending={THREE.AdditiveBlending}
			/>
		</points>
	);
};

/** Fine airborne motes that give the frame a foreground depth layer. */
export const DustMotes: React.FC<{
	count?: number;
	seed?: number;
	span?: [number, number, number];
	centre?: [number, number, number];
	size?: number;
	color?: string;
	opacity?: number;
	drift?: number;
	t: number;
}> = ({count = 60, seed = 3, span = [4, 3, 4], centre = [0, 1.4, 0], size = 0.035, color = '#FFE2B0', opacity = 0.55, drift = 1, t}) => {
	const motes = useMemo(() => {
		const rand = mulberry32(seed);
		return Array.from({length: count}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * span[0],
			y: (rand() - 0.5) * span[1],
			z: (rand() - 0.5) * span[2],
			s: 0.4 + rand() * 0.9,
			ph: rand() * TWO_PI,
			sp: 0.3 + rand() * 0.8,
		}));
	}, [count, seed, span[0], span[1], span[2]]);
	return (
		<>
			{motes.map((m) => {
				const y = ((m.y + t * 0.16 * drift * m.sp + 10) % span[1]) - span[1] / 2;
				const x = m.x + Math.sin(t * m.sp * 0.8 + m.ph) * 0.12;
				const z = m.z + Math.cos(t * m.sp * 0.6 + m.ph) * 0.1;
				return (
					<SoftSprite
						key={m.id}
						position={[centre[0] + x, centre[1] + y, centre[2] + z]}
						scale={size * m.s * (0.85 + 0.35 * Math.sin(t * 2 + m.ph))}
						color={color}
						opacity={opacity * (0.45 + 0.55 * Math.abs(Math.sin(t * 1.3 + m.ph)))}
					/>
				);
			})}
		</>
	);
};

/** Defocused background bokeh — the "depth of field" layer behind macro subjects. */
export const BokehField: React.FC<{
	count?: number;
	seed?: number;
	z?: number;
	spread?: [number, number];
	colors?: string[];
	sizeRange?: [number, number];
	opacity?: number;
	t: number;
}> = ({count = 26, seed = 11, z = -7, spread = [10, 9], colors = ['#3E8ED0', '#F4B544', '#8ED8FF'], sizeRange = [0.25, 0.9], opacity = 0.18, t}) => {
	const blobs = useMemo(() => {
		const rand = mulberry32(seed);
		return Array.from({length: count}, (_, i) => ({
			id: i,
			x: (rand() - 0.5) * spread[0],
			y: (rand() - 0.5) * spread[1],
			z: z + (rand() - 0.5) * 4,
			s: lerp(sizeRange[0], sizeRange[1], rand()),
			c: colors[Math.floor(rand() * colors.length)],
			ph: rand() * TWO_PI,
		}));
	}, [count, seed, z, spread[0], spread[1], sizeRange[0], sizeRange[1], colors.join()]);
	return (
		<>
			{blobs.map((b) => (
				<SoftSprite
					key={b.id}
					position={[b.x + Math.sin(t * 0.4 + b.ph) * 0.18, b.y + Math.cos(t * 0.33 + b.ph) * 0.14, b.z]}
					scale={b.s}
					color={b.c}
					opacity={opacity * (0.7 + 0.3 * Math.sin(t * 1.1 + b.ph))}
				/>
			))}
		</>
	);
};

/**
 * Sky dome with animated stratus clouds, sun disc, and a day -> black-space
 * transition. Opaque, no depth write, drawn first so the starfield behind the
 * foreground geometry still reads correctly.
 */
export const SkyDome: React.FC<{
	t: number;
	dark: number;
	cloud?: number;
	sunDir?: [number, number, number];
	sunIntensity?: number;
	radius?: number;
	starOpacity?: number;
}> = ({t, dark, cloud = 1, sunDir = [-0.32, 0.46, -0.82], sunIntensity = 1, radius = 130, starOpacity = 1}) => {
	const uniforms = useMemo(
		() => ({
			uTime: {value: 0},
			uDark: {value: 0},
			uCloud: {value: 1},
			uSunI: {value: 1},
			uSunDir: {value: new THREE.Vector3(...sunDir).normalize()},
		}),
		[]
	);
	uniforms.uTime.value = t;
	uniforms.uDark.value = dark;
	uniforms.uCloud.value = cloud;
	uniforms.uSunI.value = sunIntensity;
	uniforms.uSunDir.value.set(...sunDir).normalize();

	const vert = `
		varying vec3 vDir;
		void main() {
			vDir = normalize(position);
			gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		}
	`;
	const frag = `
		precision highp float;
		varying vec3 vDir;
		uniform float uTime; uniform float uDark; uniform float uCloud;
		uniform float uSunI; uniform vec3 uSunDir;
		float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
		float vnoise(vec2 p) {
			vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
			float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
			float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
			return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
		}
		float fbm(vec2 p) {
			float v = 0.0; float a = 0.5;
			for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.02; a *= 0.5; }
			return v;
		}
		void main() {
			vec3 d = normalize(vDir);
			float up = clamp(d.y, 0.0, 1.0);
			vec3 dayZ = vec3(0.09, 0.35, 0.74);
			vec3 dayH = vec3(0.71, 0.87, 0.98);
			vec3 nightZ = vec3(0.006, 0.012, 0.031);
			vec3 nightH = vec3(0.030, 0.048, 0.082);
			vec3 col = mix(
				mix(dayH, dayZ, pow(up, 0.55)),
				mix(nightH, nightZ, pow(up, 0.5)),
				uDark
			);
			float sd = clamp(dot(d, normalize(uSunDir)), 0.0, 1.0);
			float disc = pow(sd, 4200.0) * 16.0;
			float halo = pow(sd, 60.0) * 0.26 + pow(sd, 12.0) * (0.055 * (1.0 - uDark));
			vec2 sph = vec2(atan(d.z, d.x) / 6.2831853, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
			float cloudMask = smoothstep(0.005, 0.20, d.y) * (1.0 - smoothstep(0.72, 1.0, d.y));
			float n = fbm(sph * vec2(7.0, 5.0) + vec2(uTime * 0.010, 0.0));
			n += 0.55 * fbm(sph * vec2(19.0, 15.0) - vec2(uTime * 0.018, uTime * 0.005));
			n += 0.25 * fbm(sph * vec2(41.0, 33.0) + vec2(uTime * 0.004, 0.0));
			float cloudAmt = smoothstep(0.52, 0.86, n / 1.55) * cloudMask * uCloud;
			float cirrus = smoothstep(0.58, 0.92, fbm(sph * vec2(26.0, 44.0) + vec2(uTime * 0.02, 0.0)) / 1.2) * cloudMask * uCloud;
			vec3 cloudCol = mix(vec3(0.98, 0.99, 1.0), vec3(0.22, 0.26, 0.34), uDark);
			col = mix(col, cloudCol, cloudAmt * 0.92);
			col += vec3(0.55, 0.62, 0.72) * cirrus * 0.16 * (1.0 - uDark);
			col += (disc + halo) * vec3(1.0, 0.95, 0.84) * (0.55 + 0.45 * uSunI);
			float haze = smoothstep(0.10, -0.06, d.y);
			col += haze * mix(vec3(0.055, 0.075, 0.105), vec3(0.004, 0.007, 0.013), uDark);
			gl_FragColor = vec4(col, 1.0);
		}
	`;

	return (
		<group>
			<mesh renderOrder={-10}>
				<sphereGeometry args={[radius, 64, 40]} />
				<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} side={THREE.BackSide} depthWrite={false} />
			</mesh>
			{starOpacity > 0.01 ? (
				<group renderOrder={-9}>
					<StarPoints count={1500} seed={41} innerR={radius * 0.45} outerR={radius * 0.92} size={0.95} opacity={starOpacity * smoothstep(0.25, 0.85, dark)} />
					<StarPoints count={700} seed={97} innerR={radius * 0.3} outerR={radius * 0.75} size={1.5} opacity={starOpacity * 0.8 * smoothstep(0.35, 0.9, dark)} />
				</group>
			) : null}
		</group>
	);
};

/** Layered Fresnel atmosphere shell (seamless, zero hard rings — EP05 craft floor). */
export const FresnelShell: React.FC<{
	radius: number;
	color: string;
	t: number;
	power?: number;
	opacity?: number;
	bands?: number;
	flow?: number;
}> = ({radius, color, t, power = 3.4, opacity = 0.75, bands = 9, flow = 0.6}) => {
	const uniforms = useMemo(
		() => ({
			uColor: {value: new THREE.Color(color)},
			uTime: {value: 0},
			uPower: {value: power},
			uOpacity: {value: opacity},
			uBands: {value: bands},
			uFlow: {value: flow},
		}),
		[]
	);
	uniforms.uColor.value.set(color);
	uniforms.uTime.value = t;
	uniforms.uPower.value = power;
	uniforms.uOpacity.value = opacity;
	uniforms.uBands.value = bands;
	uniforms.uFlow.value = flow;
	const vert = `
		varying vec3 vN; varying vec3 vV; varying vec2 vUv;
		void main() {
			vUv = uv;
			vec4 wp = modelMatrix * vec4(position, 1.0);
			vN = normalize(mat3(modelMatrix) * normal);
			vV = normalize(cameraPosition - wp.xyz);
			gl_Position = projectionMatrix * viewMatrix * wp;
		}
	`;
	const frag = `
		uniform vec3 uColor; uniform float uTime; uniform float uPower; uniform float uOpacity;
		uniform float uBands; uniform float uFlow;
		varying vec3 vN; varying vec3 vV; varying vec2 vUv;
		void main() {
			float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), uPower);
			float band = 0.78 + 0.22 * sin(vUv.x * 6.2831853 * uBands + vUv.y * 8.0 + uTime * uFlow * 6.0);
			gl_FragColor = vec4(uColor, rim * uOpacity * band);
		}
	`;
	return (
		<mesh renderOrder={4}>
			<sphereGeometry args={[radius, 64, 48]} />
			<shaderMaterial
				uniforms={uniforms}
				vertexShader={vert}
				fragmentShader={frag}
				transparent
				depthWrite={false}
				blending={THREE.AdditiveBlending}
				side={THREE.FrontSide}
			/>
		</mesh>
	);
};

/** Fog-aware custom water sheet with analytic normals, specular sun glints and spray. */
export const WaterSheet: React.FC<{
	t: number;
	size?: number;
	segments?: number;
	amplitude?: number;
	frequency?: number;
	y?: number;
	deep?: string;
	shallow?: string;
	sunDir?: [number, number, number];
	sunColor?: string;
	boil?: number;
}> = ({
	t,
	size = 300,
	segments = 110,
	amplitude = 0.55,
	frequency = 0.34,
	y = 0,
	deep = '#04121F',
	shallow = '#1B6A8C',
	sunDir = [-0.25, 0.7, -0.66],
	sunColor = '#FFE9C2',
	boil = 0.4,
}) => {
	const uniforms = useMemo(
		() =>
			THREE.UniformsUtils.merge([
				THREE.UniformsLib.fog,
				{
					uTime: {value: 0},
					uAmp: {value: amplitude},
					uFreq: {value: frequency},
					uDeep: {value: new THREE.Color(deep)},
					uShallow: {value: new THREE.Color(shallow)},
					uSunDir: {value: new THREE.Vector3(...sunDir).normalize()},
					uSunColor: {value: new THREE.Color(sunColor)},
					uBoil: {value: boil},
				},
			]),
		[]
	);
	uniforms.uTime.value = t;
	uniforms.uAmp.value = amplitude;
	uniforms.uFreq.value = frequency;
	uniforms.uDeep.value.set(deep);
	uniforms.uShallow.value.set(shallow);
	uniforms.uSunDir.value.set(...sunDir).normalize();
	uniforms.uSunColor.value.set(sunColor);
	uniforms.uBoil.value = boil;

	const vert = `
		uniform float uTime; uniform float uAmp; uniform float uFreq;
		varying vec3 vWorld; varying vec3 vNormalW; varying float vH;
		#include <fog_pars_vertex>
		float heightAt(vec2 p) {
			float s = 0.0;
			s += sin(dot(p, normalize(vec2(0.92, 0.38))) * uFreq * 0.92 + uTime * 1.15) * 0.62;
			s += sin(dot(p, normalize(vec2(-0.44, 0.94))) * uFreq * 1.47 + uTime * 1.85) * 0.30;
			s += sin(dot(p, normalize(vec2(0.72, -0.66))) * uFreq * 2.75 + uTime * 2.90) * 0.12;
			return s * uAmp;
		}
		void main() {
			vec3 pos = position;
			vec2 p = pos.xy;
			float e = 0.35;
			float h0 = heightAt(p);
			float hx = heightAt(p + vec2(e, 0.0));
			float hy = heightAt(p + vec2(0.0, e));
			pos.z += h0;
			vec3 nLocal = normalize(vec3(-(hx - h0) / e, -(hy - h0) / e, 1.0));
			vNormalW = normalize(mat3(modelMatrix) * nLocal);
			vec4 world = modelMatrix * vec4(pos, 1.0);
			vWorld = world.xyz;
			vH = h0;
			vec4 mvPosition = viewMatrix * world;
			gl_Position = projectionMatrix * mvPosition;
			#include <fog_vertex>
		}
	`;
	const frag = `
		uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSunDir; uniform vec3 uSunColor;
		uniform float uBoil; uniform float uTime;
		varying vec3 vWorld; varying vec3 vNormalW; varying float vH;
		#include <fog_pars_fragment>
		void main() {
			vec3 N = normalize(vNormalW);
			vec3 V = normalize(cameraPosition - vWorld);
			vec3 L = normalize(uSunDir);
			vec3 H = normalize(L + V);
			float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
			float hgt = clamp(vH * 0.75 + 0.5, 0.0, 1.0);
			vec3 base = mix(uDeep, uShallow, hgt);
			float spec = pow(max(dot(N, H), 0.0), 190.0) * 2.4;
			float sheen = pow(max(dot(N, H), 0.0), 20.0) * 0.32;
			float foam = smoothstep(0.66, 0.97, hgt) * (0.18 + 0.45 * uBoil);
			float sparkle = pow(max(dot(N, V), 0.0), 60.0) * uBoil * 0.35;
			vec3 col = base + uSunColor * spec + vec3(0.32, 0.56, 0.82) * sheen;
			col += foam * vec3(0.62, 0.78, 0.9) + sparkle * vec3(1.0, 0.92, 0.8);
			col = mix(col, uDeep * 1.5 + vec3(0.015, 0.045, 0.08), fres * 0.32);
			gl_FragColor = vec4(col, 1.0);
			#include <fog_fragment>
		}
	`;
	return (
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
			<planeGeometry args={[size, size, segments, segments]} />
			<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} fog />
		</mesh>
	);
};

/** Night-city facade texture (lit windows on a dark slab) — generated once. */
let cachedFacade: THREE.CanvasTexture | null = null;
export function getFacadeTexture(): THREE.CanvasTexture {
	if (cachedFacade) return cachedFacade;
	const width = 256;
	const height = 256;
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('facade texture: 2d context unavailable');
	ctx.fillStyle = '#04060A';
	ctx.fillRect(0, 0, width, height);
	const rand = mulberry32(913);
	for (let row = 0; row < 15; row++) {
		for (let col = 0; col < 7; col++) {
			const lit = rand();
			const x = col * 36.5 + 7;
			const y = row * 17 + 4.6;
			if (lit > 0.42) {
				const alpha = 0.3 + rand() * 0.7;
				const warm = rand();
				const r = 255;
				const g = Math.round(226 + warm * 22);
				const b = Math.round(190 + warm * 46);
				ctx.fillStyle = `rgba(${r},${g},${b},${(alpha * 0.92).toFixed(3)})`;
			} else {
				ctx.fillStyle = 'rgba(6,10,16,0.94)';
			}
			ctx.fillRect(x, y, 22, 9);
		}
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.anisotropy = 4;
	texture.colorSpace = THREE.SRGBColorSpace;
	cachedFacade = texture;
	return texture;
}

export interface CityBlock {
	id: number;
	x: number;
	z: number;
	w: number;
	h: number;
	d: number;
	tint: string;
	lit: number;
}

export function buildCity(count: number, seed: number, zNear: number, zFar: number, spreadX: number): CityBlock[] {
	const rand = mulberry32(seed);
	const tints = ['#1A2230', '#182231', '#212A38', '#141C28', '#232E3E'];
	return Array.from({length: count}, (_, i) => {
		const z = lerp(zNear, zFar, rand());
		const w = 2.2 + rand() * 4.6;
		const h = 4 + rand() * 26 * (0.4 + (zFar - z) / Math.max(zFar - zNear, 1) * 0.9);
		return {
			id: i,
			x: (rand() - 0.5) * spreadX,
			z,
			w,
			h,
			d: 2.4 + rand() * 4.2,
			tint: tints[Math.floor(rand() * tints.length)],
			lit: 0.35 + rand() * 0.65,
		};
	});
}

/** A deterministic row of lit-window towers. */
export const CityRow: React.FC<{
	blocks: CityBlock[];
	windowDim?: number;
	emissive?: number;
}> = ({blocks, windowDim = 1, emissive = 0.85}) => {
	const facade = useMemo(() => getFacadeTexture(), []);
	return (
		<>
			{blocks.map((b) => (
				<mesh key={b.id} position={[b.x, b.h / 2 - 0.2, b.z]}>
					<boxGeometry args={[b.w, b.h, b.d]} />
					<meshStandardMaterial
						map={facade}
						emissiveMap={facade}
						emissive="#FFE0B0"
						emissiveIntensity={emissive * b.lit * windowDim * 0.7}
						color={b.tint}
						roughness={0.72}
						metalness={0.18}
					/>
				</mesh>
			))}
		</>
	);
};

/** Street lamp with glowing head, halo and (optionally) a real point light. */
export const StreetLamp: React.FC<{
	position: [number, number, number];
	height?: number;
	color?: string;
	withLight?: boolean;
	intensity?: number;
}> = ({position, height = 5.2, color = '#FFCB86', withLight = false, intensity = 14}) => (
	<group position={position}>
		<mesh position={[0, height / 2, 0]}>
			<cylinderGeometry args={[0.06, 0.09, height, 10]} />
			<meshStandardMaterial color="#1B222C" roughness={0.55} metalness={0.75} />
		</mesh>
		<mesh position={[0, height, 0]}>
			<boxGeometry args={[0.5, 0.12, 0.24]} />
			<meshStandardMaterial color="#2A333F" roughness={0.5} metalness={0.7} />
		</mesh>
		<SoftSprite position={[0, height - 0.14, 0]} scale={[1.5, 1.5, 1]} color={color} opacity={0.75} />
		<SoftSprite position={[0, height - 0.16, 0]} scale={[0.34, 0.34, 1]} color="#FFFFFF" opacity={0.95} />
		{withLight ? <pointLight position={[0, height - 0.4, 0]} intensity={intensity} distance={22} decay={1.7} color={color} /> : null}
	</group>
);

/** Soft expanding ring on the ground/sky for pressure, heat or sound cues. */
export const PulseRing: React.FC<{
	position: [number, number, number];
	radius: number;
	thickness?: number;
	color: string;
	opacity: number;
	rotation?: [number, number, number];
}> = ({position, radius, thickness = 0.02, color, opacity, rotation = [-Math.PI / 2, 0, 0]}) => (
	<mesh position={position} rotation={rotation}>
		<ringGeometry args={[radius, radius + thickness, 96]} />
		<meshBasicMaterial
			color={color}
			transparent
			opacity={opacity}
			side={THREE.DoubleSide}
			blending={THREE.AdditiveBlending}
			depthWrite={false}
		/>
	</mesh>
);

/** Vertical gradient backdrop plane (underwater / lab depth without flat black). */
export const GradientBackdrop: React.FC<{
	z?: number;
	top: string;
	bottom: string;
	size?: [number, number];
	glow?: string;
	glowY?: number;
	glowOpacity?: number;
}> = ({z = -26, top = '#08111C', bottom = '#010306', size = [90, 90], glow = '#1E5C86', glowY = 6, glowOpacity = 0.5}) => {
	const uniforms = useMemo(
		() => ({
			uTop: {value: new THREE.Color(top)},
			uBottom: {value: new THREE.Color(bottom)},
			uGlow: {value: new THREE.Color(glow)},
			uGlowY: {value: glowY},
			uGlowOpacity: {value: glowOpacity},
		}),
		[]
	);
	uniforms.uTop.value.set(top);
	uniforms.uBottom.value.set(bottom);
	uniforms.uGlow.value.set(glow);
	uniforms.uGlowY.value = glowY;
	uniforms.uGlowOpacity.value = glowOpacity;
	const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
	const frag = `
		uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uGlow; uniform float uGlowY; uniform float uGlowOpacity;
		varying vec2 vUv;
		void main(){
			vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
			float d = abs(vUv.y - uGlowY);
			col += uGlow * smoothstep(0.42, 0.0, d) * uGlowOpacity;
			gl_FragColor = vec4(col, 1.0);
		}
	`;
	return (
		<mesh position={[0, 0, z]}>
			<planeGeometry args={size} />
			<shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} depthWrite={false} />
		</mesh>
	);
};
