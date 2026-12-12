"""Minimal headless Blender scene smoke test; writes only to /tmp."""
import bpy, os
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
cube = bpy.context.object
cube.name = "StudioSmokeTest_Cube"
mat = bpy.data.materials.new("StudioSmokeTest_Material")
mat.diffuse_color = (0.95, 0.55, 0.12, 1.0)
cube.data.materials.append(mat)
scene = bpy.context.scene
try:
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
except TypeError:
    scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 270
scene.render.resolution_y = 480
scene.render.resolution_percentage = 25
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = '/tmp/missing_piece_blender_smoke.png'
# Add a camera and light, then render one still.
bpy.ops.object.camera_add(location=(3, -4, 3))
cam = bpy.context.object
scene.camera = cam
cam.rotation_euler = (0.85, 0, 0.65)
bpy.ops.object.light_add(type='AREA', location=(2, -3, 4))
bpy.context.object.data.energy = 450
scene.render.resolution_percentage = 100
bpy.ops.render.render(write_still=True)
print(f"SMOKE_TEST_OK Blender {bpy.app.version_string}: {scene.render.filepath}")
