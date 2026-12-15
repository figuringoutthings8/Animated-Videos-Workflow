import * as THREE from 'three';

/** Deterministic mulberry32 PRNG — identical output across every frame and machine. */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Deterministic 3D hash -> [0, 1]. */
function hash3(x: number, y: number, z: number, seed: number): number {
	let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(seed, 1274126177);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fade(t: number): number {
	return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

export function clamp(v: number, lo: number, hi: number): number {
	return Math.max(lo, Math.min(hi, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
	const t = clamp((x - edge0) / Math.max(edge1 - edge0, 1e-6), 0, 1);
	return t * t * (3 - 2 * t);
}

export function noise3(x: number, y: number, z: number, seed: number): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const zi = Math.floor(z);
	const xf = fade(x - xi);
	const yf = fade(y - yi);
	const zf = fade(z - zi);

	const n000 = hash3(xi, yi, zi, seed);
	const n100 = hash3(xi + 1, yi, zi, seed);
	const n010 = hash3(xi, yi + 1, zi, seed);
	const n110 = hash3(xi + 1, yi + 1, zi, seed);
	const n001 = hash3(xi, yi, zi + 1, seed);
	const n101 = hash3(xi + 1, yi, zi + 1, seed);
	const n011 = hash3(xi, yi + 1, zi + 1, seed);
	const n111 = hash3(xi + 1, yi + 1, zi + 1, seed);

	return lerp(
		lerp(lerp(n000, n100, xf), lerp(n010, n110, xf), yf),
		lerp(lerp(n001, n101, xf), lerp(n011, n111, xf), yf),
		zf
	);
}

export function fbm3(x: number, y: number, z: number, seed: number, octaves = 5): number {
	let sum = 0;
	let amp = 0.5;
	let freq = 1;
	let norm = 0;
	for (let i = 0; i < octaves; i++) {
		sum += amp * noise3(x * freq, y * freq, z * freq, seed + i * 131);
		norm += amp;
		amp *= 0.5;
		freq *= 2.02;
	}
	return sum / norm;
}

/** Rough stylized continental lobes on unit sphere so Earth looks unmistakably Earth-like. */
function continentBias(lon: number, lat: number): number {
	const d = (lo: number, la: number, rLo: number, rLa: number) => {
		let dl = Math.abs(lon - lo);
		if (dl > Math.PI) dl = Math.PI * 2 - dl;
		const da = lat - la;
		const e = (dl * dl) / (rLo * rLo) + (da * da) / (rLa * rLa);
		return Math.exp(-e * 1.45);
	};
	return (
		0.56 * d(-1.72, 0.72, 0.62, 0.42) + // North America
		0.48 * d(-1.05, -0.28, 0.28, 0.52) + // South America
		0.62 * d(0.35, 0.85, 0.92, 0.36) + // Europe / Northern Asia
		0.56 * d(1.62, 0.58, 0.78, 0.42) + // East Asia
		0.58 * d(0.35, 0.08, 0.42, 0.50) + // Africa
		0.38 * d(2.35, -0.44, 0.34, 0.24) + // Australia
		0.34 * d(-0.62, 1.24, 0.28, 0.16) + // Greenland
		0.42 * smoothstep(-1.12, -1.36, lat) // Antarctica
	);
}

export interface EarthTextureSet {
	albedo: THREE.CanvasTexture;
	night: THREE.CanvasTexture;
	bump: THREE.CanvasTexture;
	roughness: THREE.CanvasTexture;
	thermal: THREE.CanvasTexture;
	clouds: THREE.CanvasTexture;
}

let cachedEarth: EarthTextureSet | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const ctx = c.getContext('2d')!;
	return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor = true): THREE.CanvasTexture {
	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.anisotropy = 4;
	if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
	tex.needsUpdate = true;
	return tex;
}

/** Seamless equirectangular Earth texture suite (cached singleton). */
export function getEarthTextures(): EarthTextureSet {
	if (cachedEarth) return cachedEarth;
	const W = 768;
	const H = 384;
	const [cA, ctxA] = makeCanvas(W, H);
	const [cN, ctxN] = makeCanvas(W, H);
	const [cB, ctxB] = makeCanvas(W, H);
	const [cR, ctxR] = makeCanvas(W, H);
	const [cT, ctxT] = makeCanvas(W, H);
	const [cC, ctxC] = makeCanvas(W, H);

	const imgA = ctxA.createImageData(W, H);
	const imgN = ctxN.createImageData(W, H);
	const imgB = ctxB.createImageData(W, H);
	const imgR = ctxR.createImageData(W, H);
	const imgT = ctxT.createImageData(W, H);
	const imgC = ctxC.createImageData(W, H);

	for (let y = 0; y < H; y++) {
		const v = (y + 0.5) / H;
		const lat = (0.5 - v) * Math.PI;
		const cosLat = Math.cos(lat);
		const sinLat = Math.sin(lat);
		const absLat = Math.abs(lat) / (Math.PI * 0.5);

		for (let x = 0; x < W; x++) {
			const u = (x + 0.5) / W;
			const lon = (u - 0.5) * Math.PI * 2;
			const sx = cosLat * Math.cos(lon);
			const sy = sinLat;
			const sz = cosLat * Math.sin(lon);

			const nMacro = fbm3(sx * 2.1, sy * 2.1, sz * 2.1, 17, 5);
			const nDetail = fbm3(sx * 7.8, sy * 7.8, sz * 7.8, 73, 4);
			const nMoisture = fbm3(sx * 3.4, sy * 3.4, sz * 3.4, 211, 4);
			const bias = continentBias(lon, lat);
			const elev = bias + (nMacro - 0.5) * 0.52 + (nDetail - 0.5) * 0.16;
			const isLand = elev > 0.34;
			const idx = (y * W + x) * 4;

			// Thermal baseline: latitude warmth + land emissivity + hot spots
			const latWarm = 1.0 - Math.pow(absLat, 1.35);
			const hotspot = smoothstep(0.66, 0.85, fbm3(sx * 4.5, sy * 4.5, sz * 4.5, 409, 3));
			const thermalVal = clamp(
				latWarm * 0.62 + (isLand ? 0.25 : 0.0) + (nDetail - 0.45) * 0.18 + hotspot * 0.22,
				0,
				1
			);
			const thByte = Math.round(thermalVal * 255);
			imgT.data[idx] = thByte;
			imgT.data[idx + 1] = isLand ? 235 : 95;
			imgT.data[idx + 2] = Math.round(clamp(elev, 0, 1) * 255);
			imgT.data[idx + 3] = 255;

			if (!isLand) {
				// Deep bathymetry ocean (navy -> sapphire -> turquoise coast shelf)
				const depth = clamp((0.34 - elev) / 0.42, 0, 1);
				const coast = Math.pow(1 - depth, 5.2);
				const r = Math.round(lerp(9, 26, coast) + nDetail * 5);
				const g = Math.round(lerp(28, 108, coast) + nDetail * 10);
				const b = Math.round(lerp(72, 162, coast) + nDetail * 14);
				imgA.data[idx] = r;
				imgA.data[idx + 1] = g;
				imgA.data[idx + 2] = b;
				imgA.data[idx + 3] = 255;

				// Ocean specular roughness: glossy water
				const rv = Math.round(52 + nDetail * 24);
				imgR.data[idx] = rv;
				imgR.data[idx + 1] = rv;
				imgR.data[idx + 2] = rv;
				imgR.data[idx + 3] = 255;

				// Flat ocean bump
				imgB.data[idx] = 110;
				imgB.data[idx + 1] = 110;
				imgB.data[idx + 2] = 110;
				imgB.data[idx + 3] = 255;

				// No city lights in water
				imgN.data[idx + 3] = 255;
			} else {
				const hNorm = clamp((elev - 0.34) / 0.56, 0, 1);
				const polarIce = smoothstep(0.74, 0.90, absLat + (nDetail - 0.5) * 0.14);
				const alpine = smoothstep(0.68, 0.94, hNorm);
				const dry = smoothstep(0.36, 0.66, (1 - nMoisture) * (1 - absLat * 0.7));

				// Lush dark emerald -> olive -> desert ochre -> slate rock -> glacial white
				let r = lerp(34, 148, dry);
				let g = lerp(88, 128, dry);
				let b = lerp(46, 86, dry);
				r = lerp(r, 98, hNorm * 0.55);
				g = lerp(g, 92, hNorm * 0.45);
				b = lerp(b, 84, hNorm * 0.35);
				const ice = Math.max(polarIce, alpine * 0.85);
				r = lerp(r, 212, ice);
				g = lerp(g, 228, ice);
				b = lerp(b, 245, ice);

				imgA.data[idx] = Math.round(clamp(r + (nDetail - 0.5) * 18, 0, 255));
				imgA.data[idx + 1] = Math.round(clamp(g + (nDetail - 0.5) * 18, 0, 255));
				imgA.data[idx + 2] = Math.round(clamp(b + (nDetail - 0.5) * 16, 0, 255));
				imgA.data[idx + 3] = 255;

				const rv = Math.round(lerp(225, 175, ice));
				imgR.data[idx] = rv;
				imgR.data[idx + 1] = rv;
				imgR.data[idx + 2] = rv;
				imgR.data[idx + 3] = 255;

				const bv = Math.round(clamp(128 + hNorm * 124, 0, 255));
				imgB.data[idx] = bv;
				imgB.data[idx + 1] = bv;
				imgB.data[idx + 2] = bv;
				imgB.data[idx + 3] = 255;

				// Crisp coastal/temperate city-light clusters on land
				const coastal = smoothstep(0.32, 0.0, hNorm);
				const habitable = smoothstep(0.76, 0.20, absLat);
				const cityCluster = fbm3(sx * 18, sy * 18, sz * 18, 919, 3);
				const sparkle = hash3(x, y, 7, 503);
				const intensity =
					smoothstep(0.57, 0.80, cityCluster) *
					(0.45 + 0.55 * coastal) *
					habitable *
					(sparkle > 0.52 ? 1.0 : 0.25);
				if (intensity > 0.08 && ice < 0.4) {
					imgN.data[idx] = Math.round(clamp(intensity * 255 * 1.15, 0, 255));
					imgN.data[idx + 1] = Math.round(clamp(intensity * 195, 0, 255));
					imgN.data[idx + 2] = Math.round(clamp(intensity * 92, 0, 255));
				}
				imgN.data[idx + 3] = 255;
			}

			// Swirling planetary cloud belts
			const swirl = fbm3(sx * 2.6, sy * 5.2, sz * 2.6, 331, 4);
			const warpX = sx + (swirl - 0.5) * 0.9;
			const warpZ = sz + (swirl - 0.5) * 0.9;
			const cVal = fbm3(warpX * 5.8, sy * 7.2, warpZ * 5.8, 647, 5);
			const cVal2 = fbm3(warpX * 11.5, sy * 13.0, warpZ * 11.5, 691, 4);
			const alpha = Math.round(smoothstep(0.5, 0.74, cVal * 0.72 + cVal2 * 0.28) * 218);
			imgC.data[idx] = 228;
			imgC.data[idx + 1] = 238;
			imgC.data[idx + 2] = 252;
			imgC.data[idx + 3] = alpha;
		}
	}

	ctxA.putImageData(imgA, 0, 0);
	ctxN.putImageData(imgN, 0, 0);
	ctxB.putImageData(imgB, 0, 0);
	ctxR.putImageData(imgR, 0, 0);
	ctxT.putImageData(imgT, 0, 0);
	ctxC.putImageData(imgC, 0, 0);

	cachedEarth = {
		albedo: finalizeTexture(cA, true),
		night: finalizeTexture(cN, true),
		bump: finalizeTexture(cB, false),
		roughness: finalizeTexture(cR, false),
		thermal: finalizeTexture(cT, false),
		clouds: finalizeTexture(cC, true),
	};
	return cachedEarth;
}

let cachedGlow: THREE.CanvasTexture | null = null;
/** Soft radial glow sprite texture (additive halos, embers, stars, sun corona). */
export function getGlowSpriteTexture(): THREE.CanvasTexture {
	if (cachedGlow) return cachedGlow;
	const S = 256;
	const [c, ctx] = makeCanvas(S, S);
	const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
	g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
	g.addColorStop(0.18, 'rgba(255,244,224,0.82)');
	g.addColorStop(0.42, 'rgba(255,210,150,0.28)');
	g.addColorStop(0.72, 'rgba(180,120,60,0.06)');
	g.addColorStop(1.0, 'rgba(0,0,0,0)');
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, S, S);
	cachedGlow = new THREE.CanvasTexture(c);
	cachedGlow.needsUpdate = true;
	return cachedGlow;
}

let cachedNebula: THREE.CanvasTexture | null = null;
/** Seamless smooth moody cosmic nebula backdrop (NO baked blurry white circles!). */
export function getNebulaTexture(): THREE.CanvasTexture {
	if (cachedNebula) return cachedNebula;
	const W = 1024;
	const H = 512;
	const [c, ctx] = makeCanvas(W, H);
	ctx.fillStyle = '#030711';
	ctx.fillRect(0, 0, W, H);
	const rand = mulberry32(4205);

	// Smooth wide layered nebula ribbons: midnight navy, arctic blue, faint dusty indigo & amber
	const palettes = [
		'rgba(18,54,112,0.22)',
		'rgba(14,88,138,0.18)',
		'rgba(44,34,98,0.16)',
		'rgba(116,62,28,0.08)',
		'rgba(12,118,154,0.13)',
	];
	for (let i = 0; i < 65; i++) {
		const cx = rand() * W;
		const cy = rand() * H;
		const r = 120 + rand() * 260;
		const col = palettes[i % palettes.length];
		// Draw wrapped on x-axis so the equirectangular sphere has zero seam!
		for (const dx of [-W, 0, W]) {
			const g = ctx.createRadialGradient(cx + dx, cy, r * 0.05, cx + dx, cy, r);
			g.addColorStop(0, col);
			g.addColorStop(1, 'rgba(0,0,0,0)');
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, W, H);
		}
	}
	// Subtle tilted Milky Way dust band across the cosmos
	ctx.save();
	ctx.translate(W / 2, H / 2);
	ctx.rotate(-0.28);
	const band = ctx.createLinearGradient(0, -140, 0, 140);
	band.addColorStop(0, 'rgba(0,0,0,0)');
	band.addColorStop(0.5, 'rgba(72,130,198,0.14)');
	band.addColorStop(1, 'rgba(0,0,0,0)');
	ctx.fillStyle = band;
	ctx.fillRect(-W, -140, W * 2, 280);
	ctx.restore();

	cachedNebula = new THREE.CanvasTexture(c);
	cachedNebula.wrapS = THREE.RepeatWrapping;
	cachedNebula.wrapT = THREE.ClampToEdgeWrapping;
	cachedNebula.colorSpace = THREE.SRGBColorSpace;
	cachedNebula.needsUpdate = true;
	return cachedNebula;
}

