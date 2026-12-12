import React from 'react';
import {AnimatedTitle, Background, BarChart, Caption, LowerThird, MapRoute, ProgressLine, SectionLabel, StatPill, WipeReveal} from '../components/Primitives';

type Field = {type:'string'|'number'|'boolean'|'number[]'|'string[]'|'point[]'|'color'; required?:boolean; description:string};
type Item = {id:string; category:string; description:string; fields:Record<string,Field>; render:(props:Record<string,unknown>)=>React.ReactElement};
const wrap=<P extends object>(Component:React.ComponentType<P>) => (props:Record<string,unknown>) => React.createElement(Component,props as P);
export const COMPONENT_REGISTRY: Record<string,Item>={
  animated_title:{id:'animated_title',category:'typography',description:'Spring entrance with accent underline.',fields:{text:{type:'string',required:true,description:'Title copy'},color:{type:'color',description:'Text color'},accent:{type:'color',description:'Underline color'},fontSize:{type:'number',description:'Pixel font size'}},render:wrap(AnimatedTitle)},
  caption:{id:'caption',category:'captions',description:'Readable paragraph/caption block with fade entrance.',fields:{text:{type:'string',required:true,description:'Caption text'},fontSize:{type:'number',description:'Pixel size'},color:{type:'color',description:'Text color'}},render:wrap(Caption)},
  lower_third:{id:'lower_third',category:'typography',description:'Configurable lower-third label/title.',fields:{label:{type:'string',required:true,description:'Short category label'},title:{type:'string',required:true,description:'Main title'},color:{type:'color',description:'Accent color'}},render:wrap(LowerThird)},
  bar_chart:{id:'bar_chart',category:'infographics',description:'Animated vertical bar chart.',fields:{values:{type:'number[]',required:true,description:'Numeric values'},labels:{type:'string[]',description:'Category labels'},color:{type:'color',description:'Bar color'}},render:wrap(BarChart)},
  statistic:{id:'statistic',category:'infographics',description:'Label and highlighted statistic.',fields:{label:{type:'string',required:true,description:'Measure name'},value:{type:'string',required:true,description:'Display value'},color:{type:'color',description:'Accent color'}},render:wrap(StatPill)},
  map_route:{id:'map_route',category:'maps',description:'SVG route line over a schematic grid; not a factual basemap.',fields:{points:{type:'point[]',required:true,description:'Normalized points [x,y] from 0 to 100'},color:{type:'color',description:'Route color'}},render:wrap(MapRoute)},
  section_label:{id:'section_label',category:'labels',description:'Short uppercase section label.',fields:{text:{type:'string',required:true,description:'Label copy'},color:{type:'color',description:'Label color'}},render:wrap(SectionLabel)},
  progress_line:{id:'progress_line',category:'storytelling',description:'Timeline progress marker.',fields:{color:{type:'color',description:'Progress color'}},render:wrap(ProgressLine)},
  background:{id:'background',category:'backgrounds',description:'Full-frame configurable color layer.',fields:{color:{type:'color',description:'Background color'}},render:wrap(Background)},
  wipe_reveal:{id:'wipe_reveal',category:'transitions',description:'Frame-timed clip-path reveal; accepts nested children in authored compositions.',fields:{color:{type:'color',description:'Reveal wash color'}},render:wrap(WipeReveal)},
};

export function validateComponentProps(id:string,props:Record<string,unknown>):string[]{
  const item=COMPONENT_REGISTRY[id]; if(!item)return [`Unknown component: ${id}`]; const issues:string[]=[];
  for(const [name,field] of Object.entries(item.fields)){
    const value=props[name]; if(value===undefined||value===null){if(field.required)issues.push(`${id}.${name} is required`);continue;}
    const valid=field.type==='number[]'?Array.isArray(value)&&value.every(Number.isFinite):field.type==='string[]'?Array.isArray(value)&&value.every(x=>typeof x==='string'):field.type==='point[]'?Array.isArray(value)&&value.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)):field.type==='color'?typeof value==='string':typeof value===field.type;
    if(!valid)issues.push(`${id}.${name} must be ${field.type}`);
  }
  return issues;
}
