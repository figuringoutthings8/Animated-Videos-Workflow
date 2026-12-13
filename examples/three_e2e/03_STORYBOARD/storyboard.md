# Storyboard — Three E2E

**Status:** APPROVED | **Provider:** local_rules | **Mode:** DETERMINISTIC_RULES_NOT_AI

**Central idea (heuristic):** ancient character enters room
**Audience:** general audience (editable)
**Narration estimate:** 8.28 s / configured 3.0 s

> **Timing warning:** Estimated narration 8.3s exceeds configured duration 3.0s at 145 wpm; adjust duration or script. The planner does not speed-stretch or delete narration.

**Review note:** Keyword heuristics are fallible; review meanings, facts, visual choices and timing before approval. This planner does not conduct research, generate 3D assets, synthesize narration, or infer source truth.

## SC001 — Context beat
Purpose: context | Frames [0,72) | 0.00–3.00s

Review visual continuity across this beat.

### S001 · THREE · context
Frames [0,50) · 2.08s · route confidence 0.82
**Narration/dialogue:** A character enters the ancient room and turns the ancient object on the pedestal.
**Visual:** staged 3D scene: A character enters the ancient room and turns the ancient object on the pedestal.
**Direction:** Establish only the context needed for this beat; favour a single readable focal point. Render as staged 3D scene; visual terms: ancient, character, enters, room, turns.
**Camera:** Virtual 3D camera: motivated orbit/dolly/pan defined in scene.camera; keep the subject inside project safe areas.
**Characters:** Figure/character implied by script; no specific likeness inferred
**Environment:** staged 3D scene
**Assets:** [{"type": "character", "description": "Character/figure only if needed; style and permissions/likeness limits to be reviewed"}]
**Animation:** Establish only the context needed for this beat; favour a single readable focal point. Render as staged 3D scene; visual terms: ancient, character, enters, room, turns.
**Transitions:** Open immediately → Clean cut / continuation
**Renderer rationale:** Physical staging, characters, objects, camera or environment benefit from 3D; routed to the sandbox-safe Three.js renderer
**Subtitle:** A character enters the ancient room and turns the ancient object on the pedestal.
**Audio:** Narration; verify spoken duration against shot timing
**Continuity:** Carry palette, subject placement and graphic grammar forward; review adjacent shots before approval.

### S002 · REMOTION · explanation
Frames [50,72) · 0.92s · route confidence 0.63
**Narration/dialogue:** The chart shows the mechanism clearly.
**Visual:** motion-graphics illustration: The chart shows the mechanism clearly.
**Direction:** Animate a clear cause-and-effect or step-by-step mechanism; keep one concept on screen at a time. Render as motion-graphics illustration; visual terms: chart, shows, mechanism, clearly.
**Camera:** Screen-space motion; use controlled pan/scale only when it clarifies relationships.
**Characters:** None inferred
**Environment:** Flat/graphic background; select a project-specific map or diagram only if relevant.
**Assets:** [{"type": "data", "description": "Verified source data and units; do not invent values"}]
**Animation:** Animate a clear cause-and-effect or step-by-step mechanism; keep one concept on screen at a time. Render as motion-graphics illustration; visual terms: chart, shows, mechanism, clearly.
**Transitions:** Continue prior visual language → Clean cut / continuation
**Renderer rationale:** Text, data, maps or diagrams are efficiently expressed as reusable 2D graphics
**Subtitle:** The chart shows the mechanism clearly.
**Audio:** Narration; verify spoken duration against shot timing
**Continuity:** Carry palette, subject placement and graphic grammar forward; review adjacent shots before approval.

---
The manifest is canonical. Edit production_manifest.json for shot/timing/renderer/assets; this Markdown is a review view. Explicit approval is required; any substantive manifest edit invalidates its approval digest.
