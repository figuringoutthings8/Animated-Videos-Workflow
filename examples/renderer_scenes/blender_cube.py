"""Blender-authored test scene generator. Invoked by the pipeline inside Blender, not CPython."""
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.ops.mesh.primitive_cube_add(size=1.6,location=(0,0,0))
cube=bpy.context.object; cube.name='DemoCube'
mat=bpy.data.materials.new('DemoMaterial'); mat.diffuse_color=(0.12,0.62,0.78,1); cube.data.materials.append(mat)
cube.rotation_euler=(0,0,0); cube.keyframe_insert(data_path='rotation_euler',frame=1)
cube.rotation_euler=(0.4,0.7,6.28); cube.keyframe_insert(data_path='rotation_euler',frame=72)
bpy.ops.object.camera_add(location=(3,-5,3)); cam=bpy.context.object; cam.rotation_euler=(1.05,0,0.55); scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(1,-3,4)); bpy.context.object.data.energy=550; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=4
scene.world.color=(0.025,0.03,0.05)
