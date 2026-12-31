extends Node3D
class_name SivionNPC
## Moradores com corpo, rosto e ofício visível (sem cápsula visual).
@export var display_name := "Morador de Valdris"
@export var role := "morador"
@export_multiline var dialogue := "O eclipse não acaba nunca..."
var visual: Node3D
var anim_time := 0.0
var marker: MeshInstance3D

func _mat(color: Color, metallic := 0.0, roughness := 0.9, emission := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.metallic = metallic
	m.roughness = roughness
	if emission > 0.0:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = emission
	return m

func _box(parent: Node3D, pos: Vector3, size: Vector3, color: Color, metallic := 0.0, roughness := 0.9, rot := Vector3.ZERO, emission := 0.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	mi.material_override = _mat(color, metallic, roughness, emission)
	parent.add_child(mi)
	return mi

func _sphere(parent: Node3D, pos: Vector3, radius: float, color: Color, scale_v := Vector3.ONE, emission := 0.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 18
	mesh.rings = 10
	mi.mesh = mesh
	mi.position = pos
	mi.scale = scale_v
	mi.material_override = _mat(color, 0.0, 0.85, emission)
	parent.add_child(mi)
	return mi

func _cyl(parent: Node3D, pos: Vector3, r_top: float, r_bottom: float, height: float, color: Color, rot := Vector3.ZERO, emission := 0.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = r_top
	mesh.bottom_radius = r_bottom
	mesh.height = height
	mesh.radial_segments = 14
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	mi.material_override = _mat(color, 0.0, 0.9, emission)
	parent.add_child(mi)
	return mi

func _ready() -> void:
	add_to_group("npcs")
	visual = Node3D.new()
	add_child(visual)
	var cloth := Color(0.31, 0.27, 0.22)
	var skin := Color(0.72, 0.53, 0.40)
	var hair := Color(0.16, 0.11, 0.08)
	match role:
		"vigia":
			cloth = Color(0.20, 0.28, 0.34)
			hair = Color(0.35, 0.20, 0.12)
		"mercador":
			cloth = Color(0.42, 0.30, 0.14)
		"ferreiro":
			cloth = Color(0.24, 0.20, 0.19)
			skin = Color(0.62, 0.44, 0.33)
			hair = Color(0.08, 0.07, 0.06)
		"alquimista":
			cloth = Color(0.22, 0.38, 0.30)
			hair = Color(0.55, 0.55, 0.58)
		"taberneiro":
			cloth = Color(0.45, 0.36, 0.24)
	# pernas e botas
	for side in [-1.0, 1.0]:
		_box(visual, Vector3(side * 0.14, 0.42, 0), Vector3(0.17, 0.80, 0.20), cloth.darkened(0.25))
		_box(visual, Vector3(side * 0.14, 0.05, 0.06), Vector3(0.18, 0.10, 0.30), Color(0.12, 0.09, 0.07))
	# torso, cinto, avental/manto
	_box(visual, Vector3(0, 1.08, 0), Vector3(0.52, 0.58, 0.32), cloth)
	_box(visual, Vector3(0, 0.84, 0.15), Vector3(0.48, 0.09, 0.05), Color(0.20, 0.13, 0.08))
	if role == "ferreiro" or role == "taberneiro":
		_box(visual, Vector3(0, 0.98, 0.18), Vector3(0.42, 0.62, 0.04), Color(0.36, 0.28, 0.20)) # avental
	if role == "vigia":
		_box(visual, Vector3(0, 1.12, 0.17), Vector3(0.46, 0.44, 0.05), Color(0.30, 0.34, 0.42), 0.6, 0.45) # peitoral
		_box(visual, Vector3(0, 1.02, -0.20), Vector3(0.58, 0.95, 0.05), Color(0.16, 0.22, 0.38), 0, 0.97, Vector3(0.08, 0, 0)) # capa azul
	# braços
	for side in [-1.0, 1.0]:
		_box(visual, Vector3(side * 0.35, 1.06, 0), Vector3(0.15, 0.58, 0.17), cloth.darkened(0.08), 0, 0.9, Vector3(0, 0, side * 0.14))
		_sphere(visual, Vector3(side * 0.40, 0.74, 0.02), 0.075, skin, Vector3(0.9, 1.1, 0.95))
	# cabeça e cabelo
	_sphere(visual, Vector3(0, 1.56, 0), 0.155, skin, Vector3(0.92, 1.08, 0.98))
	_box(visual, Vector3(0, 1.50, 0.14), Vector3(0.045, 0.08, 0.045), skin.darkened(0.06))
	_box(visual, Vector3(-0.055, 1.59, 0.14), Vector3(0.04, 0.018, 0.02), Color(0.05, 0.04, 0.04))
	_box(visual, Vector3(0.055, 1.59, 0.14), Vector3(0.04, 0.018, 0.02), Color(0.05, 0.04, 0.04))
	_sphere(visual, Vector3(0, 1.63, -0.035), 0.163, hair, Vector3(0.98, 1.0, 1.0))
	if role == "vigia" or role == "alquimista":
		_box(visual, Vector3(0, 1.32, -0.14), Vector3(0.28, 0.46, 0.09), hair, 0, 0.97, Vector3(0.08, 0, 0)) # cabelo comprido
	if role == "ferreiro" or role == "taberneiro":
		_sphere(visual, Vector3(0, 1.44, 0.05), 0.12, hair, Vector3(0.95, 0.85, 0.9)) # barba
	if role == "mercador":
		_cyl(visual, Vector3(0, 1.72, 0), 0.20, 0.23, 0.10, Color(0.30, 0.20, 0.10)) # chapéu
		_cyl(visual, Vector3(0, 1.80, 0), 0.13, 0.15, 0.14, Color(0.36, 0.25, 0.12))
	# ofício na mão / nas costas
	match role:
		"vigia": # lança
			_cyl(visual, Vector3(0.48, 1.15, 0.05), 0.025, 0.03, 2.3, Color(0.30, 0.20, 0.12))
			_cyl(visual, Vector3(0.48, 2.42, 0.05), 0.005, 0.05, 0.30, Color(0.72, 0.76, 0.82))
		"mercador": # mochila de mercadorias
			_box(visual, Vector3(0, 1.12, -0.30), Vector3(0.52, 0.70, 0.28), Color(0.34, 0.24, 0.14))
			_cyl(visual, Vector3(-0.14, 1.58, -0.30), 0.09, 0.09, 0.30, Color(0.55, 0.42, 0.24), Vector3(0, 0, PI / 2.0))
			_sphere(visual, Vector3(0.16, 1.54, -0.30), 0.11, Color(0.62, 0.48, 0.26))
		"ferreiro": # martelo
			_cyl(visual, Vector3(0.46, 0.82, 0.08), 0.03, 0.035, 0.62, Color(0.32, 0.21, 0.12), Vector3(0.4, 0, -0.3))
			_box(visual, Vector3(0.56, 1.08, 0.20), Vector3(0.30, 0.16, 0.16), Color(0.30, 0.31, 0.36), 0.8, 0.4, Vector3(0.4, 0, -0.3))
		"alquimista": # frasco brilhante
			_sphere(visual, Vector3(0.44, 0.82, 0.10), 0.10, Color(0.30, 0.95, 0.55), Vector3.ONE, 1.6)
			_cyl(visual, Vector3(0.44, 0.96, 0.10), 0.035, 0.05, 0.12, Color(0.30, 0.95, 0.55), Vector3.ZERO, 1.2)
			var glow := OmniLight3D.new()
			glow.light_color = Color(0.35, 0.95, 0.55)
			glow.light_energy = 0.55
			glow.omni_range = 2.6
			glow.position = Vector3(0.44, 0.9, 0.10)
			visual.add_child(glow)
		"taberneiro": # caneca
			_cyl(visual, Vector3(0.44, 0.80, 0.08), 0.075, 0.065, 0.16, Color(0.48, 0.34, 0.18))
			_sphere(visual, Vector3(0.44, 0.89, 0.08), 0.07, Color(0.92, 0.85, 0.66), Vector3(1, 0.45, 1))
	# marcador de conversa flutuante (! dourado simples)
	marker = _sphere(self, Vector3(0, 2.05, 0), 0.07, Color(1.0, 0.78, 0.28), Vector3(0.7, 1.5, 0.7), 1.8)
	_sphere(self, Vector3(0, 1.86, 0), 0.045, Color(1.0, 0.78, 0.28), Vector3.ONE, 1.8)

func _process(delta: float) -> void:
	anim_time += delta
	if is_instance_valid(visual):
		visual.position.y = sin(anim_time * 1.6 + float(get_instance_id() % 7)) * 0.015
		visual.rotation.y = sin(anim_time * 0.45 + float(get_instance_id() % 5)) * 0.10
	if is_instance_valid(marker):
		marker.position.y = 2.05 + sin(anim_time * 2.4) * 0.06
