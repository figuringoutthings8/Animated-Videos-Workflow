import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {useFrame} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GrainOverlay} from '../Primitives';
import {FontLoader} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';
import {DetailedEarth} from './CosmicScene3D';

export type OceanSceneMode =
	| 'descent_reveal'
	| 'globe_currents'
	| 'density_tank'
	| 'global_exchange'
	| 'north_atlantic_freshening'
	| 'regional_ecosystems'
	| 'currents_to_orbit';

export type OceanSceneProps = {
	mode?: OceanSceneMode;
	progressStart?: number;
	progressTotal?: number;
};

type Point3 = [number, number, number];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2;

const latLon = (lat: number, lon: number, radius = 1.74): Point3 => {
	const a = (lat * Math.PI) / 180;
	const b = (lon * Math.PI) / 180;
	return [radius * Math.cos(a) * Math.sin(b), radius * Math.sin(a), radius * Math.cos(a) * Math.cos(b)];
};

function CurrentPath({points,color,radius=0.025,opacity=0.94}:{points:Point3[];color:string;radius?:number;opacity?:number}) {
	const geometry=useMemo(()=>{
		const curve=new THREE.CatmullRomCurve3(points.map((point)=>new THREE.Vector3(...point)),false,'centripetal');
		return new THREE.TubeGeometry(curve,96,radius,8,false);
	},[points,radius]);
	return <mesh geometry={geometry}><meshBasicMaterial color={color} transparent opacity={opacity}/></mesh>;
}

const PATHS: Array<{color: string; points: Point3[]}> = [
	{color:'#ff6249', points:[[-5,38],[8,42],[24,48],[42,50],[58,45],[70,37],[78,26],[75,17]] .map(([a,b])=>latLon(a,b))},
	{color:'#ff8a54', points:[[-14,-52],[-5,-39],[8,-27],[22,-16],[34,-3],[42,10],[38,22]] .map(([a,b])=>latLon(a,b,1.78))},
	{color:'#40d8ff', points:[[-42,22],[-39,7],[-34,-8],[-28,-23],[-22,-39],[-18,-54],[-24,-68]] .map(([a,b])=>latLon(a,b,1.77))},
	{color:'#27aaff', points:[[15,134],[4,120],[-7,105],[-16,88],[-25,70],[-33,53],[-39,39]] .map(([a,b])=>latLon(a,b,1.76))},
];

function CameraRig({p, mode}: {p: number; mode: OceanSceneMode}) {
	useFrame(({camera}) => {
		const orbit = p * 0.42;
		if (mode === 'descent_reveal') {
			camera.position.set(0.15 + Math.sin(p * 1.1) * 0.24, 3.25 - ease(p) * 2.2, 7.8 - ease(p) * 1.25);
			camera.lookAt(0, 0.15 - ease(p) * 0.75, 0);
		} else if (mode === 'density_tank') {
			camera.position.set(-3.25 + ease(p) * 1.45, 1.1 + Math.sin(p * Math.PI) * 0.12, 7.0);
			camera.lookAt(0.1, 0.15, 0);
		} else if (mode === 'regional_ecosystems') {
			camera.position.set(-2.3 + p * 3.4, 1.25 + Math.sin(p * Math.PI) * 0.24, 8.3 - ease(p) * 0.55);
			camera.lookAt(0.15 + p * 0.4, 0.55, 0);
		} else if (mode === 'currents_to_orbit') {
			camera.position.set(Math.sin(orbit) * 1.4, 1.45 + ease(p) * 0.55, 7.6 + ease(p) * 1.0);
			camera.lookAt(0, 0.08 + ease(p) * 0.35, 0);
		} else {
			camera.position.set(Math.sin(orbit) * 0.9, 0.34 + Math.sin(p * Math.PI) * 0.1, 10.6 - ease(p) * 0.45);
			camera.lookAt(0, 0, 0);
		}
	});
	return null;
}

