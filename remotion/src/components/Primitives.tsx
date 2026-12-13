import React from 'react';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import grainUrl from '../assets/grain.png';
import {FONT_FAMILY} from './Fonts';

export type Palette = {background?: string; foreground?: string; accent?: string; muted?: string};
const defaults: Required<Palette> = {background:'#101722', foreground:'#F3EBDD', accent:'#F4B544', muted:'#738091'};

export const Background: React.FC<React.PropsWithChildren<{color?: string; style?: React.CSSProperties}>> = ({color=defaults.background,style,children}) => <AbsoluteFill style={{backgroundColor:color, overflow:'hidden', ...style}}>{children}</AbsoluteFill>;

export const AnimatedTitle: React.FC<{text: string; color?: string; accent?: string; fontSize?: number}> = ({text,color=defaults.foreground,accent=defaults.accent,fontSize=76}) => {
  const frame=useCurrentFrame(); const {fps}=useVideoConfig();
  const entrance=spring({frame,fps,config:{damping:18,stiffness:110}});
  const opacity=interpolate(frame,[0,Math.min(12,fps*0.5)],[0,1],{extrapolateRight:'clamp'});
  return <div style={{fontFamily:FONT_FAMILY,fontWeight:700,fontSize,lineHeight:1.08,color,opacity,transform:`translateY(${(1-entrance)*54}px)`,maxWidth:'90%',letterSpacing:-1.5}}><span style={{display:'inline-block',borderBottom:`4px solid ${accent}`,paddingBottom:6}}>{text}</span></div>;
};

export const Caption: React.FC<{text: string; color?: string; fontSize?: number}> = ({text,color=defaults.foreground,fontSize=38}) => {
  const frame=useCurrentFrame(); const opacity=interpolate(frame,[6,18],[0,1],{extrapolateRight:'clamp'});
  const rise=interpolate(frame,[6,24],[16,0],{extrapolateRight:'clamp',easing:Easing.out(Easing.cubic)});
  return <div style={{fontFamily:FONT_FAMILY,fontSize,lineHeight:1.32,color,opacity,transform:`translateY(${rise}px)`,maxWidth:'88%',fontWeight:500,textShadow:'0 2px 14px rgba(0,0,0,0.5)'}}>{text}</div>;
};

export const ProgressLine: React.FC<{color?: string}> = ({color=defaults.accent}) => {
  const frame=useCurrentFrame(); const {durationInFrames}=useVideoConfig();
  const width=interpolate(frame,[0,durationInFrames],[0,100],{extrapolateRight:'clamp'});
  return <div style={{position:'absolute',left:'7%',right:'7%',bottom:'4.5%',height:5,background:'rgba(255,255,255,.16)',borderRadius:4}}><div style={{height:'100%',width:`${width}%`,background:color,borderRadius:4}}/></div>;
};

export const StatPill: React.FC<{label: string; value: string; color?: string}> = ({label,value,color=defaults.accent}) => <div style={{display:'inline-flex',alignSelf:'flex-start',flexDirection:'column',gap:8,padding:'18px 24px',border:`2px solid ${color}`,borderRadius:16,color:defaults.foreground,fontFamily:FONT_FAMILY}}><span style={{fontSize:24,color:defaults.muted}}>{label}</span><strong style={{fontSize:44,color}}>{value}</strong></div>;

export const BarChart: React.FC<{values: number[]; labels?: string[]; color?: string}> = ({values,labels=[],color=defaults.accent}) => {
 const frame=useCurrentFrame(); const max=Math.max(1,...values);
 return <div style={{display:'flex',alignSelf:'center',alignItems:'end',gap:14,height:360,width:'88%',fontFamily:FONT_FAMILY}}>{values.map((v,i)=>{const h=interpolate(frame,[i*4,i*4+18],[0,v/max*88],{extrapolateRight:'clamp',easing:Easing.out(Easing.cubic)});return <div key={i} style={{flex:1,height:`${h}%`,background:color,borderRadius:'10px 10px 0 0',position:'relative'}}><span style={{position:'absolute',bottom:-36,left:0,right:0,textAlign:'center',color:defaults.foreground,fontSize:20}}>{labels[i]??String(i+1)}</span></div>})}</div>;
};

