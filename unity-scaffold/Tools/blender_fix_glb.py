# Blender headless: blender -b --python blender_fix_glb.py -- in.glb out.glb target_tris
import bpy,sys
argv=sys.argv[sys.argv.index('--')+1:]; src,dst=argv[0],argv[1]; target=int(argv[2]) if len(argv)>2 else 20000
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in bpy.context.scene.objects:
    if o.type!='MESH': continue
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    tris=sum(len(p.vertices)-2 for p in o.data.polygons)
    if tris>target:
        m=o.modifiers.new('LOD_decimate','DECIMATE'); m.ratio=max(.05,target/tris)
        bpy.ops.object.modifier_apply(modifier=m.name)
    for mat in o.data.materials:
        if mat: mat.use_backface_culling=True
    o.select_set(False)
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_apply=True)
print('EXPORTED',dst)
