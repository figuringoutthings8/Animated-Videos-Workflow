"""Transparent deterministic storyboard heuristics. It is a fallback planner, not an LLM."""
from __future__ import annotations
import math, re
from collections import Counter

STOP=set("a an the and or but if then than of to in on at by with from for as is are was were be been being it its this that these those we they you i he she them their our your not no do does did have has had can could would should will may might into about over under through across very more most some any each other also just how what when where why who which whom whose all both either neither such so up down out off only own same too s t m re ve ll d".split())
ROLE_RULES=[
 ("HOOK",re.compile(r"\?|\b(mystery|strange|surprising|impossible|vanished|secret|unexpected|why|how can|what if|no one knows)\b",re.I)),
 ("CONCLUSION",re.compile(r"\b(so|therefore|in short|this means|ultimately|the lesson|today|next time|now we know|in conclusion)\b",re.I)),
 ("REVEAL",re.compile(r"\b(turns out|revealed|actually|the answer|what happened|but then|until|the missing|the key was|surprisingly)\b",re.I)),
 ("CONTRAST",re.compile(r"\b(however|unlike|whereas|instead|yet|but|on the other hand|rather than)\b",re.I)),
 ("EVIDENCE",re.compile(r"\b(evidence|study|research|record|document|measured|data|archaeolog|fossil|discovered|experiment|according to|found)\b",re.I)),
 ("EXPLANATION",re.compile(r"\b(because|therefore|mechanism|works|causes|means|process|how it|the reason|energy|force|equation)\b",re.I)),
 ("CONTEXT",re.compile(r"\b(century|years ago|in \d{3,4}|ancient|during|before|after|first|history|background|origin)\b",re.I)),
]
MATH=re.compile(r"\b(equation|geometry|geometric|proof|theorem|integral|derivative|matrix|vector|coordinate|function|algebra|probability|calculus|triangle|circle|orbit|angle|formula|slope|graph of)\b|[=+×÷√∑∫]",re.I)
DATA=re.compile(r"\b(chart|graph|statistic|percentage|percent|data|compare|comparison|timeline|map|route|country|border|distance|population|growth|trend|interface|screen|label|diagram|flowchart|steps)\b",re.I)
THREE_D=re.compile(r"\b(character|person|people|walk|runs|enters|turns|camera|room|building|city|battlefield|landscape|vehicle|machine|engine|object|sculpture|temple|ship|planet|molecule|reconstruction|environment|product|physical|rotate|opens|falls|flies|door|tool)\b",re.I)
ROLE_LABELS={"hook","reveal","conclusion","evidence","explanation","contrast","context","opening","development"}
# Generic nouns that make weak eyebrow labels even when they are the longest word.
GENERIC_LABELS={"character","characters","scene","scenes","moment","moments","video","story",
                "thing","things","part","parts","way","ways","first","second","another","some"}
LABEL_BLOCKLIST=ROLE_LABELS|GENERIC_LABELS
MIX=re.compile(r"\b(overlay|on top of|over the scene|layered|labels over|diagram over|combine the 3d)\b",re.I)
TRANSITION=re.compile(r"\b(meanwhile|later|next|then|but|instead|years later|cut to|zoom|reveal|transition)\b",re.I)


def split_units(script: str) -> list[str]:
    units=[]
    for para in re.split(r"\n\s*\n",script.strip()):
        units.extend(x.strip() for x in re.split(r"(?<=[.!?])\s+|\n+",para) if x.strip())
    return units

def keywords(text: str, limit=5) -> list[str]:
    words=re.findall(r"[A-Za-z][A-Za-z'-]{2,}",text.lower())
    counts=Counter(w for w in words if w not in STOP)
    return [w for w,_ in counts.most_common(limit)]

def classify_role(text: str, index: int, count: int) -> str:
    for role,pattern in ROLE_RULES:
        if pattern.search(text): return role
    if index==0: return "OPENING"
    if index==count-1: return "CONCLUSION"
    return "DEVELOPMENT"

