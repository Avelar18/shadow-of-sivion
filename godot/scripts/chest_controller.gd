extends Node3D
class_name SivionChest
@export var chest_id:="chest_crypt_01"
var opened:=false
var lid_node:MeshInstance3D
var wood_material:StandardMaterial3D
func _ready()->void:
	add_to_group("chests")
	var base:=MeshInstance3D.new();var box:=BoxMesh.new();box.size=Vector3(1.25,0.72,0.82);base.mesh=box;base.position.y=0.38
	var wood:=StandardMaterial3D.new();wood.albedo_color=Color(0.22,0.105,0.045);wood.roughness=0.78;base.material_override=wood;wood_material=wood;add_child(base)
	var lid:=MeshInstance3D.new();var lid_mesh:=BoxMesh.new();lid_mesh.size=Vector3(1.3,0.22,0.86);lid.mesh=lid_mesh;lid.position=Vector3(0,0.83,0);lid.material_override=wood;lid_node=lid;add_child(lid)
	var band:=MeshInstance3D.new();var band_mesh:=BoxMesh.new();band_mesh.size=Vector3(1.34,0.11,0.9);band.mesh=band_mesh;band.position.y=0.46
	var gold:=StandardMaterial3D.new();gold.albedo_color=Color(0.78,0.54,0.19);gold.metallic=0.8;band.material_override=gold;add_child(band)
func set_opened(value:bool)->void:
	opened=value
	if is_instance_valid(lid_node):
		lid_node.rotation.x=deg_to_rad(-62.0) if opened else 0.0
	if is_instance_valid(wood_material):
		wood_material.albedo_color=Color(0.12,0.09,0.07) if opened else Color(0.22,0.105,0.045)
func open()->bool:
	if opened:return false
	set_opened(true)
	return true