function AmbientParticles({p, count = 46, color = '#7be7ff'}: {p: number; count?: number; color?: string}) {
	const particles = useMemo(() => Array.from({length: count}, (_, i) => ({
		x: Math.sin(i * 12.9898) * 4.8,
		y: ((i * 0.61803398875) % 1) * 5.4 - 2.7,
		z: Math.cos(i * 3.117) * 2.3 - 0.4,
		s: 0.012 + ((i * 17) % 9) * 0.002,
		phase: i * 0.71,
	})), [count]);
	return <group>
		{particles.map((v, i) => <mesh key={i} position={[v.x + Math.sin(p * 2 + v.phase) * 0.12, v.y + Math.sin(p * 4 + v.phase) * 0.22, v.z]} scale={v.s}>
			<sphereGeometry args={[1, 8, 8]} />
			<meshBasicMaterial color={color} transparent opacity={0.28 + 0.18 * Math.sin(p * TAU + v.phase)} />
		</mesh>)}
	</group>;
}

function Globe({p, exchange = false, freshening = false}: {p: number; exchange?: boolean; freshening?: boolean}) {
	const pathPoints = useMemo(() => PATHS.map((path) => {
		const curve = new THREE.CatmullRomCurve3(path.points.map((q) => new THREE.Vector3(...q)), false, 'centripetal');
		return curve.getPoint(clamp01((p * 0.72 + 0.15) % 1)).toArray() as Point3;
	}), [p]);
	return <group rotation={[0.12, p * 0.4 - 0.15, 0.06]}>
		<DetailedEarth radius={1.72} rotY={0} sunDir={[-0.42,0.38,0.82]} sunStrength={1.05} cityStrength={0.28} atmoColor="#43d8ff" />
		{PATHS.map((path, i) => <CurrentPath key={i} points={path.points} color={path.color} radius={0.021 + (i % 2) * 0.007} />)}
		{exchange && PATHS.map((path, i) => <mesh key={`packet-${i}`} position={pathPoints[i]} scale={0.075}>
			<sphereGeometry args={[1, 16, 12]} />
			<meshBasicMaterial color={i === 0 ? '#ffd77c' : i === 1 ? '#78f1c5' : '#ff937b'} />
		</mesh>)}
		{freshening ? <group position={[0.02, 1.28, 1.36]} rotation={[0.75, 0, 0.06]}>
			<mesh scale={[0.7, 0.11 + 0.025 * Math.sin(p * TAU), 0.32]}>
				<sphereGeometry args={[1, 40, 24]} />
				<meshBasicMaterial color="#75eeff" transparent opacity={0.48} depthWrite={false} />
			</mesh>
			<mesh position={[0, -0.06, 0.025]} scale={[0.48, 0.06, 0.19]}>
				<sphereGeometry args={[1, 32, 20]} />
				<meshBasicMaterial color="#d1fbff" transparent opacity={0.3} depthWrite={false} />
			</mesh>
		</group> : null}
	</group>;
}