def starter_three_scene(sentence: str, tags: list[str]) -> dict:
    """Deterministic cinematic starter scene for a `three` shot.

    Graded like a studio product shot: near-black stage, warm key + cool fill +
    warm rim, fog for depth, restrained brass/graphite materials and a slow camera
    drift. Agents edit it into a real 3D staging plan.
    """
    lead=(tags[0].title() if tags else "Idea")
    return {
        "background":"#0B0E13",
        "camera":{"position":[5.6,3.1,6.8],"look_at":[0,0.7,0],"fov":42,"motion":"orbit","speed":0.16},
        "lights":[
            {"type":"directional","position":[4.5,7,3.5],"intensity":1.25,"color":"#FFF4E6"},
            {"type":"directional","position":[-5,4,-3],"intensity":0.45,"color":"#7F9CC4"},
            {"type":"ambient","intensity":0.28,"color":"#2A3550"},
            {"type":"point","position":[0,3.6,-4],"intensity":16,"color":"#E8B865"},
        ],
        "fog":{"color":"#0B0E13","near":12,"far":55},
        # ground reaches past the fog far plane so its edge never shows in frame
        "ground":{"size":80,"color":"#0D1117","grid":True},
        "objects":[
            {"type":"box","position":[0,0.55,0],"scale":[1.6,1.1,1.6],"color":"#C9A227","metalness":0.8,"roughness":0.28,
             "animation":{"type":"spin","axis":"y","turns":0.6}},
            {"type":"sphere","position":[1.9,0.42,-0.6],"scale":0.75,"color":"#46526B","metalness":0.55,"roughness":0.45,
             "animation":{"type":"bob","amplitude":0.18,"speed":0.5}},
            {"type":"cylinder","position":[-1.9,0.45,-0.4],"scale":[0.5,0.85,0.5],"color":"#39414F","metalness":0.4,"roughness":0.55,
             "animation":{"type":"spin","axis":"y","turns":-0.5}},
            # floating dust motes: tiny, slow, deterministic — cinematic depth
            {"type":"sphere","position":[2.4,1.6,1.4],"scale":0.05,"color":"#E8B865","metalness":0.6,"roughness":0.35,"opacity":0.5,"emissive":"#E8B865","emissive_intensity":0.9,
             "animation":{"type":"bob","amplitude":0.3,"speed":0.2}},
            {"type":"sphere","position":[-2.2,2.1,0.8],"scale":0.04,"color":"#F3EBDD","metalness":0.5,"roughness":0.4,"opacity":0.4,"emissive":"#F3EBDD","emissive_intensity":0.85,
             "animation":{"type":"bob","amplitude":0.4,"speed":0.16}},
            {"type":"sphere","position":[1.2,2.6,-2.0],"scale":0.045,"color":"#E8B865","metalness":0.6,"roughness":0.35,"opacity":0.45,"emissive":"#E8B865","emissive_intensity":0.9,
             "animation":{"type":"bob","amplitude":0.35,"speed":0.24}},
            {"type":"sphere","position":[-1.5,1.4,2.2],"scale":0.035,"color":"#7F9CC4","metalness":0.5,"roughness":0.4,"opacity":0.4,"emissive":"#7F9CC4","emissive_intensity":0.8,
             "animation":{"type":"bob","amplitude":0.25,"speed":0.19}},
            {"type":"sphere","position":[3.0,2.4,-1.2],"scale":0.04,"color":"#F3EBDD","metalness":0.5,"roughness":0.4,"opacity":0.35,"emissive":"#F3EBDD","emissive_intensity":0.8,
             "animation":{"type":"bob","amplitude":0.45,"speed":0.14}},
        ],
        "hint":f"Starter scene for '{lead}'. Replace/extend objects (primitives or model_file GLBs from Sculta), restage the camera, and set narration-aligned motion: {sentence}",
    }

