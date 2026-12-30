extends CharacterBody3D
class_name SivionEnemy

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
var health_bar:MeshInstance3D
var body_material:StandardMaterial3D
var original_body_color:=Color.WHITE
var attack_warning:MeshInstance3D

func _ready() -> void:
	hp = max_hp
	home_position = global_position
	add_to_group("enemies")
	_build_visual()

func _build_visual() -> void:
	var body := MeshInstance3D.new()
	var mesh := CapsuleMesh.new()
	mesh.radius = 0.48 if not is_boss else 0.85
	mesh.height = 1.65 if not is_boss else 2.8
	body.mesh = mesh
	body.position.y = mesh.height * 0.5
	var material := StandardMaterial3D.new()
	var palette := {"cultista": Color(0.24,0.13,0.35), "esqueleto": Color(0.72,0.68,0.55), "lobo": Color(0.30,0.25,0.22), "aranha": Color(0.20,0.12,0.12), "golem": Color(0.28,0.31,0.34), "espectro": Color(0.22,0.55,0.62), "cavaleiro": Color(0.18,0.17,0.24), "morcego": Color(0.28,0.15,0.35), "malachar": Color(0.25,0.08,0.12)}
	material.albedo_color = palette.get(enemy_kind, Color(0.5,0.2,0.2))
	if not elite_affix.is_empty(): material.albedo_color = material.albedo_color.lightened(0.22)
	material.roughness = 0.82
	if enemy_kind == "espectro" or enemy_kind == "malachar":
		material.emission_enabled = true
		material.emission = material.albedo_color * 0.45
	body.material_override = material
	body_material=material
	original_body_color=material.albedo_color
	add_child(body)
	var collider := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = mesh.radius
	shape.height = mesh.height
	collider.shape = shape
	collider.position.y = mesh.height * 0.5
	add_child(collider)
	var hp_bar := MeshInstance3D.new()
	var bar := BoxMesh.new()
	bar.size = Vector3(1.0 if not is_boss else 2.2, 0.07, 0.07)
	hp_bar.mesh = bar
	health_bar=hp_bar
	hp_bar.position.y = mesh.height + 0.25
	var bar_mat := StandardMaterial3D.new()
	bar_mat.albedo_color = Color(0.72,0.12,0.08)
	hp_bar.material_override = bar_mat
	add_child(hp_bar)
	var warning:=MeshInstance3D.new()
	var warning_mesh:=CylinderMesh.new()
	warning_mesh.top_radius=attack_range
	warning_mesh.bottom_radius=attack_range
	warning_mesh.height=0.025
	warning.mesh=warning_mesh
	var warning_mat:=StandardMaterial3D.new()
	warning_mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	warning_mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	warning_mat.albedo_color=Color(0.9,0.08,0.04,0.24)
	warning.material_override=warning_mat
	warning.position.y=0.06
	warning.visible=false
	attack_warning=warning
	add_child(warning)

func receive_damage(amount: float) -> void:
	if dead: return
	hp = maxf(0.0, hp - amount)
	if is_instance_valid(health_bar):health_bar.scale.x=maxf(0.015,hp/max_hp)
	if is_instance_valid(body_material):
		body_material.albedo_color=original_body_color.lightened(0.55)
		get_tree().create_timer(0.09).timeout.connect(_restore_body_color)
	if hp <= 0.0:
		dead = true
		defeated.emit(self, reward_xp, reward_gold)
		queue_free()

func _restore_body_color()->void:
	if is_instance_valid(body_material):body_material.albedo_color=original_body_color

func _physics_process(delta: float) -> void:
	if dead or not is_instance_valid(player): return
	attack_timer = maxf(0.0, attack_timer - delta)
	if windup>0.0:
		windup=maxf(0.0,windup-delta)
		if windup<=0.0:
			if is_instance_valid(attack_warning):attack_warning.visible=false
			if is_instance_valid(player) and global_position.distance_to(player.global_position)<=attack_range+0.65 and player.has_method("receive_damage"):
				player.receive_damage(damage*(1.0 if not is_boss else 1.3))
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
		velocity.x=move_toward(velocity.x,0.0,move_speed*delta)
		velocity.z=move_toward(velocity.z,0.0,move_speed*delta)
		return
	if distance > attack_range:
		var direction := player.global_position - global_position
		direction.y = 0.0
		if direction.length_squared() > 0.01:
			direction = direction.normalized()
			velocity.x = direction.x * move_speed
			velocity.z = direction.z * move_speed
			rotation.y = lerp_angle(rotation.y, atan2(direction.x, direction.z), delta * 7.0)
	else:
		velocity.x = move_toward(velocity.x, 0.0, move_speed * 4.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, move_speed * 4.0 * delta)
		if attack_timer <= 0.0:
			attack_timer = 1.25 if not is_boss else (0.65 if boss_phase == 3 else 0.9)
			windup=0.38 if not is_boss else (0.58 if boss_phase<3 else 0.42)
			if is_instance_valid(attack_warning):attack_warning.visible=true
	if not is_on_floor(): velocity.y -= 18.0 * delta
	else: velocity.y = 0.0
	move_and_slide()
