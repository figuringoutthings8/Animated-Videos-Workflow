"""Starter Blender script for a minimal vertical composition (run inside Blender)."""
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50  # proxy preview; set 100 only for approved final
scene.render.fps = 30
scene.frame_start = 1
scene.frame_end = 1800
scene.render.image_settings.file_format = 'PNG'
scene.world.color = (0.015, 0.02, 0.03)
# Add camera, subject, lighting and a shot-local animation here.
# Save as an incremented .blend file; render shots separately where practical.