def recommend_renderer(text: str, role: str, enabled: list[str], override: str|None=None) -> dict:
    if override:
        return {"renderer":override,"recommended_renderer":override,"confidence":1.0,"reason":"Explicit user renderer override","alternatives":[]}
    if MATH.search(text):
        recommended="manim"; reason="Equations, geometry or mathematical mechanism are explicit"
    elif THREE_D.search(text):
        # Blender-free default: the Three.js renderer runs anywhere Node/Remotion run (agent sandboxes
        # included). Blender remains an explicit opt-in for workstation-grade character/lighting work.
        recommended="three"; reason="Physical staging, characters, objects, camera or environment benefit from 3D; routed to the sandbox-safe Three.js renderer"
    elif DATA.search(text):
        recommended="remotion"; reason="Text, data, maps or diagrams are efficiently expressed as reusable 2D graphics"
    else:
        recommended="remotion"; reason="Default to the lightest suitable renderer for conceptual/text-led visuals"
    confidence=0.82 if recommended!="remotion" else 0.63
    alternatives=[]
    if recommended=="three":
        alternatives.append({"renderer":"blender","reason":"Advanced character animation, sculpting, lighting or compositing on a Blender workstation; opt in per shot with set-renderer --renderer blender when doctor confirms Blender"})
    if MIX.search(text):
        alternatives.append({"renderer":"composite","reason":"Script explicitly suggests layered 3D plus explanatory overlay; configure layer sources before render"})
    if recommended not in enabled and recommended not in {"manual","composite"}:
        # The router can recommend an unavailable dependency, but keeps the recommendation visible.
        pass
    return {"renderer":recommended,"recommended_renderer":recommended,"confidence":confidence,"reason":reason,"alternatives":alternatives}

def infer_visual(text: str, role: str, tags: list[str]) -> dict:
    visual_type="map/timeline" if re.search(r"\b(map|route|country|century|years ago|timeline|in \d{3,4})\b",text,re.I) else "mathematical diagram" if MATH.search(text) else "staged 3D scene" if THREE_D.search(text) else "motion-graphics illustration"
    if role=="HOOK": intent="Create a strong visual question or unresolved contrast; withhold the answer for the next beat."
    elif role=="EVIDENCE": intent="Show a source-like artifact, observation, chart or clearly labeled evidence, not invented documentary proof."
    elif role=="EXPLANATION": intent="Animate a clear cause-and-effect or step-by-step mechanism; keep one concept on screen at a time."
    elif role=="REVEAL": intent="Resolve the visual gap with a controlled reveal or match cut; make the new interpretation legible."
    elif role=="CONCLUSION": intent="Return to the opening image or summarize the implication in one strong, uncluttered frame."
    elif role=="CONTRAST": intent="Use a visual comparison, split-screen, or contrasting camera/colour treatment."
    else: intent="Establish only the context needed for this beat; favour a single readable focal point."
    return {"type":visual_type,"direction":intent,"visual_terms":tags}

