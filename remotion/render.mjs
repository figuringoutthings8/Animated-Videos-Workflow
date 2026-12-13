import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {createHash} from 'node:crypto';
import {readdir, readFile, mkdir, stat} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2);
function arg(name, fallback=null){const i=args.indexOf(`--${name}`);return i<0?fallback:args[i+1]??fallback;}
function required(name){const v=arg(name);if(!v)throw new Error(`Missing --${name}`);return v;}
async function hashDir(dir,hash){for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){if(entry.name==='.cache'||entry.name==='node_modules')continue;const full=path.join(dir,entry.name);if(entry.isDirectory())await hashDir(full,hash);else{hash.update(path.relative(HERE,full));hash.update(await readFile(full));}}}
async function getBundle(){
 const hash=createHash('sha256'); await hashDir(path.join(HERE,'src'),hash); hash.update(await readFile(path.join(HERE,'package.json'))); const key=hash.digest('hex').slice(0,16);
 const outDir=path.join(HERE,'.cache',`bundle-${key}`); await mkdir(path.dirname(outDir),{recursive:true});
 try {await stat(path.join(outDir,'index.html')); return outDir;} catch {}
 console.log(`Bundling Remotion entry (cache ${key})`);
 return await bundle({entryPoint:path.join(HERE,'src','index.tsx'),outDir});
}
 try{
 const output=path.resolve(required('output')); const width=Number(required('width')); const height=Number(required('height')); const fps=Number(required('fps')); const durationInFrames=Number(required('duration'));
 const id=arg('composition','GenericShot'); const propsFile=arg('props-file'); const inputProps=propsFile?JSON.parse(await readFile(path.resolve(propsFile),'utf8')):{};
 // Sandboxes that block the Chrome-for-Testing download host can point at any local Chromium/Chrome:
 // --browser-executable /path/to/chrome, or REMOTION_BROWSER_EXECUTABLE / ANIM_BROWSER_EXE env vars.
 const browserExecutable=arg('browser-executable')||process.env.REMOTION_BROWSER_EXECUTABLE||process.env.ANIM_BROWSER_EXE||undefined;
 if(!Number.isInteger(width)||!Number.isInteger(height)||!(fps>0)||!Number.isInteger(durationInFrames)||durationInFrames<1)throw new Error('Invalid output geometry, fps, or duration');
 await mkdir(path.dirname(output),{recursive:true}); const serveUrl=await getBundle();
 const composition=await selectComposition({serveUrl,id,inputProps,browserExecutable});
 // v4 selectComposition discovers registered metadata; apply project/shot overrides to the returned descriptor.
 Object.assign(composition,{width,height,fps,durationInFrames});
 await renderMedia({composition,serveUrl,codec:'h264',outputLocation:output,inputProps,crf:22,concurrency:2,browserExecutable,onProgress:({progress})=>{if(Math.round(progress*100)%10===0)process.stdout.write(`render ${Math.round(progress*100)}%\r`);}});
 const result=await stat(output); if(result.size<1024)throw new Error(`Rendered file unexpectedly small (${result.size} bytes)`);
 console.log(`\nREMOTION_RENDER_OK ${output} (${result.size} bytes)`);
}catch(error){console.error(error?.stack??error);process.exitCode=1;}