let cachedRay: THREE.CanvasTexture | null = null;
/** Feathered vertical light-shaft texture for smooth volumetric god-rays and caustics. */
export function getRayTexture(): THREE.CanvasTexture {
	if (cachedRay) return cachedRay;
	const W = 128;
	const H = 256;
	const [c, ctx] = makeCanvas(W, H);
	const horiz = ctx.createLinearGradient(0, 0, W, 0);
	horiz.addColorStop(0.0, 'rgba(255,255,255,0)');
	horiz.addColorStop(0.32, 'rgba(255,255,255,0.45)');
	horiz.addColorStop(0.5, 'rgba(255,255,255,0.95)');
	horiz.addColorStop(0.68, 'rgba(255,255,255,0.45)');
	horiz.addColorStop(1.0, 'rgba(255,255,255,0)');
	ctx.fillStyle = horiz;
	ctx.fillRect(0, 0, W, H);
	ctx.globalCompositeOperation = 'destination-in';
	const vert = ctx.createLinearGradient(0, 0, 0, H);
	vert.addColorStop(0.0, 'rgba(255,255,255,0.95)');
	vert.addColorStop(0.25, 'rgba(255,255,255,0.55)');
	vert.addColorStop(0.75, 'rgba(255,255,255,0.16)');
	vert.addColorStop(1.0, 'rgba(255,255,255,0)');
	ctx.fillStyle = vert;
	ctx.fillRect(0, 0, W, H);
	cachedRay = new THREE.CanvasTexture(c);
	cachedRay.needsUpdate = true;
	return cachedRay;
}

