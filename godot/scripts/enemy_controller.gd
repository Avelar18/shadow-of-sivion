extends CharacterBody3D
class_name SivionEnemy
## Inimigos com silhueta própria por família (sem cápsula visual):
## cultista de manto e cajado, esqueleto, lobo, aranha, golem, espectro,
## cavaleiro caído, morcego e Malachar. Colisão continua cápsula (física).

signal defeated(enemy: SivionEnemy, reward_xp: int, reward_gold: int)
signal phase_changed(phase: int)

@export var enemy_kind := "esqueleto"
@export var display_name := "Esqueleto de Valdris"
@export var level := 1
@export var max_hp := 95.0
@export var damage := 12.0
@export var move_speed := 3.4
@export var attack_range := 1.9
@export var reward_xp := 30
@export var reward_gold := 9
@export var is_boss := false
@export var elite_affix := ""
var hp := 95.0
var attack_timer := 0.0
var windup := 0.0
var dead := false
var boss_phase := 1
var home_position := Vector3.ZERO
var target: Node3D
var player: Node3D
var health_bar: MeshInstance3D
var health_bg: MeshInstance3D
var body_material: StandardMaterial3D
var original_body_color := Color.WHITE
var attack_warning: MeshInstance3D
var visual: Node3D
var wing_l: Node3D
var wing_r: Node3D
var anim_time := 0.0
var knockback := Vector3.ZERO
var base_visual_y := 0.0

func _ready() -> void:
	hp = max_hp
	home_position = global_position
	add_to_group("enemies")
	_build_visual()

