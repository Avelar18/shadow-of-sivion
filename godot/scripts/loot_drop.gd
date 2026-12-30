extends Area3D
class_name SivionLoot
var item_data:Dictionary={}
func _ready()->void:
	add_to_group("loot")
	monitoring=false
	monitorable=true
	var orb:=MeshInstance3D.new();var mesh:=SphereMesh.new();mesh.radius=0.28;mesh.height=0.56;orb.mesh=mesh
	var mat:=StandardMaterial3D.new();mat.albedo_color=Color(0.92,0.67,0.22);mat.emission_enabled=true;mat.emission=Color(0.75,0.34,0.06);orb.material_override=mat;orb.position.y=0.45;add_child(orb)
	var glow:=OmniLight3D.new();glow.light_color=Color(1.0,0.58,0.18);glow.light_energy=0.7;glow.omni_range=2.4;glow.position.y=0.5;add_child(glow)
