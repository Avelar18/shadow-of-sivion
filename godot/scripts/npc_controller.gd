extends Node3D
class_name SivionNPC
@export var display_name:="Morador de Valdris"
@export var role:="morador"
@export_multiline var dialogue:="O eclipse não acaba nunca..."
func _ready()->void:
	add_to_group("npcs")
	var body:=MeshInstance3D.new();var mesh:=CapsuleMesh.new();mesh.radius=0.38;mesh.height=1.65;body.mesh=mesh
	var material:=StandardMaterial3D.new();material.albedo_color=Color(0.31,0.27,0.22);material.roughness=0.85;body.material_override=material;body.position.y=0.83;add_child(body)
	var collider:=CollisionShape3D.new();var shape:=CapsuleShape3D.new();shape.radius=0.4;shape.height=1.7;collider.shape=shape;collider.position.y=0.85;add_child(collider)