let cachedStar: THREE.CanvasTexture | null = null;
/** Crisp round pinpoint glowing star sprite texture (eliminates square PointsMaterial!). */
export function getStarTexture(): THREE.CanvasTexture {
	if (cachedStar) return cachedStar;
	const S = 64;
	const [c, ctx] = makeCanvas(S, S);
	const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
	g.addColorStop(0.0, 'rgba(255,255,255,1)');
	g.addColorStop(0.22, 'rgba(245,250,255,0.9)');
	g.addColorStop(0.52, 'rgba(180,220,255,0.22)');
	g.addColorStop(1.0, 'rgba(0,0,0,0)');
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, S, S);
	cachedStar = new THREE.CanvasTexture(c);
	cachedStar.needsUpdate = true;
	return cachedStar;
}

let cachedOceanGrad: THREE.CanvasTexture | null = null;
/** Deep pelagic vertical gradient for seamless underwater backdrop & cutaway walls. */
export function getOceanGradientTexture(): THREE.CanvasTexture {
	if (cachedOceanGrad) return cachedOceanGrad;
	const W = 128;
	const H = 512;
	const [c, ctx] = makeCanvas(W, H);
	const g = ctx.createLinearGradient(0, 0, 0, H);
	g.addColorStop(0.0, '#3AC0F0');
	g.addColorStop(0.16, '#146F9F');
	g.addColorStop(0.45, '#083459');
	g.addColorStop(0.78, '#041A33');
	g.addColorStop(1.0, '#020B18');
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, W, H);
	cachedOceanGrad = new THREE.CanvasTexture(c);
	cachedOceanGrad.colorSpace = THREE.SRGBColorSpace;
	cachedOceanGrad.needsUpdate = true;
	return cachedOceanGrad;
}