function WaterColumn({p}: {p: number}) {
	return <group>
		<mesh position={[0, 1.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[28, 14, 1, 1]} />
			<meshStandardMaterial color="#087eae" emissive="#065679" emissiveIntensity={0.6} roughness={0.24} metalness={0.28} transparent opacity={0.72} side={THREE.DoubleSide} />
		</mesh>
		{[-2.2, -1.1, 0, 1.1, 2.2].map((x, i) => <mesh key={i} position={[x, 1.48 + Math.sin(p * TAU + i) * 0.08, -0.5]} rotation={[-Math.PI / 2, 0, 0]}>
			<torusGeometry args={[1.65 + i * 0.17, 0.012, 6, 88]} />
			<meshBasicMaterial color={i % 2 ? '#4ee5ff' : '#ff6656'} transparent opacity={0.35} />
		</mesh>)}
		<mesh position={[-0.8, -0.6, 0]} scale={[0.75, 1.5, 0.7]}>
			<sphereGeometry args={[1, 40, 30]} />
			<meshBasicMaterial color="#24aee3" transparent opacity={0.22} depthWrite={false} />
		</mesh>
		<mesh position={[1.05, -0.65, -0.9]} scale={[0.65, 1.1, 0.55]}>
			<sphereGeometry args={[1, 32, 24]} />
			<meshBasicMaterial color="#e93e46" transparent opacity={0.12} depthWrite={false} />
		</mesh>
		<mesh position={[0, -2.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[28, 14]} />
			<meshStandardMaterial color="#101f36" emissive="#1b3853" emissiveIntensity={0.26} roughness={0.94} />
		</mesh>
		{Array.from({length: 13}, (_, i) => {
			const x = -2.8 + i * 0.46;
			const y = -0.3 - ((i * 7) % 9) * 0.15;
			return <mesh key={i} position={[x + Math.sin(p * 2 + i) * 0.05, y + p * 0.26, 0.46]} scale={[0.035, 0.035, 0.035]}>
				<sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#b5f7ff" transparent opacity={0.68} />
			</mesh>;
		})}
	</group>;
}

function DensityTank({p}: {p: number}) {
	return <group rotation={[0.02, -0.16 + p * 0.12, 0]}>
		{/* Glass chamber and softly lit stratified fluid bands */}
		<mesh position={[0, 0.1, 0]}>
			<boxGeometry args={[3.6, 4.5, 1.35]} />
			<meshPhysicalMaterial color="#b6e5f1" transparent opacity={0.045} roughness={0.12} metalness={0.1} side={THREE.DoubleSide} />
		</mesh>
		{[-1.74, 1.74].map((x) => <mesh key={x} position={[x, 0.1, 0]}>
			<boxGeometry args={[0.035, 4.62, 1.43]} /><meshStandardMaterial color="#b9f4ff" emissive="#4cc9e8" emissiveIntensity={0.32} roughness={0.18} metalness={0.5} />
		</mesh>)}
		{[-2.18, 2.38].map((y) => <mesh key={y} position={[0, y, 0]}>
			<boxGeometry args={[3.58, 0.045, 1.42]} /><meshStandardMaterial color="#c7f4ff" emissive="#55d4ea" emissiveIntensity={0.28} roughness={0.2} metalness={0.3} />
		</mesh>)}
		<mesh position={[0, -0.12, 0.02]}>
			<boxGeometry args={[3.38, 3.3, 1.02]} /><meshStandardMaterial color="#0877aa" emissive="#075078" emissiveIntensity={0.28} roughness={0.2} transparent opacity={0.38} depthWrite={false} />
		</mesh>
		<mesh position={[0, -0.72, 0.16]}>
			<boxGeometry args={[3.38, 2.2, 0.74]} /><meshStandardMaterial color="#126b91" emissive="#093c66" emissiveIntensity={0.34} roughness={0.2} transparent opacity={0.38} depthWrite={false} />
		</mesh>
		<mesh position={[0, 1.34 + 0.08 * Math.sin(p * TAU), 0.5]}>
			<boxGeometry args={[3.38, 0.82, 0.28]} /><meshBasicMaterial color="#f59a5d" transparent opacity={0.52} depthWrite={false} />
		</mesh>
		{/* Dense cool plume remains in front of the fluid layers so its descent reads clearly. */}
		<mesh position={[-0.54 + p * 0.25, 1.1 - ease(p) * 1.85, 0.78]} rotation={[0, 0, -0.12 + Math.sin(p * TAU) * 0.1]} scale={[0.29, 1.2, 0.13]}>
			<sphereGeometry args={[1, 40, 28]} /><meshBasicMaterial color="#33cfff" transparent opacity={0.84} depthWrite={false} />
		</mesh>
		<mesh position={[-0.36 + p * 0.28, -0.78 - ease(p) * 0.46, 0.82]} rotation={[0, 0, 0.4]} scale={[0.5, 0.21, 0.14]}>
			<sphereGeometry args={[1, 32, 20]} /><meshBasicMaterial color="#4ce2ff" transparent opacity={0.7} depthWrite={false} />
		</mesh>
		<mesh position={[0, 1.34, 0.8]} rotation={[0, 0, Math.sin(p * TAU) * 0.025]}>
			<boxGeometry args={[3.1, 0.045, 0.03]} /><meshBasicMaterial color="#ffcf9f" transparent opacity={0.78} />
		</mesh>
		{Array.from({length: 22}, (_, i) => {
			const x = -1.45 + (i % 8) * 0.42;
			const y = -1.75 + ((i * 13) % 37) * 0.09;
			return <mesh key={i} position={[x + Math.sin(p * TAU + i) * 0.12, y + p * (0.55 + (i % 4) * 0.08), 0.56]} scale={0.025 + (i % 3) * 0.007}>
				<sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#d7fcff" transparent opacity={0.56} />
			</mesh>;
		})}
	</group>;
}

function CoastScene({p}: {p: number}) {
	const landGeometry=useMemo(()=>{
		const shape=new THREE.Shape();
		shape.moveTo(-1.9,-1.35); shape.lineTo(1.85,-1.35); shape.lineTo(1.85,0.88);
		shape.quadraticCurveTo(1.32,0.76,0.88,0.42); shape.quadraticCurveTo(0.35,0.12,-0.12,0.36);
		shape.quadraticCurveTo(-0.62,0.62,-0.96,0.14); shape.quadraticCurveTo(-1.35,-0.06,-1.9,-0.42);
		shape.closePath();
		return new THREE.ExtrudeGeometry(shape,{depth:0.72,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:0.055,bevelThickness:0.08});
	},[]);
	return <group>
		<mesh position={[0, -1.75, -0.15]} rotation={[-0.12, 0, 0]}>
			<boxGeometry args={[12, 1.6, 3.4]} /><meshStandardMaterial color="#163848" roughness={0.95} />
		</mesh>
		<mesh geometry={landGeometry} position={[1.45,-0.42,-0.1]} rotation={[0,0,0.1]}>
			<meshStandardMaterial color="#526b55" roughness={0.9} emissive="#213b34" emissiveIntensity={0.24} />
		</mesh>
		{[-1.65, -0.92, -0.18, 0.58, 1.17].map((x, i) => <group key={i} position={[x, -1.1, 1.05]}>
			<mesh position={[0, 0.47, 0]} rotation={[0, 0, Math.sin(p * TAU + i) * 0.22]}>
				<cylinderGeometry args={[0.055, 0.13, 1.55 + (i % 2) * 0.48, 9]} /><meshStandardMaterial color={i % 2 ? '#54c0a0' : '#287c79'} roughness={0.72} emissive="#0b393e" emissiveIntensity={0.34} />
			</mesh>
			{[-0.3, 0.3].map((s) => <mesh key={s} position={[s, 0.7, 0.06]} rotation={[0, 0, s * 0.55]}>
				<sphereGeometry args={[0.14, 12, 8]} /><meshStandardMaterial color="#75d8ae" roughness={0.68} />
			</mesh>)}
		</group>)}
		{[-1.2, -0.12, 1.0].map((x, i) => <mesh key={i} position={[x + p * 0.4, -0.22 + Math.sin(p * TAU + i) * 0.12, 0.4]} rotation={[0, 0, 0.35]} scale={[0.34, 0.13, 0.12]}>
			<sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#7ccddd" roughness={0.48} emissive="#15536c" emissiveIntensity={0.3} />
		</mesh>)}
		{/* Living current, cloud movement, and fine rain strokes */}
		<CurrentPath points={[[-5,-0.6,0.5],[-3,-0.35,0.4],[-1.2,-0.48,0.25],[0.5,-0.7,0.1],[2.4,-0.5,-0.1],[4,-0.25,-0.2]]} color="#42cfff" radius={0.035} opacity={0.72} />
		{[-2.4,-1.35,-0.2,0.85,2.0,2.8].map((x,i)=><mesh key={i} position={[x + Math.sin(p*TAU+i)*0.1, 2.45 + Math.sin(p*TAU+i*0.7)*0.12, -0.5]} scale={[0.75,0.36,0.46]}>
			<sphereGeometry args={[1,20,12]} /><meshStandardMaterial color="#8db9d2" transparent opacity={0.28} roughness={1} />
		</mesh>)}
		{Array.from({length: 18},(_,i)=><mesh key={`rain-${i}`} position={[-2.8+(i%9)*0.65, 1.85-((i*11)%13)*0.19 + p*0.4, -0.42]} rotation={[0.12,0,0.08]}>
			<cylinderGeometry args={[0.009,0.009,0.2,5]} /><meshBasicMaterial color="#8ad9f4" transparent opacity={0.5} />
		</mesh>)}
	</group>;
}

function SpaceHandoff({p}: {p: number}) {
	const sun = new THREE.Vector3(-2.0, 1.65, -0.2);
	const orbit = useMemo(() => {
		const pts: THREE.Vector3[] = [];
		for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU; pts.push(new THREE.Vector3(Math.cos(a) * 3.15, 0.1 + Math.sin(a) * 0.9, -0.25)); }
		return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
	}, []);
	const pos = orbit.getPoint(0.73 + p * 0.16);
	return <group>
		<mesh position={sun.toArray() as Point3} scale={1.06}>
			<sphereGeometry args={[0.88,48,36]} /><meshBasicMaterial color="#fff0bc" />
		</mesh>
		<mesh position={sun.toArray() as Point3} scale={1.45}>
			<sphereGeometry args={[0.88,40,28]} /><meshBasicMaterial color="#ffb541" transparent opacity={0.1} side={THREE.BackSide} depthWrite={false} />
		</mesh>
		<DetailedEarth position={pos.toArray() as Point3} radius={0.55} rotY={p * 0.18} sunDir={[-0.8,0.25,0.5]} sunStrength={1.1} cityStrength={0.35} atmoColor="#58d9ff" />
		<mesh>
			<tubeGeometry args={[orbit,160,0.018,7,false]} /><meshBasicMaterial color="#f4b544" transparent opacity={0.78} />
		</mesh>
		<mesh position={pos.toArray() as Point3} scale={0.09}>
			<sphereGeometry args={[1,14,10]} /><meshBasicMaterial color="#ffd788" />
		</mesh>
	</group>;
}

const OceanWorld: React.FC<{mode: OceanSceneMode; p: number}> = ({mode,p}) => {
	const showGlobe = ['globe_currents','global_exchange','north_atlantic_freshening'].includes(mode);
	return <>
		<color attach="background" args={['#03101e']} />
		<fog attach="fog" args={['#06182a', 9, 22]} />
		<ambientLight intensity={0.8} color="#a5d8ee" />
		<hemisphereLight args={['#8be8ff','#071323',1.15]} />
		<directionalLight position={[4,5,5]} intensity={2.0} color="#eefbff" />
		<pointLight position={[-3,1,3]} intensity={18} color="#19bde7" distance={12} />
		<pointLight position={[3,-2,-3]} intensity={10} color="#ff594d" distance={10} />
		<CameraRig p={p} mode={mode} />
		<AmbientParticles p={p} count={mode==='density_tank'?34:48} color={mode==='currents_to_orbit'?'#ffe2a0':'#7be7ff'} />
		{mode === 'descent_reveal' ? <WaterColumn p={p} /> : null}
		{mode === 'density_tank' ? <DensityTank p={p} /> : null}
		{showGlobe ? <Globe p={p} exchange={mode==='global_exchange'} freshening={mode==='north_atlantic_freshening'} /> : null}
		{mode === 'regional_ecosystems' ? <CoastScene p={p} /> : null}
		{mode === 'currents_to_orbit' ? <>
			<group scale={1.0 - ease(p)*0.34} position={[0,-0.18,0]}><Globe p={p} /></group>
			<SpaceHandoff p={p} />
		</> : null}
	</>;
};

export const OceanScene3D: React.FC<OceanSceneProps> = (props) => {
	const frame = useCurrentFrame();
	const {durationInFrames,width,height} = useVideoConfig();
	const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
	const mode = props.mode ?? 'globe_currents';
	return <AbsoluteFill style={{overflow:'hidden', background:'radial-gradient(ellipse at 50% 40%, #0a3047 0%, #041320 48%, #020711 100%)'}}>
		<FontLoader />
		<ThreeCanvas width={width} height={height} camera={{position:[0,0,7.5],fov:40,near:0.1,far:60}} gl={{antialias:true,alpha:false}}>
			<OceanWorld mode={mode} p={p} />
		</ThreeCanvas>
		<AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 48%, rgba(2,7,17,0) 45%, rgba(2,7,17,0.42) 100%)',pointerEvents:'none'}} />
		<GlobalProgressBar startFrame={props.progressStart ?? 0} totalFrames={props.progressTotal ?? durationInFrames} color="#46d8f4" />
		<GrainOverlay opacity={0.045} />
	</AbsoluteFill>;
};
