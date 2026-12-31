"""Procedural Kael blockout generator for Blender.
Run from repo root: blender --background --python godot/tools/kael_blockout_generator.py
Exports godot/assets/source/kael/kael_blockout.glb.
This is a blockout only, not the final hero asset.
"""
import bpy, math, os
from mathutils import Vector

ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),".."))
OUT=os.path.join(ROOT,"assets","source","kael","kael_blockout.glb")
os.makedirs(os.path.dirname(OUT),exist_ok=True)
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)

def mat(n,c,metal=0.0,rough=.6):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True
 p=m.node_tree.nodes.get("Principled BSDF"); p.inputs["Base Color"].default_value=(*c,1); p.inputs["Metallic"].default_value=metal; p.inputs["Roughness"].default_value=rough
 return m
steel=mat("Weathered black steel",(.055,.067,.082),.78,.32)
bronze=mat("Aged bronze",(.34,.19,.075),.72,.38)
leather=mat("Charcoal leather",(.075,.052,.042),.05,.78)
crimson=mat("Deep crimson cape",(.22,.012,.028),0,.9)
skin=mat("Weathered skin",(.34,.20,.14),0,.82)
hair=mat("Dark hair",(.025,.018,.016),0,.78)
blade=mat("Tempered sword steel",(.38,.43,.48),.86,.24)

def finish(o,n,m,b=.02):
 o.name=n
 if m:o.data.materials.append(m)
 if b and o.type=="MESH":
  mod=o.modifiers.new("Soft edges","BEVEL"); mod.width=b; mod.segments=2
  o.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
 return o
def uv(n,p,s,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=p); o=bpy.context.object; o.scale=s
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return finish(o,n,m,.008)
def cube(n,p,s,m,b=.03,rot=None):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p); o=bpy.context.object; o.dimensions=s
 if rot:o.rotation_euler=rot
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return finish(o,n,m,b)
def segment(n,a,b,r,m):
 d=Vector(b)-Vector(a); bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=r,radius2=r*.82,depth=d.length,location=(Vector(a)+Vector(b))*.5)
 o=bpy.context.object; o.rotation_mode="QUATERNION"; o.rotation_quaternion=d.to_track_quat("Z","Y"); return finish(o,n,m,.01)

# Boots, legs and armored greaves.
for s,side in [(-1,"L"),(1,"R")]:
 x=s*.16
 uv("Boot_"+side,(x,.13,.04),(.15,.13,.27),leather)
 cube("Boot_cuff_"+side,(x,.28,.02),(.28,.16,.31),steel,.04)
 segment("Greave_"+side,(x,.35,0),(x,.82,0),.105,steel)
 cube("Knee_plate_"+side,(x,.88,.02),(.25,.19,.18),steel,.05)
 segment("Thigh_"+side,(x,.98,0),(x,1.42,0),.13,leather)
 cube("Thigh_armor_"+side,(x,1.23,.045),(.25,.36,.19),steel,.05)
 cube("Greave_trim_"+side,(x,.57,.105),(.22,.035,.025),bronze,.008)

# Torso, waist, chest plate and clasp.
uv("Pelvis",(0,1.47,0),(.28,.20,.17),leather)
cube("Belt",(0,1.48,.03),(.62,.13,.38),leather,.04)
cube("Buckle",(0,1.49,.235),(.13,.12,.035),bronze,.018)
for s,side in [(-1,"L"),(1,"R")]:
 cube("Belt_pouch_"+side,(s*.34,1.48,.04),(.15,.18,.22),leather,.035)
 cube("Pouch_clasp_"+side,(s*.34,1.50,.16),(.055,.045,.025),bronze,.01)
 cube("Rib_plate_"+side,(s*.20,1.72,.17),(.12,.23,.035),bronze,.025,(0,0,s*.12))
uv("Torso_undercoat",(0,1.78,0),(.37,.40,.22),leather)
cube("Breastplate",(0,1.83,.075),(.66,.48,.25),steel,.09)
cube("Abdominal_plate",(0,1.57,.10),(.48,.22,.23),steel,.045)
cube("Chest_bronze_trim",(0,2.02,.205),(.56,.035,.025),bronze,.01)
bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.085,depth=.035,location=(0,2.04,.235),rotation=(math.pi/2,0,0))
finish(bpy.context.object,"Round_chest_clasp",bronze,.01)

# Visible face, beard and shoulder-length hair.
uv("Neck",(0,2.12,0),(.105,.14,.11),skin)
uv("Head",(0,2.34,.015),(.17,.23,.16),skin)
uv("Short_beard",(0,2.21,.11),(.14,.12,.10),hair)
# Facial landmarks make the unhelmeted silhouette readable even at gameplay distance.
for s,side in [(-1,"L"),(1,"R")]:
 uv("Eye_socket_"+side,(s*.064,2.365,.153),(.037,.026,.014),leather)
 uv("Eye_"+side,(s*.064,2.365,.166),(.021,.014,.008),blade)
 uv("Pupil_"+side,(s*.064,2.364,.173),(.009,.010,.006),hair)
 segment("Brow_"+side,(s*.105,2.415,.145),(s*.025,2.425,.157),.018,hair)
 segment("Beard_lock_"+side,(s*.105,2.25,.105),(s*.075,2.12,.12),.027,hair)