let cachedIce: THREE.CanvasTexture | null = null;
/** Fractured crystalline glacial ice plate texture. */
export function getIceTexture(): THREE.CanvasTexture {
	if (cachedIce) return cachedIce;
	const S = 512;
	const [c, ctx] = makeCanvas(S, S);
	const img = ctx.createImageData(S, S);
	for (let y = 0; y < S; y++) {
		for (let x = 0; x < S; x++) {
			const u = x / S;
			const v = y / S;
			const n1 = fbm3(u * 5.2, v * 5.2, 0.3, 881, 4);
			const n2 = fbm3(u * 14.0, v * 14.0, 1.7, 997, 3);
			const ridge = 1.0 - Math.abs(n1 * 2 - 1);
			const crack = smoothstep(0.84, 0.97, ridge);
			const idx = (y * S + x) * 4;
			img.data[idx] = Math.round(lerp(95, 226, clamp(n2 * 0.6 + crack * 0.85, 0, 1)));
			img.data[idx + 1] = Math.round(lerp(168, 245, clamp(n2 * 0.5 + crack * 0.8, 0, 1)));
			img.data[idx + 2] = Math.round(lerp(220, 255, clamp(n2 * 0.4 + crack * 0.6, 0, 1)));
			img.data[idx + 3] = 255;
		}
	}
	ctx.putImageData(img, 0, 0);
	// Crisp fracture lines
	const rand = mulberry32(2026);
	ctx.strokeStyle = 'rgba(230,248,255,0.68)';
	for (let i = 0; i < 28; i++) {
		ctx.lineWidth = 0.8 + rand() * 2.2;
		ctx.beginPath();
		let px = rand() * S;
		let py = rand() * S;
		ctx.moveTo(px, py);
		const segs = 3 + Math.floor(rand() * 4);
		for (let s = 0; s < segs; s++) {
			px += (rand() - 0.5) * 140;
			py += (rand() - 0.5) * 140;
			ctx.lineTo(px, py);
		}
		ctx.stroke();
	}
	cachedIce = new THREE.CanvasTexture(c);
	cachedIce.wrapS = THREE.RepeatWrapping;
	cachedIce.wrapT = THREE.RepeatWrapping;
	cachedIce.colorSpace = THREE.SRGBColorSpace;
	cachedIce.needsUpdate = true;
	return cachedIce;
}