export const LowerThird: React.FC<{label:string; title:string; color?:string}> = ({label,title,color=defaults.accent}) => {
 const frame=useCurrentFrame(); const {fps}=useVideoConfig(); const enter=spring({frame,fps,config:{damping:20,stiffness:120}});
 return <div style={{display:'flex',gap:18,alignItems:'stretch',fontFamily:FONT_FAMILY,color:defaults.foreground,transform:`translateX(${(enter-1)*90}px)`,opacity:interpolate(frame,[0,8],[0,1],{extrapolateRight:'clamp'})}}><div style={{width:8,background:color,borderRadius:4}}/><div><div style={{fontSize:22,color,letterSpacing:2,textTransform:'uppercase'}}>{label}</div><div style={{fontSize:40,fontWeight:700,marginTop:6}}>{title}</div></div></div>;
};

export const SectionLabel: React.FC<{text:string; color?:string}> = ({text,color=defaults.accent}) => {
 const frame=useCurrentFrame();
 const opacity=interpolate(frame,[0,12],[0,1],{extrapolateRight:'clamp'});
 const rise=interpolate(frame,[0,16],[10,0],{extrapolateRight:'clamp',easing:Easing.out(Easing.cubic)});
 return <div style={{fontFamily:FONT_FAMILY,fontSize:22,fontWeight:700,letterSpacing:3,textTransform:'uppercase',color,opacity,transform:`translateY(${rise}px)`}}>{text}</div>;
};

export const MapRoute: React.FC<{points:Array<[number,number]>; color?:string}> = ({points,color='#55B8B0'}) => {
 const frame=useCurrentFrame(); const {durationInFrames}=useVideoConfig(); const path=points.map(([x,y])=>`${x},${y}`).join(' '); const reveal=interpolate(frame,[0,durationInFrames*.7],[500,0],{extrapolateRight:'clamp'});
 return <svg viewBox="0 0 100 100" style={{alignSelf:'center',width:'82%',maxHeight:500,overflow:'visible'}}><path d="M 5 12 H 95 M 5 32 H 95 M 5 52 H 95 M 5 72 H 95 M 25 4 V 95 M 50 4 V 95 M 75 4 V 95" fill="none" stroke="rgba(243,235,221,.10)" strokeWidth=".5"/><polyline points={path} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="500" strokeDashoffset={reveal}/>{points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="2.1" fill={i===points.length-1?color:defaults.foreground}/>)}</svg>;
};

 export const WipeReveal: React.FC<React.PropsWithChildren<{color?:string}>> = ({children,color=defaults.accent}) => {
 const frame=useCurrentFrame(); const p=interpolate(frame,[0,18],[0,100],{extrapolateRight:'clamp',easing:Easing.out(Easing.quad)});
 const wash=interpolate(frame,[14,26],[0.15,0],{extrapolateRight:'clamp'});
 return <div style={{position:'relative',clipPath:`inset(0 ${100-p}% 0 0)`}}><div style={{position:'absolute',inset:0,background:color,opacity:wash,pointerEvents:'none'}}/>{children}</div>;
};

/** Slow drifting warm glow that gives static frames depth without stealing focus. */
export const BackgroundGlow: React.FC<{color?: string}> = ({color=defaults.accent}) => {
 const frame=useCurrentFrame(); const {fps}=useVideoConfig(); const t=frame/Math.max(fps,1);
 const hex=/^#[0-9a-f]{6}$/i.test(color)?color:null;
 const rgba=hex?`${color}1F`:'rgba(244,181,68,0.12)';
 const x=50+20*Math.sin(t*0.45); const y=36+12*Math.sin(t*0.31+1.2);
 return <AbsoluteFill style={{background:`radial-gradient(54% 40% at ${x}% ${y}%, ${rgba} 0%, transparent 72%)`,pointerEvents:'none'}}/>;
};

/** Deterministic film grain: fixed noise tile scrolled per frame (no randomness at render time). */
export const GrainOverlay: React.FC<{opacity?: number}> = ({opacity=0.055}) => {
 const frame=useCurrentFrame();
 const x=(frame*37)%96; const y=(frame*53)%96;
 return <AbsoluteFill style={{backgroundImage:`url(${grainUrl})`,backgroundPosition:`${x}px ${y}px`,opacity,mixBlendMode:'overlay',pointerEvents:'none'}}/>;
};