uv("Nose_bridge",(0,2.345,.164),(.027,.064,.035),skin)
uv("Nose_tip",(0,2.31,.19),(.034,.026,.025),skin)
segment("Mouth_line",(-.045,2.285,.171),(.045,2.285,.171),.009,hair)
uv("Hair_cap",(0,2.49,-.015),(.19,.13,.18),hair)
for s in (-1,1):
 uv("Long_hair_lock",(s*.16,2.34,-.015),(.055,.25,.075),hair)
for i in range(5):
 x=-.14+i*.07
 segment("Back_hair_strand_%02d"%i,(x,2.42,-.11),(x*1.1,1.98,-.13),.025,hair)

# Pauldrons, arms, bracers and gloves.
for s,side in [(-1,"L"),(1,"R")]:
 uv("Pauldron_"+side,(s*.43,1.99,0),(.20,.17,.22),steel)
 cube("Pauldron_edge_"+side,(s*.43,1.91,.10),(.31,.045,.04),bronze,.012)
 segment("Upper_arm_"+side,(s*.48,1.91,0),(s*.59,1.60,0),.09,leather)
 uv("Elbow_"+side,(s*.59,1.59,0),(.105,.10,.11),steel)
 segment("Forearm_"+side,(s*.60,1.56,0),(s*.66,1.27,.08),.085,steel)
 cube("Bracer_"+side,(s*.64,1.42,.10),(.19,.28,.20),steel,.04,(0,s*.12,0))
 cube("Bracer_rivet_"+side,(s*.64,1.42,.205),(.12,.035,.02),bronze,.008)
 uv("Glove_"+side,(s*.67,1.19,.09),(.095,.10,.10),leather)

# Separate lightweight cape surface.
verts=[]; faces=[]; rows=7; cols=7
for j in range(rows):
 t=j/(rows-1)
 for i in range(cols):
  u=i/(cols-1); verts.append(((u-.5)*.92,2.12-t*1.45,-.17-.16*t-.06*math.sin(u*math.pi*2+t*2)))
for j in range(rows-1):
 for i in range(cols-1):
  a=j*cols+i; faces.append((a,a+1,a+1+cols,a+cols))
me=bpy.data.meshes.new("Crimson_cape_mesh"); me.from_pydata(verts,[],faces); me.materials.append(crimson)
cape=bpy.data.objects.new("Crimson_torn_cape_blockout",me); bpy.context.collection.objects.link(cape)
cape.modifiers.new("Cloth thickness","SOLIDIFY").thickness=.018
cape.modifiers.new("Soft folds","SUBSURF").levels=1

# Separate longsword prop, ready for a hand socket in the final rig.
segment("Sword_blade",(.92,1.16,.10),(1.03,.48,.10),.045,blade)
cube("Sword_guard",(.91,1.17,.10),(.30,.045,.07),bronze,.018,(0,0,-.12))
bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.035,depth=.22,location=(.89,1.30,.10))
finish(bpy.context.object,"Sword_grip",leather,.008)
uv("Sword_pommel",(.88,1.42,.10),(.055,.055,.055),bronze)

# Starter humanoid skeleton. Mesh weighting and animation are later quality gates.
ad=bpy.data.armatures.new("Kael_Humanoid_Rig"); rig=bpy.data.objects.new("Kael_Rig",ad); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig; rig.select_set(True); bpy.ops.object.mode_set(mode="EDIT")
bones={"root":((0,0,0),(0,.25,0),None),"pelvis":((0,1.35,0),(0,1.58,0),"root"),"spine":((0,1.50,0),(0,1.95,0),"pelvis"),"chest":((0,1.85,0),(0,2.12,0),"spine"),"neck":((0,2.08,0),(0,2.22,0),"chest"),"head":((0,2.20,0),(0,2.55,0),"neck")}
for s,side in [(-1,"L"),(1,"R")]:
 bones["thigh."+side]=((s*.16,1.42,0),(s*.16,.91,0),"pelvis")
 bones["shin."+side]=((s*.16,.91,0),(s*.16,.28,0),"thigh."+side)
 bones["foot."+side]=((s*.16,.28,0),(s*.16,.10,.22),"shin."+side)
 bones["upper_arm."+side]=((s*.38,1.98,0),(s*.58,1.60,0),"chest")
 bones["forearm."+side]=((s*.58,1.60,0),(s*.66,1.27,.08),"upper_arm."+side)
 bones["hand."+side]=((s*.66,1.27,.08),(s*.68,1.14,.10),"forearm."+side)
ebs={}
for n,(h,t,p) in bones.items():
 eb=ad.edit_bones.new(n); eb.head=h; eb.tail=t; ebs[n]=eb
for n,(_,_,p) in bones.items():
 if p:ebs[n].parent=ebs[p]
bpy.ops.object.mode_set(mode="OBJECT"); rig.show_in_front=True
rig["asset_status"]="BLOCKOUT_ONLY - needs retopology, UVs, skinning and animation"
rig["forward_axis"]="+Z"; rig["target_triangle_budget"]="25k-35k LOD0"

bpy.ops.object.select_all(action="DESELECT")
for o in bpy.context.scene.objects:
 if o.type in {"MESH","ARMATURE"}:o.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=OUT,export_format="GLB",use_selection=True,export_apply=True,export_yup=True)
print("KAEL_BLOCKOUT_EXPORTED:",OUT)