func _mat(color: Color, metallic := 0.0, roughness := 0.85, emission := 0.0, alpha := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(color.r, color.g, color.b, alpha)
	m.metallic = metallic
	m.roughness = roughness
	if alpha < 1.0:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if emission > 0.0:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = emission
	return m

func _box(parent: Node3D, pos: Vector3, size: Vector3, color: Color, metallic := 0.0, roughness := 0.85, rot := Vector3.ZERO, emission := 0.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	mi.material_override = _mat(color, metallic, roughness, emission)
	parent.add_child(mi)
	return mi

func _sphere(parent: Node3D, pos: Vector3, radius: float, color: Color, scale_v := Vector3.ONE, metallic := 0.0, roughness := 0.8, emission := 0.0, alpha := 1.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 18
	mesh.rings = 10
	mi.mesh = mesh
	mi.position = pos
	mi.scale = scale_v
	mi.material_override = _mat(color, metallic, roughness, emission, alpha)
	parent.add_child(mi)
	return mi

func _cyl(parent: Node3D, pos: Vector3, r_top: float, r_bottom: float, height: float, color: Color, metallic := 0.0, roughness := 0.85, rot := Vector3.ZERO, emission := 0.0, alpha := 1.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = r_top
	mesh.bottom_radius = r_bottom
	mesh.height = height
	mesh.radial_segments = 14
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	mi.material_override = _mat(color, metallic, roughness, emission, alpha)
	parent.add_child(mi)
	return mi

func _humanoid(parent: Node3D, robe: Color, trim: Color, skin: Color, armored := false) -> void:
	# pernas / manto
	_cyl(parent, Vector3(0, 0.42, 0), 0.24, 0.40, 0.85, robe, 0.1 if armored else 0.0, 0.9)
	_box(parent, Vector3(0, 1.02, 0), Vector3(0.52, 0.55, 0.34), robe.lightened(0.08), 0.55 if armored else 0.0, 0.6 if armored else 0.9)
	_box(parent, Vector3(0, 0.80, 0.16), Vector3(0.46, 0.08, 0.05), trim, 0.7, 0.4)
	_sphere(parent, Vector3(-0.34, 1.26, 0), 0.16, robe.lightened(0.15), Vector3(1, 0.85, 1), 0.6 if armored else 0.0, 0.5)
	_sphere(parent, Vector3(0.34, 1.26, 0), 0.16, robe.lightened(0.15), Vector3(1, 0.85, 1), 0.6 if armored else 0.0, 0.5)
	_box(parent, Vector3(-0.42, 0.92, 0), Vector3(0.15, 0.62, 0.17), robe, 0.4 if armored else 0.0, 0.7, Vector3(0, 0, 0.16))
	_box(parent, Vector3(0.42, 0.92, 0), Vector3(0.15, 0.62, 0.17), robe, 0.4 if armored else 0.0, 0.7, Vector3(0, 0, -0.16))
	_sphere(parent, Vector3(0, 1.52, 0), 0.16, skin, Vector3(0.92, 1.08, 0.98))

func _build_visual() -> void:
	visual = Node3D.new()
	add_child(visual)
	var s := 1.55 if is_boss else 1.0
	visual.scale = Vector3.ONE * s
	var main_color := Color(0.5, 0.2, 0.2)
	match enemy_kind:
		"cultista":
			main_color = Color(0.24, 0.13, 0.35)
			_humanoid(visual, main_color, Color(0.62, 0.44, 0.20), Color(0.10, 0.08, 0.12))
			_cyl(visual, Vector3(0, 1.62, -0.03), 0.02, 0.24, 0.42, main_color.darkened(0.15), 0, 0.95) # capuz pontudo
			_sphere(visual, Vector3(-0.055, 1.53, 0.14), 0.022, Color(0.72, 0.45, 1.0), Vector3.ONE, 0, 0.4, 2.2)
			_sphere(visual, Vector3(0.055, 1.53, 0.14), 0.022, Color(0.72, 0.45, 1.0), Vector3.ONE, 0, 0.4, 2.2)
			_cyl(visual, Vector3(0.52, 0.95, 0.10), 0.028, 0.035, 1.9, Color(0.20, 0.13, 0.08), 0, 0.9) # cajado
			_sphere(visual, Vector3(0.52, 1.98, 0.10), 0.11, Color(0.55, 0.32, 1.0), Vector3.ONE, 0, 0.3, 1.8)
			var glow := OmniLight3D.new()
			glow.light_color = Color(0.55, 0.35, 1.0)
			glow.light_energy = 0.7
			glow.omni_range = 3.2
			glow.position = Vector3(0.52, 1.98, 0.10)
			visual.add_child(glow)
		"esqueleto":
			main_color = Color(0.72, 0.68, 0.55)
			_sphere(visual, Vector3(0, 1.52, 0), 0.17, main_color, Vector3(0.9, 1.05, 0.95), 0, 0.9) # crânio
			_box(visual, Vector3(0, 1.36, 0.08), Vector3(0.16, 0.10, 0.14), main_color.darkened(0.12)) # mandíbula
			_sphere(visual, Vector3(-0.06, 1.54, 0.145), 0.035, Color(0.03, 0.03, 0.03))
			_sphere(visual, Vector3(0.06, 1.54, 0.145), 0.035, Color(0.03, 0.03, 0.03))
			_sphere(visual, Vector3(-0.06, 1.54, 0.16), 0.014, Color(0.45, 0.85, 1.0), Vector3.ONE, 0, 0.4, 2.0)
			_sphere(visual, Vector3(0.06, 1.54, 0.16), 0.014, Color(0.45, 0.85, 1.0), Vector3.ONE, 0, 0.4, 2.0)
			_cyl(visual, Vector3(0, 1.05, 0), 0.05, 0.05, 0.55, main_color) # coluna
			for i in range(4): # costelas
				var y := 1.28 - float(i) * 0.13
				var w := 0.46 - float(i) * 0.04
				_box(visual, Vector3(0, y, 0.10), Vector3(w, 0.045, 0.05), main_color, 0, 0.9, Vector3(0.25, 0, 0))
				_box(visual, Vector3(-w * 0.5, y - 0.03, 0), Vector3(0.045, 0.045, 0.24), main_color)
				_box(visual, Vector3(w * 0.5, y - 0.03, 0), Vector3(0.045, 0.045, 0.24), main_color)
			_box(visual, Vector3(0, 0.72, 0), Vector3(0.34, 0.14, 0.22), main_color.darkened(0.08)) # pelve
			for side in [-1.0, 1.0]:
				_cyl(visual, Vector3(side * 0.36, 1.05, 0), 0.045, 0.04, 0.62, main_color, 0, 0.9, Vector3(0, 0, side * 0.22)) # braço
				_cyl(visual, Vector3(side * 0.15, 0.38, 0), 0.055, 0.045, 0.72, main_color) # perna
			_box(visual, Vector3(0.52, 0.78, 0.05), Vector3(0.05, 0.75, 0.02), Color(0.55, 0.52, 0.45), 0.8, 0.45, Vector3(0.5, 0, -0.3)) # espada enferrujada
		"lobo":
			main_color = Color(0.30, 0.25, 0.22)
			_sphere(visual, Vector3(0, 0.62, 0), 0.42, main_color, Vector3(0.85, 0.8, 1.45), 0, 0.98)
			_sphere(visual, Vector3(0, 0.78, 0.62), 0.26, main_color.lightened(0.08), Vector3(0.9, 0.9, 1.1), 0, 0.98)
			_box(visual, Vector3(0, 0.68, 0.95), Vector3(0.24, 0.20, 0.34), main_color.darkened(0.1)) # focinho
			_sphere(visual, Vector3(0, 0.72, 1.13), 0.055, Color(0.05, 0.04, 0.04))
			for side in [-1.0, 1.0]:
				_cyl(visual, Vector3(side * 0.14, 1.04, 0.52), 0.01, 0.08, 0.24, main_color.darkened(0.15), 0, 0.98, Vector3(-0.2, 0, side * -0.15)) # orelha
				_sphere(visual, Vector3(side * 0.11, 0.86, 0.84), 0.032, Color(1.0, 0.55, 0.15), Vector3.ONE, 0, 0.4, 1.8)
				for zpos in [0.38, -0.42]:
					_cyl(visual, Vector3(side * 0.24, 0.28, zpos), 0.07, 0.055, 0.56, main_color.darkened(0.08), 0, 0.98)
			_cyl(visual, Vector3(0, 0.72, -0.72), 0.03, 0.09, 0.55, main_color, 0, 0.98, Vector3(1.1, 0, 0)) # cauda
			_box(visual, Vector3(0, 0.92, 0.05), Vector3(0.30, 0.16, 0.80), Color(0.45, 0.42, 0.40), 0, 0.95, Vector3(0.08, 0, 0)) # dorso cinzento
		"aranha":
			main_color = Color(0.20, 0.12, 0.12)
			_sphere(visual, Vector3(0, 0.55, -0.25), 0.46, main_color, Vector3(1, 0.85, 1.2), 0, 0.7)
			_sphere(visual, Vector3(0, 0.50, 0.38), 0.28, main_color.lightened(0.12), Vector3(1, 0.85, 1), 0, 0.7)
			_sphere(visual, Vector3(0, 0.78, -0.28), 0.20, Color(0.55, 0.12, 0.10), Vector3(1, 0.5, 1.2), 0, 0.6, 0.35) # marca
			for i in range(4):
				_sphere(visual, Vector3(lerpf(-0.12, 0.12, float(i) / 3.0), 0.58, 0.62), 0.028, Color(1.0, 0.2, 0.12), Vector3.ONE, 0, 0.4, 2.0)
			for side in [-1.0, 1.0]:
				for i in range(4):
					var zpos := lerpf(0.42, -0.45, float(i) / 3.0)
					_cyl(visual, Vector3(side * 0.62, 0.48, zpos), 0.035, 0.02, 0.95, main_color.darkened(0.1), 0, 0.8, Vector3(0, side * (0.5 - float(i) * 0.3), side * 1.05))
					_cyl(visual, Vector3(side * 1.02, 0.22, zpos * 1.25), 0.02, 0.012, 0.55, main_color.darkened(0.15), 0, 0.8, Vector3(0, 0, side * 0.35))
		"golem":
			main_color = Color(0.28, 0.31, 0.34)
			_box(visual, Vector3(0, 1.05, 0), Vector3(0.95, 0.95, 0.62), main_color, 0.15, 0.95, Vector3(0.05, 0.06, 0))
			_box(visual, Vector3(0, 1.72, 0.05), Vector3(0.42, 0.36, 0.42), main_color.darkened(0.12), 0.15, 0.95)
			_sphere(visual, Vector3(-0.10, 1.76, 0.27), 0.04, Color(1.0, 0.5, 0.12), Vector3.ONE, 0, 0.4, 2.4)
			_sphere(visual, Vector3(0.10, 1.76, 0.27), 0.04, Color(1.0, 0.5, 0.12), Vector3.ONE, 0, 0.4, 2.4)
			for side in [-1.0, 1.0]:
				_sphere(visual, Vector3(side * 0.62, 1.42, 0), 0.34, main_color.lightened(0.06), Vector3(1, 0.9, 1), 0.1, 0.95)
				_box(visual, Vector3(side * 0.72, 0.82, 0), Vector3(0.36, 0.95, 0.40), main_color.darkened(0.05), 0.1, 0.95, Vector3(0, 0, side * 0.10))
				_box(visual, Vector3(side * 0.78, 0.28, 0.05), Vector3(0.44, 0.34, 0.48), main_color.darkened(0.15), 0.1, 0.95) # punho
				_box(visual, Vector3(side * 0.28, 0.30, 0), Vector3(0.38, 0.62, 0.44), main_color.darkened(0.08), 0.1, 0.95)
			# rachaduras de lava / núcleo
			_sphere(visual, Vector3(0, 1.12, 0.33), 0.13, Color(1.0, 0.45, 0.10), Vector3.ONE, 0, 0.4, 2.2)
			_box(visual, Vector3(-0.25, 1.30, 0.32), Vector3(0.05, 0.42, 0.03), Color(1.0, 0.5, 0.12), 0, 0.5, Vector3(0, 0, 0.5), 1.6)
			_box(visual, Vector3(0.28, 0.88, 0.32), Vector3(0.05, 0.36, 0.03), Color(1.0, 0.5, 0.12), 0, 0.5, Vector3(0, 0, -0.4), 1.6)
		"espectro":
			main_color = Color(0.22, 0.55, 0.62)
			base_visual_y = 0.35
			_cyl(visual, Vector3(0, 0.75, 0), 0.30, 0.52, 1.35, main_color, 0, 0.5, Vector3.ZERO, 0.55, 0.72)
			_sphere(visual, Vector3(0, 1.58, 0), 0.19, Color(0.75, 0.92, 0.95), Vector3(0.9, 1.1, 0.95), 0, 0.5, 0.7, 0.85)
			_sphere(visual, Vector3(-0.065, 1.60, 0.155), 0.032, Color(0.05, 0.25, 0.35), Vector3.ONE, 0, 0.4, 1.5)
			_sphere(visual, Vector3(0.065, 1.60, 0.155), 0.032, Color(0.05, 0.25, 0.35), Vector3.ONE, 0, 0.4, 1.5)
			_box(visual, Vector3(0, 1.44, 0.16), Vector3(0.07, 0.10, 0.03), Color(0.05, 0.25, 0.35))
			for side in [-1.0, 1.0]:
				_cyl(visual, Vector3(side * 0.45, 1.05, 0.08), 0.09, 0.03, 0.85, main_color, 0, 0.5, Vector3(0.5, 0, side * 0.55), 0.5, 0.7)
			var glow2 := OmniLight3D.new()
			glow2.light_color = Color(0.35, 0.75, 0.85)
			glow2.light_energy = 0.8
			glow2.omni_range = 3.5
			glow2.position = Vector3(0, 1.2, 0)
			visual.add_child(glow2)
		"cavaleiro":
			main_color = Color(0.18, 0.17, 0.24)
			_humanoid(visual, main_color, Color(0.50, 0.36, 0.18), main_color)
			_cyl(visual, Vector3(0, 1.56, 0), 0.19, 0.21, 0.36, Color(0.24, 0.25, 0.32), 0.85, 0.35) # elmo
			_box(visual, Vector3(0, 1.58, 0.19), Vector3(0.24, 0.035, 0.03), Color(1.0, 0.35, 0.12), 0, 0.4, Vector3.ZERO, 2.0) # visor
			_box(visual, Vector3(0, 1.80, -0.02), Vector3(0.05, 0.16, 0.34), Color(0.35, 0.08, 0.10), 0, 0.9) # crista
			_box(visual, Vector3(0, 0.95, -0.24), Vector3(0.62, 1.05, 0.05), Color(0.16, 0.06, 0.09), 0, 0.97, Vector3(0.10, 0, 0)) # capa
			_box(visual, Vector3(0.55, 0.95, 0.12), Vector3(0.07, 1.05, 0.025), Color(0.65, 0.68, 0.74), 0.9, 0.3, Vector3(0.35, 0, -0.25)) # espada
			_box(visual, Vector3(-0.52, 1.02, 0.14), Vector3(0.42, 0.62, 0.06), Color(0.22, 0.23, 0.30), 0.8, 0.4, Vector3(0, 0.25, 0.08)) # escudo
		"morcego":
			main_color = Color(0.28, 0.15, 0.35)
			base_visual_y = 1.25
			_sphere(visual, Vector3(0, 0, 0), 0.26, main_color, Vector3(0.9, 1.0, 1.15), 0, 0.95)
			_sphere(visual, Vector3(0, 0.16, 0.24), 0.17, main_color.lightened(0.1), Vector3.ONE, 0, 0.95)
			for side in [-1.0, 1.0]:
				_cyl(visual, Vector3(side * 0.11, 0.38, 0.20), 0.01, 0.07, 0.26, main_color.darkened(0.1), 0, 0.95, Vector3(0, 0, side * -0.2))
				_sphere(visual, Vector3(side * 0.07, 0.20, 0.39), 0.028, Color(1.0, 0.25, 0.18), Vector3.ONE, 0, 0.4, 2.0)
			wing_l = Node3D.new()
			wing_l.position = Vector3(-0.18, 0.10, 0)
			visual.add_child(wing_l)
			wing_r = Node3D.new()
			wing_r.position = Vector3(0.18, 0.10, 0)
			visual.add_child(wing_r)
			_box(wing_l, Vector3(-0.55, 0, -0.05), Vector3(1.05, 0.03, 0.55), main_color.darkened(0.18), 0, 0.95, Vector3(0, 0.35, 0))
			_box(wing_r, Vector3(0.55, 0, -0.05), Vector3(1.05, 0.03, 0.55), main_color.darkened(0.18), 0, 0.95, Vector3(0, -0.35, 0))
		"malachar":
			main_color = Color(0.25, 0.08, 0.12)
			_humanoid(visual, Color(0.14, 0.12, 0.18), Color(0.62, 0.44, 0.20), Color(0.30, 0.16, 0.14), true)
			_cyl(visual, Vector3(0, 1.58, 0), 0.20, 0.23, 0.38, Color(0.16, 0.14, 0.20), 0.85, 0.35)
			_box(visual, Vector3(0, 1.60, 0.21), Vector3(0.26, 0.04, 0.03), Color(1.0, 0.30, 0.10), 0, 0.4, Vector3.ZERO, 2.6)
			for side in [-1.0, 1.0]: # chifres
				_cyl(visual, Vector3(side * 0.30, 1.82, -0.02), 0.015, 0.075, 0.55, Color(0.55, 0.48, 0.38), 0.2, 0.7, Vector3(0, 0, side * -0.75))
				_cyl(visual, Vector3(side * 0.48, 1.48, 0), 0.01, 0.06, 0.34, Color(0.62, 0.44, 0.20), 0.85, 0.35, Vector3(0, 0, side * -0.5)) # espinho ombro
			_box(visual, Vector3(0, 0.90, -0.28), Vector3(0.85, 1.35, 0.06), Color(0.30, 0.06, 0.09), 0, 0.97, Vector3(0.12, 0, 0)) # capa
			_sphere(visual, Vector3(0, 1.10, 0.24), 0.13, Color(1.0, 0.38, 0.10), Vector3.ONE, 0, 0.4, 2.6) # coração de cinzas
			_box(visual, Vector3(0.62, 0.95, 0.15), Vector3(0.10, 1.45, 0.03), Color(0.42, 0.30, 0.34), 0.9, 0.3, Vector3(0.30, 0, -0.28)) # espadão
			var glow3 := OmniLight3D.new()
			glow3.light_color = Color(1.0, 0.38, 0.14)
			glow3.light_energy = 1.1
			glow3.omni_range = 5.0
			glow3.position = Vector3(0, 1.2, 0.3)
			visual.add_child(glow3)
		_:
			_humanoid(visual, main_color, Color(0.62, 0.44, 0.20), Color(0.6, 0.45, 0.35))
	if not elite_affix.is_empty():
		# aura de elite: anel no chão + luz
		var ring := MeshInstance3D.new()
		var torus := TorusMesh.new()
		torus.inner_radius = 0.85
		torus.outer_radius = 1.0
		torus.rings = 32
		ring.mesh = torus
		ring.position.y = 0.06
		ring.material_override = _mat(Color(0.72, 0.42, 1.0), 0, 0.4, 1.6, 0.8)
		add_child(ring)
	visual.position.y = base_visual_y
	# material principal p/ flash de dano (primeira malha)
	for child in visual.get_children():
		if child is MeshInstance3D:
			body_material = (child as MeshInstance3D).material_override as StandardMaterial3D
			if body_material != null:
				original_body_color = body_material.albedo_color
			break
	# colisão (cápsula física, invisível)
	var collider := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.85 if is_boss else 0.48
	shape.height = 2.8 if is_boss else 1.65
	collider.shape = shape
	collider.position.y = shape.height * 0.5
	add_child(collider)
	# barra de vida (fundo + frente)
	var bar_w := 2.0 if is_boss else 0.85
	var bar_y := 2.05
	match enemy_kind:
		"lobo", "aranha": bar_y = 1.35
		"morcego": bar_y = 1.95
		"golem": bar_y = 2.30
		"malachar": bar_y = 3.45
	health_bg = _box(self, Vector3(0, bar_y, 0), Vector3(bar_w, 0.09, 0.05), Color(0.05, 0.05, 0.07), 0, 0.6)
	health_bar = _box(self, Vector3(0, bar_y, 0.035), Vector3(bar_w, 0.07, 0.05), Color(0.80, 0.14, 0.09), 0, 0.5, Vector3.ZERO, 0.4)
	# aviso de ataque no chão
	var warning := MeshInstance3D.new()
	var warning_mesh := CylinderMesh.new()
	warning_mesh.top_radius = minf(attack_range, 3.2)
	warning_mesh.bottom_radius = minf(attack_range, 3.2)
	warning_mesh.height = 0.025
	warning.mesh = warning_mesh
	warning.material_override = _mat(Color(0.9, 0.08, 0.04), 0, 0.5, 0.6, 0.20)
	warning.position.y = 0.06
	warning.visible = false
	attack_warning = warning
	add_child(warning)

func receive_damage(amount: float) -> void:
	if dead:
		return
	hp = maxf(0.0, hp - amount)
	if is_instance_valid(health_bar):
		var frac := clampf(hp / max_hp, 0.0, 1.0)
		health_bar.scale.x = maxf(0.015, frac)
		health_bar.position.x = -(1.0 - frac) * (2.0 if is_boss else 0.85) * 0.5
	if is_instance_valid(body_material):
		body_material.albedo_color = original_body_color.lightened(0.55)
		get_tree().create_timer(0.09).timeout.connect(_restore_body_color)
	# empurrão para longe do jogador
	if is_instance_valid(player):
		var away := global_position - player.global_position
		away.y = 0.0
		if away.length_squared() > 0.01:
			knockback = away.normalized() * (2.2 if is_boss else 5.5)
	if hp <= 0.0:
		dead = true
		remove_from_group("enemies")
		defeated.emit(self, reward_xp, reward_gold)
		if is_instance_valid(health_bar):
			health_bar.visible = false
		if is_instance_valid(health_bg):
			health_bg.visible = false
		if is_instance_valid(attack_warning):
			attack_warning.visible = false
		var tween := create_tween()
		tween.set_parallel(true)
		tween.tween_property(visual, "rotation:x", -PI / 2.0, 0.45).set_ease(Tween.EASE_IN)
		tween.tween_property(visual, "position:y", base_visual_y - 0.55, 0.85).set_delay(0.35)
		tween.chain().tween_callback(queue_free)

func _restore_body_color() -> void:
	if is_instance_valid(body_material):
		body_material.albedo_color = original_body_color

func _process(delta: float) -> void:
	if dead:
		return
	anim_time += delta
	var speed := Vector2(velocity.x, velocity.z).length()
	if is_instance_valid(visual):
		var bob := sin(anim_time * (3.0 + speed * 1.6)) * 0.035 * clampf(speed / 3.0, 0.25, 1.2)
		if enemy_kind == "espectro" or enemy_kind == "morcego":
			bob = sin(anim_time * 2.6) * 0.14
		visual.position.y = base_visual_y + bob
		visual.rotation.z = sin(anim_time * (2.0 + speed)) * 0.03 * clampf(speed / 3.0, 0.0, 1.0)
		if windup > 0.0:
			visual.rotation.x = -0.28 # prepara o golpe (telegrafia)
		else:
			visual.rotation.x = lerpf(visual.rotation.x, 0.06 * clampf(speed / 3.0, 0.0, 1.0), delta * 8.0)
	if enemy_kind == "morcego" and is_instance_valid(wing_l):
		var flap := sin(anim_time * 16.0) * 0.75
		wing_l.rotation.z = flap
		wing_r.rotation.z = -flap

func _physics_process(delta: float) -> void:
	if dead or not is_instance_valid(player):
		return
	attack_timer = maxf(0.0, attack_timer - delta)
	knockback = knockback.move_toward(Vector3.ZERO, delta * 26.0)
	if windup > 0.0:
		windup = maxf(0.0, windup - delta)
		if windup <= 0.0:
			if is_instance_valid(attack_warning):
				attack_warning.visible = false
			if is_instance_valid(player) and global_position.distance_to(player.global_position) <= attack_range + 0.65 and player.has_method("receive_damage"):
				player.receive_damage(damage * (1.0 if not is_boss else 1.3))
		velocity.x = knockback.x
		velocity.z = knockback.z
		move_and_slide()
		return
	if is_boss:
		if hp <= max_hp * 0.66 and boss_phase == 1:
			boss_phase = 2
			move_speed *= 1.18
			damage *= 1.2
			phase_changed.emit(boss_phase)
		elif hp <= max_hp * 0.33 and boss_phase == 2:
			boss_phase = 3
			move_speed *= 1.25
			damage *= 1.3
			phase_changed.emit(boss_phase)
	var distance := global_position.distance_to(player.global_position)
	if distance > 24.0:
		velocity.x = move_toward(velocity.x, 0.0, move_speed * delta) + knockback.x
		velocity.z = move_toward(velocity.z, 0.0, move_speed * delta) + knockback.z
		if not is_on_floor():
			velocity.y -= 18.0 * delta
		else:
			velocity.y = 0.0
		move_and_slide()
		return
	if distance > attack_range:
		var direction := player.global_position - global_position
		direction.y = 0.0
		if direction.length_squared() > 0.01:
			direction = direction.normalized()
			velocity.x = direction.x * move_speed + knockback.x
			velocity.z = direction.z * move_speed + knockback.z
			rotation.y = lerp_angle(rotation.y, atan2(direction.x, direction.z), delta * 7.0)
	else:
		velocity.x = move_toward(velocity.x, 0.0, move_speed * 4.0 * delta) + knockback.x
		velocity.z = move_toward(velocity.z, 0.0, move_speed * 4.0 * delta) + knockback.z
		if attack_timer <= 0.0:
			attack_timer = 1.25 if not is_boss else (0.65 if boss_phase == 3 else 0.9)
			windup = 0.38 if not is_boss else (0.58 if boss_phase < 3 else 0.42)
			if is_instance_valid(attack_warning):
				attack_warning.visible = true
	if not is_on_floor():
		velocity.y -= 18.0 * delta
	else:
		velocity.y = 0.0
	move_and_slide()
