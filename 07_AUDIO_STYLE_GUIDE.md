# Audio Style Guide

## Synthesized narration (agent speech)

When the agent generates narration with the sandbox speech model: audition candidate voices on the episode's actual script excerpt before choosing one, so the voice fits the material. Deliver per the Voice section below and match the profile's language, audience and speaking rate; let tone follow each shot's narrative role. Save one file per shot as `07_AUDIO/narration/<SHOT_ID>.<ext>` and register with `tools/audio/narration.py apply` (it records provider/voice provenance, measures loudness, builds phrase-estimated captions, and warns on overruns). Act on warnings deliberately — speech is never auto-normalized, trimmed or speed-stretched by the pipeline.

## Voice
English narration: clear, close, calm-curious, natural, with intentional emphasis and enough space for ideas to land. Avoid overhyped delivery. Preserve intelligibility on phone speakers; record/edit in short clean phrases where possible. Narration timing is budgeted to the locked 60-second timeline.

## Music and effects
Use a restrained evolving bed, not a constant emotional instruction. Sound effects should clarify a physical action or evidence transition. Leave quiet when it increases tension or clarity. Use only original, licensed, or demonstrably permitted audio; log title/creator/license/source and attribution requirements in the episode audio plan.

## Technical mix
48 kHz timeline and AAC delivery. Aim for clean headroom, no clipping, intelligible dialogue, controlled low end and mono compatibility. A practical online target is around -14 to -16 LUFS integrated with true peak at or below -1 dBTP, adjusted for platform and source material; this is a target, not a substitute for listening. Duck music under dialogue. Check with headphones and small speakers. Keep stems and final mix separately.

## Deliverables
Narration, music, SFX, and mix stems with consistent names; record source/license, edit notes, sample rate, loudness measurement, and final mux verification.