class LocalRulesProvider:
    provider_id="local_rules"
    def plan(self, script: str, project_config: dict, renderer_override: str|None=None) -> dict:
        units=split_units(script)
        if not units: raise ValueError("Script is empty")
        frames=int(project_config["total_frames"]); fps=float(project_config["fps"]); duration=float(project_config["duration_seconds"])
        if len(units)>frames:
            n=math.ceil(len(units)/frames); units=[" ".join(units[i:i+n]) for i in range(0,len(units),n)]
        storyboard_cfg=project_config.get("storyboard",{})
        audience=storyboard_cfg.get("intended_audience","general audience (editable)")
        wpm=float(storyboard_cfg.get("speaking_rate_wpm",145))
        roles=[classify_role(s,i,len(units)) for i,s in enumerate(units)]
        terms=keywords(script,8)
        estimate=sum(len(re.findall(r"\S+",s)) for s in units)/wpm*60
        timing_warning=None
        if estimate>duration*1.05: timing_warning=f"Estimated narration {estimate:.1f}s exceeds configured duration {duration:.1f}s at {wpm:.0f} wpm; adjust duration or script. The planner does not speed-stretch or delete narration."
        elif estimate<duration*.55: timing_warning=f"Estimated narration {estimate:.1f}s uses less than 55% of configured {duration:.1f}s; add planned visual holds or revise duration."
        weights=[]
        for sentence,role in zip(units,roles):
            word_count=max(1,len(re.findall(r"\S+",sentence)))
            importance=1.18 if role in {"HOOK","REVEAL","CONCLUSION"} else 1.06 if role in {"EVIDENCE","EXPLANATION","CONTRAST"} else 1.0
            weights.append(word_count*importance)
        raw=[frames*w/sum(weights) for w in weights]; lengths=[int(math.floor(x)) for x in raw]
        for idx in sorted(range(len(raw)),key=lambda i:raw[i]-lengths[i],reverse=True)[:frames-sum(lengths)]: lengths[idx]+=1
        # Largest-remainder can still leave a unit at 0 frames when count ≈ frames with
        # uneven weights; steal from the largest shot so every shot keeps >=1 frame.
        while any(n==0 for n in lengths):
            zero=lengths.index(0)
            donor=max(range(len(lengths)),key=lambda i:lengths[i])
            if lengths[donor]<=1:break
            lengths[donor]-=1;lengths[zero]=1
        enabled=list(project_config.get("tools",[]))+["remotion","three","blender","manim","composite","manual"]
        shots=[]; cursor=0; scene_n=0; scene_roles=[]; current_scene=None; count_in_scene=0
        for i,(sentence,role,nframes) in enumerate(zip(units,roles,lengths),1):
            new_scene=(current_scene is None or count_in_scene>=3 or role in {"REVEAL","CONCLUSION"} or (TRANSITION.search(sentence) and count_in_scene>=1))
            if new_scene:
                scene_n+=1; current_scene=f"SC{scene_n:03d}"; count_in_scene=0; scene_roles.append((current_scene,role))
            count_in_scene+=1
            start,end=cursor,cursor+nframes; cursor=end
            tags=keywords(sentence,5); visual=infer_visual(sentence,role,tags)
            route=recommend_renderer(sentence,role,enabled,renderer_override)
            chosen=route["renderer"]
            camera="" if chosen in {"manim","remotion"} else "Use a motivated, restrained camera move; keep the action inside project safe areas."
            if chosen=="manim": camera="Orthographic/diagrammatic; frame equations and labels with generous margins."
            if chosen=="remotion": camera="Screen-space motion; use controlled pan/scale only when it clarifies relationships."
            if chosen=="three": camera="Virtual 3D camera: motivated orbit/dolly/pan defined in scene.camera; keep the subject inside project safe areas."
            actor=bool(re.search(r"\b(character|person|people|speaker|walks|enters|says|asks|responds|dialogue)\b",sentence,re.I))
            environment=visual["type"] if chosen in {"blender","three","composite"} else "Flat/graphic background; select a project-specific map or diagram only if relevant."
            assets=[]
            if re.search(r"\b(map|country|route|city|region|border)\b",sentence,re.I): assets.append({"type":"map","description":"Accurate geographic base and source/period metadata if a historical map is required"})
            if re.search(r"\b(chart|data|percentage|study|measured|population)\b",sentence,re.I): assets.append({"type":"data","description":"Verified source data and units; do not invent values"})
            if actor: assets.append({"type":"character","description":"Character/figure only if needed; style and permissions/likeness limits to be reviewed"})
            seconds=(end-start)/fps
            action=f"{visual['direction']} Render as {visual['type']}; visual terms: {', '.join(tags) or 'conceptual idea'}."
            # Viewer-facing text only: internal role names (HOOK/REVEAL/...) belong in
            # storyboard fields, never on screen. A single strong keyword reads as a
            # professional eyebrow label above the caption; role-like and generic
            # words are filtered even when they occur in the script.
            eyebrow_words = [w for w in keywords(sentence, 4) if w not in LABEL_BLOCKLIST] or keywords(sentence, 4)
            eyebrow = max(eyebrow_words, key=len).upper() if eyebrow_words else ""
            shot_title = eyebrow
            component_ids = (["section_label", "caption"] if eyebrow else ["caption"]) if chosen == "remotion" else []
            component_props = (
                ([{"id": "section_label", "props": {"text": eyebrow}}] if eyebrow else [])
                + [{"id": "caption", "props": {"text": sentence}}]
                if chosen == "remotion" else []
            )
            if chosen=="three":
                renderer_config={"composition":"ThreeShot","props":{"title":shot_title,"body":sentence,"scene":starter_three_scene(sentence,tags)}}
            else:
                renderer_config={"composition":"GenericShot" if chosen=="remotion" else None,"props":{"title":shot_title,"body":sentence,"components":component_props}}
            transition="Motivated cut or graphic reveal" if role in {"REVEAL","CONTRAST"} or TRANSITION.search(sentence) else "Clean cut / continuation"
            if role=="HOOK": transition="Open on an unresolved visual; carry a visual question forward"
            shots.append({"scene_id":current_scene,"shot_id":f"S{i:03d}","start_frame":start,"end_frame":end,"estimated_duration_seconds":round(seconds,3),"narration":sentence,"dialogue":None,"scene_purpose":role.lower().replace("_"," "),"visual_description":f"{visual['type']}: {sentence}","detailed_visual_direction":action,"camera_direction":camera,"character_requirements":["Figure/character implied by script; no specific likeness inferred"] if actor else [],"background_environment_requirements":environment,"required_assets":assets,"assets":[],"dependencies":[],"animation_instructions":action,"transition_in":"Continue prior visual language" if i>1 else "Open immediately","transition_out":transition,"renderer":chosen,"recommended_renderer":route["recommended_renderer"],"renderer_confidence":route["confidence"],"renderer_reason":route["reason"],"renderer_alternatives":route["alternatives"],"renderer_override":renderer_override,"component_ids":component_ids,"renderer_config":renderer_config,"audio_requirements":["Narration; verify spoken duration against shot timing"],"subtitle_text":sentence,"continuity_notes":"Carry palette, subject placement and graphic grammar forward; review adjacent shots before approval.","output":f"08_RENDERS/shots/S{i:03d}.mp4","render_status":"PENDING"})
        # Assemble scene-level intervals from adjacent shots with matching scene_id.
        scenes=[]
        for sid,role in scene_roles:
            subset=[s for s in shots if s["scene_id"]==sid]
            scenes.append({"scene_id":sid,"title":f"{role.title()} beat","purpose":role.lower().replace("_"," "),"start_frame":subset[0]["start_frame"],"end_frame":subset[-1]["end_frame"],"shot_ids":[s["shot_id"] for s in subset],"continuity_notes":"Review visual continuity across this beat."})
        central=" ".join(terms[:4]).strip() or "Central idea not confidently inferred; edit this summary."
        arc=[s["scene_purpose"] for s in shots]
        return {"analysis":{"central_idea":central,"intended_audience":audience,"audience_source":"project config" if storyboard_cfg.get("intended_audience") else "deterministic default; editable","narrative_structure":arc,"estimated_narration_seconds":round(estimate,2),"configured_duration_seconds":duration,"speaking_rate_wpm":wpm,"timing_warning":timing_warning,"planning_mode":"DETERMINISTIC_RULES_NOT_AI","limitations":["Keyword heuristics are fallible; review meanings, facts, visual choices and timing before approval.","This planner does not conduct research, generate 3D assets, synthesize narration, or infer source truth."]},"scenes":scenes,"shots":shots}
