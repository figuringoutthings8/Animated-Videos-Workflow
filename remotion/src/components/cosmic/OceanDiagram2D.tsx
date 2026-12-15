import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {GrainOverlay} from '../Primitives';
import {FontLoader, FONT_FAMILY} from '../Fonts';
import {GlobalProgressBar} from './CosmicDiagram2D';

export type OceanDiagramMode = 'density_explain' | 'ecosystem_link' | 'component_change' | 'regional_consequences';
export type OceanDiagramProps = {mode?: OceanDiagramMode; progressStart?: number; progressTotal?: number};
const clamp = (v:number) => Math.max(0,Math.min(1,v));
const ease = (v:number) => {const x=clamp(v);return x*x*(3-2*x);};
const TAU = Math.PI * 2;

const FlowLine: React.FC<{d:string;color:string;width?:number;p:number;delay?:number;dash?:string;opacity?:number}> = ({d,color,width=8,p,delay=0,dash='900',opacity=0.92}) => {
	const draw=ease((p-delay)/(1-delay));
	return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${Number(dash)*draw} ${dash}`} opacity={opacity} />;
};

const Particles: React.FC<{p:number;color:string;count?:number}> = ({p,color,count=20}) => <g>
	{Array.from({length:count},(_,i)=>{
		const x=80+((i*137)%920);
		const y=240+((i*83)%1210);
		const drift=((p*180+i*29)%150);
		return <circle key={i} cx={x+Math.sin(p*6+i)*10} cy={y-drift} r={2+(i%3)} fill={color} opacity={0.17+(i%4)*0.08}/>;
	})}
</g>;

const DensityDiagram: React.FC<{p:number}> = ({p}) => <>
	<defs>
		<linearGradient id="warm-layer" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#ffab67" stopOpacity="0.58"/><stop offset="1" stopColor="#ef7049" stopOpacity="0.18"/></linearGradient>
		<linearGradient id="cold-layer" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#168cc6" stopOpacity="0.22"/><stop offset="1" stopColor="#075084" stopOpacity="0.56"/></linearGradient>
		<filter id="soft-glow"><feGaussianBlur stdDeviation="18"/></filter>
	</defs>
	<rect x="76" y="360" width="928" height="960" rx="40" fill="url(#cold-layer)" stroke="#6de6ff" strokeOpacity="0.3" strokeWidth="3"/>
	<path d="M78 520 C230 490 340 552 500 520 C660 488 822 552 1002 514 L1002 700 L78 700Z" fill="url(#warm-layer)"/>
	<path d="M84 532 C245 502 346 554 510 527 C682 497 829 554 998 520" fill="none" stroke="#ffd09b" strokeOpacity="0.65" strokeWidth="5"/>
	<ellipse cx="515" cy={560+ease(p)*510} rx="110" ry="210" fill="#23c9ff" opacity="0.14" filter="url(#soft-glow)"/>
	<FlowLine d={`M430 560 C${410-22*ease(p)} 700 ${470+30*ease(p)} 900 500 1110 C525 1230 645 1270 760 1250`} color="#44dfff" width={24} p={p} delay={0.02}/>
	<FlowLine d="M200 590 C350 610 650 610 870 570" color="#ff7655" width={12} p={p} delay={0.22}/>
	<FlowLine d="M800 1230 C600 1288 340 1270 208 1190" color="#4bbcff" width={14} p={p} delay={0.46}/>
	{Array.from({length:14},(_,i)=><circle key={i} cx={430+Math.sin(p*5+i*.8)*13} cy={580+((i*101+p*260)%690)} r={5+(i%3)} fill={i%3?'#c6f7ff':'#ffe1b0'} opacity={.45+(i%4)*.1}/>)}
	<path d="M120 1490 C330 1430 720 1492 960 1442" fill="none" stroke="#1a4963" strokeWidth="90" opacity="0.58"/>
</>;

const EcosystemDiagram: React.FC<{p:number}> = ({p}) => <>
	<defs><linearGradient id="coast-ocean" x1="0" x2="1"><stop stopColor="#06213c"/><stop offset="1" stopColor="#116b83"/></linearGradient></defs>
	<path d="M0 0H1080V1920H0Z" fill="url(#coast-ocean)"/>
	<path d="M0 1050 C140 1010 205 1080 304 1040 C390 1007 418 940 478 922 C530 905 570 970 623 1000 C686 1037 758 1008 823 1041 C896 1078 1003 1024 1080 1064 V1920H0Z" fill="#183a3b"/>
	<path d="M0 1050 C140 1010 205 1080 304 1040 C390 1007 418 940 478 922 C530 905 570 970 623 1000 C686 1037 758 1008 823 1041 C896 1078 1003 1024 1080 1064" fill="none" stroke="#a4d08e" strokeWidth="7" strokeOpacity=".76"/>
	<FlowLine d="M80 1270 C250 1110 375 1180 510 1290 C660 1410 810 1260 1000 1155" color="#ff795c" width={13} p={p} delay={0.05}/>
	<FlowLine d="M55 1490 C220 1390 350 1410 492 1480 C680 1570 822 1450 1020 1370" color="#55dfff" width={10} p={p} delay={0.28}/>
	{[190,310,430,560,700,820,940].map((x,i)=><g key={i} transform={`translate(${x} ${1010+(i%3)*42})`}>
		<path d={`M0 0 Q${-18+Math.sin(p*5+i)*15} -${130+i%2*35} -24 -210 M0 0 Q${20+Math.sin(p*5+i+1)*15} -150 34 -245 M0 0 Q-6 -130 0 -285`} fill="none" stroke={i%2?'#3eb99d':'#73d0a6'} strokeWidth="12" strokeLinecap="round"/>
		<ellipse cx={Math.sin(p*3+i)*32} cy={-92-i%2*20} rx="23" ry="9" fill="#a6e1bc" opacity=".72"/>
	</g>)}
	{[0,1,2,3,4].map((i)=><g key={i} transform={`translate(${130+i*180+Math.sin(p*4+i)*70} ${1200+i%2*210})`} opacity=".88">
		<path d="M-34 0 Q0 -22 34 0 Q0 25 -34 0Z" fill="#b5ebed"/><path d="M-15 0 L-38 -17 L-35 18Z" fill="#83d9e5"/><circle cx="22" cy="-3" r="3" fill="#05283b"/>
	</g>)}
	<g opacity={0.26+0.18*Math.sin(p*TAU)}>
		<path d="M590 480 Q660 420 720 478 Q780 415 846 480 Q910 460 942 520 H585Z" fill="#c1e8fa"/>
		{[632,700,770,830,900].map((x,i)=><path key={i} d={`M${x} 510 l${-5+i%3*3} ${90+Math.sin(p*TAU+i)*18}`} stroke="#86d8f5" strokeWidth="5" opacity=".68"/>)}
	</g>
	<Particles p={p} color="#b7f4ff" count={26}/>
</>;

const ComponentMap: React.FC<{p:number}> = ({p}) => <>
	<defs><radialGradient id="map-glow"><stop stopColor="#125674"/><stop offset="1" stopColor="#03101f"/></radialGradient></defs>
	<rect width="1080" height="1920" fill="url(#map-glow)"/>
	<g fill="#1a3e4b" stroke="#42717a" strokeOpacity=".42" strokeWidth="4">
		<path d="M82 335 L185 230 312 250 365 330 330 425 278 487 266 598 208 668 155 610 128 500 88 430Z"/>
		<path d="M270 745 L350 774 386 870 362 982 329 1108 285 1178 255 1080 244 952 222 850Z"/>
		<path d="M468 345 L536 267 650 284 748 342 826 324 920 385 956 465 890 530 820 515 772 590 700 575 652 520 570 550 508 480Z"/>
		<path d="M548 650 L618 657 670 730 654 840 618 963 568 1040 532 963 514 860 492 758Z"/>
		<path d="M750 1130 L830 1092 908 1128 970 1202 938 1280 865 1270 818 1310 764 1250Z"/>
	</g>
	<FlowLine d="M230 620 C360 540 415 420 542 385 C660 350 760 400 826 505 C870 580 835 710 730 770" color="#ff6b54" width={18} p={p} delay={0.04}/>
	<FlowLine d="M730 770 C610 850 520 1020 470 1160 C410 1320 320 1420 212 1480" color="#48ddff" width={15} p={p} delay={0.28}/>
	<FlowLine d="M835 1220 C755 1370 650 1480 500 1508 C380 1532 295 1510 208 1480" color="#67aaff" width={12} p={p} delay={0.54}/>
	<FlowLine d="M485 1180 C625 1240 770 1235 865 1190" color="#53c9bc" width={10} p={p} delay={0.66} opacity={.72}/>
	{Array.from({length:28},(_,i)=>{
		const x=122+((i*137)%840), y=310+((i*191)%1260);
		return <circle key={i} cx={x+Math.sin(p*3+i)*7} cy={y+Math.cos(p*4+i)*7} r={3+(i%4)} fill={i%3?'#8ee6ee':'#ffd08a'} opacity=".37"/>;
	})}
	<g opacity={interpolate(p,[.28,.42,.82,.94],[0,1,1,0],{extrapolateRight:'clamp'})}>
		<rect x="310" y="1585" width="460" height="62" rx="31" fill="rgba(4,20,33,.72)" stroke="rgba(113,222,241,.28)"/>
		<text x="540" y="1627" textAnchor="middle" fill="#bceefa" fontFamily={FONT_FAMILY} fontSize="27" letterSpacing="2">ILLUSTRATIVE PATHWAYS</text>
	</g>
	<Particles p={p} color="#85e9ff" count={22}/>
</>;

const ConsequenceMosaic: React.FC<{p:number}> = ({p}) => <>
	<rect width="1080" height="1920" fill="#061321"/>
	<path d="M0 940 Q540 1020 1080 940" fill="none" stroke="#80cfe7" strokeOpacity=".22" strokeWidth="3"/>
	<path d="M540 250 Q490 960 540 1665" fill="none" stroke="#80cfe7" strokeOpacity=".2" strokeWidth="3"/>
	{/* Rainfall: moving cloud and rain */}
	<g transform={`translate(${100+p*150} 450)`}>
		<path d="M0 25 Q10 -28 62 -22 Q86 -82 151 -47 Q205 -71 227 -15 Q269 -18 282 25Z" fill="#5c8092" opacity=".82"/>
		{[42,95,151,203,248].map((x,i)=>{const fall=(p*125+i*27)%125;return <path key={i} d={`M${x} ${42+fall} l${-4+i%3*2} 56`} stroke="#70d9f4" strokeWidth="7" strokeLinecap="round" opacity=".68"/>;})}
	</g>
	{/* Temperature: flowing warm/cool bands */}
	<g transform={`translate(${545+p*65} 300)`}>
		{[0,1,2,3].map((i)=><path key={i} d={`M0 ${70+i*92} C${100+Math.sin(p*TAU+i)*24} ${20+i*95} ${230+Math.cos(p*TAU+i)*24} ${145+i*68} 420 ${50+i*88}`} fill="none" stroke={i%2?'#39c4ef':'#ff8364'} strokeWidth="28" opacity={.34+0.12*Math.sin(p*TAU+i)}/>)}
		<circle cx={60+p*300} cy="205" r="21" fill="#f6cb89" opacity=".8"/>
	</g>
	{/* Ecosystem: kelp and fish */}
	<g transform="translate(35 1065)">
		{[0,1,2,3,4].map((i)=><path key={i} d={`M${75+i*75} 320 Q${40+i*75+Math.sin(p*TAU+i)*42} 180 ${65+i*75+Math.sin(p*TAU+i*0.6)*30} 70 Q${92+i*75+Math.cos(p*TAU+i)*28} 20 ${55+i*75} -45`} fill="none" stroke="#51be9d" strokeWidth="13" strokeLinecap="round"/>)}
		{[0,1,2].map((i)=><g key={i} transform={`translate(${70+i*130+Math.sin(p*4+i)*75} ${190+i%2*60})`}><path d="M-35 0 Q0 -24 35 0 Q0 24 -35 0Z" fill="#91e0e9"/><path d="M-15 0 L-40 -17 L-37 16Z" fill="#68c2d8"/></g>)}
	</g>
	{/* Food/fisheries: small boat silhouette and living current */}
	<g transform={`translate(${550+p*70} 1170)`}>
		<path d="M40 198 L390 198 L345 260 L92 260Z" fill="#9cb3bf"/>
		<path d="M218 186 L218 70 L309 186Z" fill="#dce9e8" opacity=".72"/>
		<path d="M224 64 L224 195" stroke="#f1c97b" strokeWidth="9"/>
		<path d="M0 320 C120 270 210 360 340 310 C420 280 480 290 520 310" fill="none" stroke="#40d8f4" strokeWidth="14" opacity=".72"/>
		{[0,1,2,3,4].map(i=><circle key={i} cx={40+i*110+Math.sin(p*5+i)*18} cy={370+i%2*28} r="8" fill="#c5e7ec" opacity=".7"/>)}
	</g>
	<Particles p={p} color="#b0eefa" count={18}/>
</>;

export const OceanDiagram2D: React.FC<OceanDiagramProps> = (props) => {
	const frame=useCurrentFrame();
	const {durationInFrames}=useVideoConfig();
	const p=durationInFrames>1?frame/(durationInFrames-1):0;
	const mode=props.mode??'density_explain';
	const drift=interpolate(p,[0,1],[2.8,-2.8],{easing:Easing.inOut(Easing.cubic)});
	return <AbsoluteFill style={{overflow:'hidden',background:'radial-gradient(ellipse at 50% 42%, #0c3045 0%, #061827 52%, #020914 100%)'}}>
		<FontLoader/>
		<svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{position:'absolute',inset:0,transform:`scale(${1.015+Math.sin(p*Math.PI)*0.018}) translateX(${drift}%)`}}>
			{mode==='density_explain'?<DensityDiagram p={p}/>:null}
			{mode==='ecosystem_link'?<EcosystemDiagram p={p}/>:null}
			{mode==='component_change'?<ComponentMap p={p}/>:null}
			{mode==='regional_consequences'?<ConsequenceMosaic p={p}/>:null}
		</svg>
		<AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 48%, rgba(2,7,17,0) 48%, rgba(2,7,17,0.36) 100%)',pointerEvents:'none'}}/>
		<GlobalProgressBar startFrame={props.progressStart??0} totalFrames={props.progressTotal??durationInFrames} color="#46d8f4"/>
		<GrainOverlay opacity={0.045}/>
	</AbsoluteFill>;
};