let cachedRock: THREE.CanvasTexture | null = null;
export function getRockTexture(): THREE.CanvasTexture {
	if (cachedRock) return cachedRock;
	const S = 512;
	const [c, ctx] = makeCanvas(S, S);
	const img = ctx.createImageData(S, S);
	for (let y = 0; y < S; y++) {
		for (let x = 0; x < S; x++) {
			const u = x / S;
			const v = y / S;
			const n = fbm3(u * 8, v * 12, 2.4, 557, 4);
			const strata = Math.sin(v * Math.PI * 14 + n * 4.2) * 0.5 + 0.5;
			const vGlow = smoothstep(0.86, 0.98, 1 - Math.abs(fbm3(u * 6, v * 6, 4.1, 701, 3) * 2 - 1));
			const idx = (y * S + x) * 4;
			const base = 18 + n * 34 + strata * 16;
			img.data[idx] = Math.round(clamp(base + vGlow * 140, 0, 255));
			img.data[idx + 1] = Math.round(clamp(base * 1.05 + vGlow * 45, 0, 255));
			img.data[idx + 2] = Math.round(clamp(base * 1.28 + vGlow * 10, 0, 255));
			img.data[idx + 3] = 255;
		}
	}
	ctx.putImageData(img, 0, 0);
	cachedRock = new THREE.CanvasTexture(c);
	cachedRock.wrapS = THREE.RepeatWrapping;
	cachedRock.wrapT = THREE.RepeatWrapping;
	cachedRock.colorSpace = THREE.SRGBColorSpace;
	cachedRock.needsUpdate = true;
	return cachedRock;
}

/** Deterministic starfield attribute buffers. */
export function buildStarfieldArrays(count: number, seed: number, innerR: number, outerR: number) {
	const rand = mulberry32(seed);
	const positions = new Float32Array(count * 3);
	const colors = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) {
		const u = rand();
		const v = rand();
		const theta = u * Math.PI * 2;
		const phi = Math.acos(2 * v - 1);
		const r = innerR + Math.pow(rand(), 0.72) * (outerR - innerR);
		positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
		positions[i * 3 + 1] = r * Math.cos(phi);
		positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

		const temp = rand();
		const bright = 0.55 + rand() * 0.45;
		if (temp < 0.62) {
			colors[i * 3] = 0.85 * bright;
			colors[i * 3 + 1] = 0.92 * bright;
			colors[i * 3 + 2] = 1.0 * bright;
		} else if (temp < 0.85) {
			colors[i * 3] = 1.0 * bright;
			colors[i * 3 + 1] = 0.88 * bright;
			colors[i * 3 + 2] = 0.70 * bright;
		} else {
			colors[i * 3] = 0.58 * bright;
			colors[i * 3 + 1] = 0.82 * bright;
			colors[i * 3 + 2] = 1.0 * bright;
		}
	}
	return {positions, colors};
}
