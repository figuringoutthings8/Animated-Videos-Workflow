import React from 'react';
import {AbsoluteFill, Composition, Sequence, useCurrentFrame, interpolate} from 'remotion';
import {AnimatedTitle, Background, BackgroundGlow, BarChart, Caption, GrainOverlay, LowerThird, MapRoute, Palette, ProgressLine, SectionLabel, StatPill, WipeReveal} from '../components/Primitives';
import {FontLoader} from '../components/Fonts';
import {COMPONENT_REGISTRY} from '../registry/componentRegistry';
import {ThreeShot, defaultThreeProps} from './ThreeShot';
import {CosmicScene3D} from '../components/cosmic/CosmicScene3D';
import {CosmicDiagram2D} from '../components/cosmic/CosmicDiagram2D';
import {AtmosphereScene3D} from '../components/cosmic/AtmosphereScenes';
import {AtmosphereDiagram2D} from '../components/cosmic/AtmosphereDiagram2D';
import {OceanScene3D} from '../components/cosmic/OceanScene3D';
import {OceanDiagram2D} from '../components/cosmic/OceanDiagram2D';
import {VolcanoScene3D} from '../components/cosmic/VolcanoScene3D';
import {VolcanoDiagram2D} from '../components/cosmic/VolcanoDiagram2D';
import {CleopatraScene3D} from '../components/cosmic/CleopatraScene3D';
import {CleopatraDiagram2D} from '../components/cosmic/CleopatraDiagram2D';
import {GameShowScene3D} from '../components/cosmic/GameShowScene3D';
import {GameShowDiagram2D} from '../components/cosmic/GameShowDiagram2D';
import {BirthdayScene3D} from '../components/cosmic/BirthdayScene3D';
import {BirthdayDiagram2D} from '../components/cosmic/BirthdayDiagram2D';
import {SimpsonScene3D} from '../components/cosmic/SimpsonScene3D';
import {SimpsonDiagram2D} from '../components/cosmic/SimpsonDiagram2D';
import {HotelScene3D} from '../components/cosmic/HotelScene3D';
import {HotelDiagram2D} from '../components/cosmic/HotelDiagram2D';
import {ShipScene3D} from '../components/cosmic/ShipScene3D';
import {ShipDiagram2D} from '../components/cosmic/ShipDiagram2D';
import {MarsScene3D} from '../components/cosmic/MarsScene3D';
import {MarsDiagram2D} from '../components/cosmic/MarsDiagram2D';
import {VenusScene3D} from '../components/cosmic/VenusScene3D';
import {VenusDiagram2D} from '../components/cosmic/VenusDiagram2D';

type ShotProps = {title?:string; body?:string; description?:string; narration?:string; background?:string; foreground?:string; accent?:string; visual?:'text'|'chart'|'stat'; values?:number[]; labels?:string[]; statLabel?:string; statValue?:string; components?:Array<{id:string;props?:Record<string,unknown>}>};
const defaultProps: ShotProps={title:'A visual idea',body:'Replace this text with a shot-specific visual description.',background:'#101722',foreground:'#F3EBDD',accent:'#F4B544',visual:'text'};

export const GenericShot: React.FC<ShotProps> = (props) => {
 const {title='',body='',background,foreground,accent,visual='text',values=[30,55,42,86],labels=['A','B','C','D'],statLabel='Measure',statValue='42'}=props;
 const frame=useCurrentFrame(); const opacity=interpolate(frame,[0,8],[0,1],{extrapolateRight:'clamp'});
 const palette:Palette={background,foreground,accent};
 return <Background color={palette.background} style={{filter:'contrast(1.05) saturate(1.06)'}}><FontLoader/><BackgroundGlow color={palette.accent}/><AbsoluteFill style={{opacity,boxSizing:'border-box',padding:'14% 8%',display:'flex',flexDirection:'column',justifyContent:'safe center',gap:42}}>
   {props.components?.length ? props.components.map((item,i)=>{const registered=COMPONENT_REGISTRY[item.id];return registered?<React.Fragment key={`${item.id}-${i}`}>{registered.render(item.props??{})}</React.Fragment>:null;}) : <>
     <AnimatedTitle text={title} color={palette.foreground} accent={palette.accent} />
     {visual==='chart' ? <BarChart values={values} labels={labels} color={palette.accent}/> : visual==='stat' ? <StatPill label={statLabel??'Measure'} value={statValue??'42'} color={palette.accent}/> : null}
     {body ? <Caption text={body} color={palette.foreground}/> : null}
   </>}
 </AbsoluteFill><ProgressLine color={palette.accent}/><AbsoluteFill style={{background:'radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.36) 100%)',pointerEvents:'none'}}/><GrainOverlay/></Background>;
};

export const MotionGraphicsDemo: React.FC = () => <GenericShot title="A small idea, made visible" body="Reusable, data-driven graphics rendered frame by frame." visual="chart" values={[28,46,65,84]} labels={['1','2','3','4']}/>;

export const GalleryPanel: React.FC<React.PropsWithChildren<{label:string}>> = ({label,children}) => <Background><AbsoluteFill style={{padding:'12%',display:'flex',flexDirection:'column',justifyContent:'center',gap:48,color:'#F3EBDD'}}><SectionLabel text={`COMPONENT · ${label}`} />{children}</AbsoluteFill></Background>;

export const ComponentGallery: React.FC = () => <>
  <Sequence from={0} durationInFrames={60}><GalleryPanel label="Typography"><AnimatedTitle text="A reusable title"/><Caption text="A concise caption with configurable timing and colour."/></GalleryPanel></Sequence>
  <Sequence from={60} durationInFrames={60}><GalleryPanel label="Storytelling"><LowerThird label="Example label" title="Lower third"/></GalleryPanel></Sequence>
  <Sequence from={120} durationInFrames={60}><GalleryPanel label="Infographics"><BarChart values={[24,55,40,85]} labels={['A','B','C','D']}/><StatPill label="Example metric" value="42%"/></GalleryPanel></Sequence>
  <Sequence from={180} durationInFrames={60}><GalleryPanel label="Maps and transitions"><MapRoute points={[[10,75],[35,55],[64,63],[89,20]]}/><WipeReveal><Caption text={`Registry entries: ${Object.keys(COMPONENT_REGISTRY).length}`} fontSize={28}/></WipeReveal></GalleryPanel></Sequence>
</>;

export const Root: React.FC = () => <>
  <Composition id="GenericShot" component={GenericShot} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={defaultProps}/>
  <Composition id="ThreeShot" component={ThreeShot} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={defaultThreeProps}/>
  <Composition id="CosmicScene3D" component={CosmicScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'rogue_departure'}}/>
  <Composition id="CosmicDiagram2D" component={CosmicDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'energy_balance'}}/>
  <Composition id="AtmosphereScene3D" component={AtmosphereScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'doorway_skyfall'}}/>
  <Composition id="AtmosphereDiagram2D" component={AtmosphereDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'rayleigh_scatter'}}/>
  <Composition id="OceanScene3D" component={OceanScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{mode:'globe_currents'}}/>
		<Composition id="OceanDiagram2D" component={OceanDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{mode:'density_explain'}}/>
		<Composition id="VolcanoScene3D" component={VolcanoScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'snow_village'}}/>
		<Composition id="VolcanoDiagram2D" component={VolcanoDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'aerosol_cross_section'}}/>
		<Composition id="CleopatraScene3D" component={CleopatraScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'pyramid_timeline'}}/>
		<Composition id="CleopatraDiagram2D" component={CleopatraDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'proportional_timeline'}}/>
		<Composition id="GameShowScene3D" component={GameShowScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'stage_doors'}}/>
		<Composition id="GameShowDiagram2D" component={GameShowDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'probability_transfer'}}/>
		<Composition id="BirthdayScene3D" component={BirthdayScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'room_fill'}}/>
		<Composition id="BirthdayDiagram2D" component={BirthdayDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'equation_build'}}/>
		<Composition id="SimpsonScene3D" component={SimpsonScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'hospitals_side'}}/>
		<Composition id="SimpsonDiagram2D" component={SimpsonDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'distribution_bars'}}/>
		<Composition id="HotelScene3D" component={HotelScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'full_hotel'}}/>
		<Composition id="HotelDiagram2D" component={HotelDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'odd_even_lights'}}/>
		<Composition id="ShipScene3D" component={ShipScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'ocean_sail'}}/>
		<Composition id="ShipDiagram2D" component={ShipDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'continuity_material'}}/>
		<Composition id="MarsScene3D" component={MarsScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'damaged_landing'}}/>
		<Composition id="MarsDiagram2D" component={MarsDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'lungs_breath'}}/>
		<Composition id="VenusScene3D" component={VenusScene3D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{sceneMode:'venus_hero'}}/>
		<Composition id="VenusDiagram2D" component={VenusDiagram2D} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{diagramMode:'pressure_93x'}}/>
  <Composition id="MotionGraphicsDemo" component={MotionGraphicsDemo} durationInFrames={90} fps={30} width={540} height={960}/>
  <Composition id="ComponentGallery" component={ComponentGallery} durationInFrames={240} fps={30} width={540} height={960}/>
</>;

