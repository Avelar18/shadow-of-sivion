extends Node3D
class_name KaelVisual
## Kael procedural articulado (brief aprovado 30/12): guerreiro adulto, cabelo
## escuro comprido, barba curta, rosto visível, armadura de aço escuro em
## camadas, couro carvão, bronze envelhecido, capa bordô rasgada, espada longa
## separada na mão. Frente local = +Z. Sem cápsula visual.

var arm_l: Node3D
var arm_r: Node3D
var fore_l: Node3D
var fore_r: Node3D
var leg_l: Node3D
var leg_r: Node3D
var shin_l: Node3D
var shin_r: Node3D
var cape: Node3D
var torso: Node3D
var head: Node3D
var sword: Node3D
var walk_phase := 0.0
var attack_t := -1.0
var attack_combo := 0
var special_t := -1.0
var dash_t := -1.0
var hurt_t := -1.0
var time := 0.0
var rig_anim: AnimationPlayer
var rig_clip := ""
var rig_active := false

const STEEL := Color(0.38, 0.42, 0.50)
const STEEL_LIGHT := Color(0.52, 0.56, 0.64)
const LEATHER := Color(0.13, 0.10, 0.09)
const CHARCOAL := Color(0.10, 0.10, 0.12)
const BRONZE := Color(0.62, 0.44, 0.20)
const BURGUNDY := Color(0.34, 0.06, 0.10)
const SKIN := Color(0.72, 0.53, 0.40)
const HAIR := Color(0.08, 0.06, 0.05)
const BLADE := Color(0.78, 0.82, 0.88)

func _mat(color: Color, metallic := 0.0, roughness := 0.85, emission := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.metallic = metallic
	m.roughness = roughness
	if emission > 0.0:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = emission
	return m

func _box(parent: Node3D, pos: Vector3, size: Vector3, color: Color, metallic := 0.0, roughness := 0.85, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	mi.material_override = _mat(color, metallic, roughness)
	parent.add_child(mi)
	return mi

func _sphere(parent: Node3D, pos: Vector3, radius: float, color: Color, scale_v := Vector3.ONE, metallic := 0.0, roughness := 0.8) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 20
	mesh.rings = 12
	mi.mesh = mesh
	mi.position = pos
	mi.scale = scale_v
	mi.material_override = _mat(color, metallic, roughness)
	parent.add_child(mi)
	return mi

func _cyl(parent: Node3D, pos: Vector3, r_top: float, r_bottom: float, height: float, color: Color, metallic := 0.0, roughness := 0.85, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = r_top
	mesh.bottom_radius = r_bottom
	mesh.height = height
	mesh.radial_segments = 16
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	mi.material_override = _mat(color, metallic, roughness)
	parent.add_child(mi)
	return mi

func _ready() -> void:
	scale = Vector3.ONE * 1.14 # Kael legível em terceira pessoa
	_build()
	_attach_ual_rig()

func _build() -> void:
	# ---- pernas (pivô no quadril) ----
	leg_l = _make_leg(-0.16)
	leg_r = _make_leg(0.16)
	shin_l = leg_l.get_node("Shin")
	shin_r = leg_r.get_node("Shin")
	# ---- torso ----
	torso = Node3D.new()
	torso.position.y = 0.92
	add_child(torso)
	# saia de tiras / tassets
	for i in range(5):
		var a := lerpf(-0.9, 0.9, float(i) / 4.0)
		_box(torso, Vector3(sin(a) * 0.30, -0.02, cos(a) * 0.24), Vector3(0.16, 0.30, 0.05), LEATHER, 0.1, 0.9, Vector3(0.18, a, 0))
	_box(torso, Vector3(0, 0.10, 0), Vector3(0.46, 0.16, 0.30), LEATHER, 0.0, 0.95) # cintura
	_box(torso, Vector3(0, 0.13, 0.16), Vector3(0.14, 0.10, 0.03), BRONZE, 0.85, 0.35) # fivela
	# peitoral em camadas
	_box(torso, Vector3(0, 0.38, 0), Vector3(0.56, 0.52, 0.34), CHARCOAL, 0.2, 0.9)
	_box(torso, Vector3(0, 0.46, 0.10), Vector3(0.58, 0.40, 0.20), STEEL, 0.75, 0.42, Vector3(-0.06, 0, 0))
	_box(torso, Vector3(0, 0.30, 0.17), Vector3(0.50, 0.10, 0.06), STEEL_LIGHT, 0.8, 0.35, Vector3(0.25, 0, 0))
	_box(torso, Vector3(0, 0.58, 0.16), Vector3(0.52, 0.07, 0.05), BRONZE, 0.85, 0.35) # filete bronze
	# emblema do eclipse no peito
	_cyl(torso, Vector3(0, 0.48, 0.215), 0.075, 0.075, 0.02, BRONZE, 0.9, 0.3, Vector3(PI / 2.0, 0, 0))
	_cyl(torso, Vector3(0.035, 0.50, 0.225), 0.058, 0.058, 0.02, STEEL, 0.7, 0.4, Vector3(PI / 2.0, 0, 0))
	# cachecol bordô
	_cyl(torso, Vector3(0, 0.68, 0.02), 0.17, 0.21, 0.12, BURGUNDY, 0.0, 0.95)
	_box(torso, Vector3(0.14, 0.48, 0.20), Vector3(0.13, 0.34, 0.04), BURGUNDY, 0.0, 0.95, Vector3(0.12, 0, -0.08))
	# ---- capa bordô rasgada (atrás, -Z) ----
	cape = Node3D.new()
	cape.position = Vector3(0, 0.66, -0.20)
	torso.add_child(cape)
	var strip_lengths := [0.72, 0.88, 0.66, 0.82, 0.60]
	for i in range(5):
		var x := lerpf(-0.30, 0.30, float(i) / 4.0)
		var len_i: float = strip_lengths[i]
		_box(cape, Vector3(x, -len_i * 0.5, -0.03 - absf(x) * 0.10), Vector3(0.15, len_i, 0.035), BURGUNDY, 0.0, 0.98, Vector3(0.10, x * 0.5, x * 0.22))
	_box(cape, Vector3(0, -0.04, -0.02), Vector3(0.68, 0.10, 0.05), BURGUNDY, 0.0, 0.95)
	# ---- braços ----
	arm_l = _make_arm(-1.0)
	arm_r = _make_arm(1.0)
	fore_l = arm_l.get_node("Fore")
	fore_r = arm_r.get_node("Fore")
	# espada longa na mão direita (separada, acoplável)
	sword = Node3D.new()
	sword.position = Vector3(0, -0.34, 0.02)
	sword.rotation.x = -0.35
	sword.rotation.z = 0.85
	fore_r.add_child(sword)
	_cyl(sword, Vector3(0, 0.02, 0), 0.025, 0.028, 0.20, LEATHER, 0.0, 0.9) # cabo
	_sphere(sword, Vector3(0, -0.10, 0), 0.045, BRONZE, Vector3.ONE, 0.9, 0.3) # pomo
	_box(sword, Vector3(0, 0.14, 0), Vector3(0.30, 0.045, 0.06), BRONZE, 0.85, 0.35) # guarda
	_box(sword, Vector3(0, 0.72, 0), Vector3(0.085, 1.12, 0.022), BLADE, 0.95, 0.22) # lâmina
	_box(sword, Vector3(0, 1.32, 0), Vector3(0.06, 0.12, 0.02), BLADE, 0.95, 0.22, Vector3(0, 0, 0.0)) # ponta
	_box(sword, Vector3(0, 0.72, 0.014), Vector3(0.02, 1.05, 0.006), STEEL_LIGHT, 0.9, 0.3) # sulco
	# ---- cabeça: rosto visível, cabelo comprido, barba curta ----
	head = Node3D.new()
	head.position = Vector3(0, 0.82, 0.02)
	torso.add_child(head)
	_cyl(head, Vector3(0, -0.06, 0), 0.09, 0.11, 0.14, SKIN.darkened(0.08)) # pescoço
	_sphere(head, Vector3(0, 0.10, 0), 0.155, SKIN, Vector3(0.92, 1.08, 0.98)) # crânio/rosto
	_box(head, Vector3(0, 0.02, 0.13), Vector3(0.05, 0.09, 0.05), SKIN.darkened(0.05)) # nariz
	_box(head, Vector3(-0.058, 0.13, 0.135), Vector3(0.045, 0.018, 0.02), Color(0.05, 0.04, 0.04)) # olho
	_box(head, Vector3(0.058, 0.13, 0.135), Vector3(0.045, 0.018, 0.02), Color(0.05, 0.04, 0.04))
	_box(head, Vector3(-0.06, 0.175, 0.13), Vector3(0.07, 0.02, 0.02), HAIR, 0, 0.95, Vector3(0, 0, 0.18)) # sobrancelha
	_box(head, Vector3(0.06, 0.175, 0.13), Vector3(0.07, 0.02, 0.02), HAIR, 0, 0.95, Vector3(0, 0, -0.18))
	# barba curta
	_sphere(head, Vector3(0, -0.015, 0.055), 0.125, HAIR, Vector3(0.95, 0.85, 0.9), 0, 0.98)
	_box(head, Vector3(0, 0.015, 0.145), Vector3(0.09, 0.025, 0.02), SKIN.darkened(0.18)) # boca
	# cabelo comprido: topo + laterais + costas até os ombros
	_sphere(head, Vector3(0, 0.16, -0.035), 0.165, HAIR, Vector3(0.98, 1.02, 1.0), 0, 0.95)
	_box(head, Vector3(0, -0.10, -0.14), Vector3(0.30, 0.48, 0.10), HAIR, 0, 0.97, Vector3(0.10, 0, 0))
	_box(head, Vector3(-0.155, -0.02, -0.02), Vector3(0.07, 0.38, 0.16), HAIR, 0, 0.97)
	_box(head, Vector3(0.155, -0.02, -0.02), Vector3(0.07, 0.38, 0.16), HAIR, 0, 0.97)
	_box(head, Vector3(0, 0.235, 0.09), Vector3(0.26, 0.07, 0.10), HAIR, 0, 0.95, Vector3(0.35, 0, 0)) # franja

func _make_leg(side_x: float) -> Node3D:
	var hip := Node3D.new()
	hip.position = Vector3(side_x, 0.92, 0)
	add_child(hip)
	_box(hip, Vector3(0, -0.22, 0), Vector3(0.19, 0.44, 0.22), CHARCOAL, 0.15, 0.9) # coxa
	_box(hip, Vector3(0, -0.20, 0.10), Vector3(0.17, 0.34, 0.06), STEEL, 0.7, 0.45) # placa da coxa
	var shin := Node3D.new()
	shin.name = "Shin"
	shin.position = Vector3(0, -0.44, 0)
	hip.add_child(shin)
	_sphere(shin, Vector3(0, 0.0, 0.09), 0.085, BRONZE, Vector3(1, 1, 0.7), 0.85, 0.35) # joelheira
	_box(shin, Vector3(0, -0.20, 0), Vector3(0.16, 0.40, 0.18), LEATHER, 0.0, 0.95) # canela/bota
	_box(shin, Vector3(0, -0.18, 0.09), Vector3(0.15, 0.34, 0.05), STEEL, 0.75, 0.4) # greva
	_box(shin, Vector3(0, -0.44, 0.07), Vector3(0.17, 0.09, 0.32), LEATHER.darkened(0.15), 0.0, 0.9) # pé da bota
	return hip

func _make_arm(side: float) -> Node3D:
	var shoulder := Node3D.new()
	shoulder.position = Vector3(side * 0.36, 0.58, 0)
	torso.add_child(shoulder)
	# ombreira em camadas
	_sphere(shoulder, Vector3(side * 0.05, 0.04, 0), 0.17, STEEL, Vector3(1.05, 0.85, 1.05), 0.8, 0.38)
	_sphere(shoulder, Vector3(side * 0.07, -0.06, 0), 0.15, STEEL_LIGHT, Vector3(1.0, 0.7, 1.0), 0.8, 0.4)
	_box(shoulder, Vector3(side * 0.08, -0.13, 0), Vector3(0.24, 0.05, 0.26), BRONZE, 0.85, 0.35)
	_box(shoulder, Vector3(side * 0.03, -0.24, 0), Vector3(0.16, 0.34, 0.18), CHARCOAL, 0.15, 0.9) # braço
	var fore := Node3D.new()
	fore.name = "Fore"
	fore.position = Vector3(side * 0.03, -0.42, 0)
	shoulder.add_child(fore)
	_box(fore, Vector3(0, -0.16, 0), Vector3(0.15, 0.34, 0.17), STEEL, 0.75, 0.42) # antebraço/vambrace
	_box(fore, Vector3(0, -0.05, 0.09), Vector3(0.13, 0.05, 0.03), BRONZE, 0.85, 0.35)
	_sphere(fore, Vector3(0, -0.38, 0.01), 0.075, LEATHER, Vector3(0.9, 1.1, 0.95), 0, 0.9) # mão/luva
	shoulder.rotation.z = side * 0.14
	return shoulder

func play_attack(combo_index: int) -> void:
	attack_t = 0.0
	attack_combo = combo_index
	if rig_active and rig_anim != null:
		rig_clip = "Sword_Attack"
		rig_anim.stop()
		rig_anim.speed_scale = 2.4
		rig_anim.play("Sword_Attack", 0.08)

func play_special() -> void:
	special_t = 0.0

func play_dash() -> void:
	dash_t = 0.0

func play_hurt() -> void:
	hurt_t = 0.0

func _process(delta: float) -> void:
	time += delta
	var parent_body := get_parent() as CharacterBody3D
	var speed := 0.0
	if parent_body != null:
		speed = Vector2(parent_body.velocity.x, parent_body.velocity.z).length()
	var moving := clampf(speed / 6.0, 0.0, 1.4)
	if rig_active:
		_rig_process(delta, speed)
		return
	walk_phase += delta * (2.0 + speed * 1.55)
	var swing := sin(walk_phase) * 0.62 * moving
	leg_l.rotation.x = swing
	leg_r.rotation.x = -swing
	shin_l.rotation.x = maxf(0.0, -sin(walk_phase - 0.6)) * 0.75 * moving
	shin_r.rotation.x = maxf(0.0, sin(walk_phase - 0.6)) * 0.75 * moving
	# respiração / idle
	var breathe := sin(time * 1.7) * 0.012
	torso.position.y = 0.92 + breathe + absf(sin(walk_phase)) * 0.035 * moving
	torso.rotation.x = 0.10 * moving
	torso.rotation.y = sin(walk_phase) * 0.07 * moving
	head.rotation.y = sin(time * 0.6) * 0.05 * (1.0 - moving)
	arm_l.rotation.x = -swing * 0.8
	fore_l.rotation.x = -0.35 - maxf(0.0, sin(walk_phase)) * 0.3 * moving
	arm_r.rotation.x = swing * 0.55
	fore_r.rotation.x = -0.30
	cape.rotation.x = 0.08 + moving * 0.38 + sin(time * 2.3) * 0.045
	cape.rotation.z = sin(time * 1.9) * 0.04
	# ataque: arco da espada (3 combos)
	if attack_t >= 0.0:
		attack_t += delta / 0.34
		var t := clampf(attack_t, 0.0, 1.0)
		var ease := 1.0 - pow(1.0 - t, 3.0)
		match attack_combo:
			0: # corte diagonal descendente
				arm_r.rotation.x = lerpf(-2.3, 0.55, ease)
				arm_r.rotation.z = lerpf(0.9, -0.5, ease)
				torso.rotation.y = lerpf(-0.45, 0.35, ease)
			1: # corte horizontal reverso
				arm_r.rotation.x = lerpf(-0.4, -1.15, ease)
				arm_r.rotation.z = lerpf(-1.5, 1.2, ease)
				torso.rotation.y = lerpf(0.55, -0.5, ease)
			_: # estocada / corte vertical final
				arm_r.rotation.x = lerpf(-2.7, 0.25, ease)
				arm_r.rotation.z = lerpf(0.15, 0.1, ease)
				torso.rotation.x = lerpf(-0.15, 0.38, ease)
		fore_r.rotation.x = lerpf(-0.9, -0.15, ease)
		if attack_t >= 1.0:
			attack_t = -1.0
			arm_r.rotation.z = 0.14
	# especial: giro completo
	if special_t >= 0.0:
		special_t += delta / 0.55
		var st := clampf(special_t, 0.0, 1.0)
		rotation.y = st * TAU
		arm_r.rotation.x = -1.5
		arm_r.rotation.z = 1.35
		arm_l.rotation.x = -0.6
		arm_l.rotation.z = -1.1
		cape.rotation.x = 0.75
		if special_t >= 1.0:
			special_t = -1.0
			rotation.y = 0.0
			arm_r.rotation.z = 0.14
			arm_l.rotation.z = -0.14
	# esquiva: inclinação
	if dash_t >= 0.0:
		dash_t += delta / 0.32
		var dt := clampf(dash_t, 0.0, 1.0)
		torso.rotation.x += sin(dt * PI) * 0.55
		cape.rotation.x += sin(dt * PI) * 0.7
		if dash_t >= 1.0:
			dash_t = -1.0
	# dano: recuo
	if hurt_t >= 0.0:
		hurt_t += delta / 0.25
		var ht := clampf(hurt_t, 0.0, 1.0)
		torso.rotation.x -= sin(ht * PI) * 0.22
		if hurt_t >= 1.0:
			hurt_t = -1.0

# ---- Rig UAL original (Quaternius, CC0): esqueleto de 65 ossos do GLB,
# peças procedurais do Kael acopladas via BoneAttachment3D, clips reais
# Idle/Walk/Jog/Sword_Attack/Roll/Hit dirigindo o corpo. ----
func _attach_ual_rig() -> void:
	var packed := load("res://assets/ual/UAL1_Standard.glb") as PackedScene
	if packed == null:
		return
	var rig := packed.instantiate()
	rig.name = "UALRig"
	add_child(rig)
	var skeleton: Skeleton3D = null
	var anim: AnimationPlayer = null
	var stack: Array[Node] = [rig]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		if n is Skeleton3D:
			skeleton = n
		if n is AnimationPlayer:
			anim = n
		if n is MeshInstance3D:
			(n as MeshInstance3D).visible = false # manequim oculto: quem aparece é o Kael
		for c in n.get_children():
			stack.append(c)
	if skeleton == null or anim == null:
		rig.queue_free()
		return
	rig_anim = anim
	# [peça, osso, rotação Z desejada no espaço do Kael (T-pose dos braços)]
	var links := [
		[torso, "pelvis", 0.0],
		[head, "Head", 0.0],
		[arm_l, "upperarm_r", -PI / 2.0],
		[arm_r, "upperarm_l", PI / 2.0],
		[fore_l, "lowerarm_r", -PI / 2.0],
		[fore_r, "lowerarm_l", PI / 2.0],
		[leg_l, "thigh_r", 0.0],
		[leg_r, "thigh_l", 0.0],
		[shin_l, "calf_r", 0.0],
		[shin_r, "calf_l", 0.0],
	]
	var skel_rel := global_transform.affine_inverse() * skeleton.global_transform
	for link in links:
		var part: Node3D = link[0]
		var bone_name: String = link[1]
		var idx := skeleton.find_bone(bone_name)
		if idx < 0 or part == null:
			continue
		var attach := BoneAttachment3D.new()
		attach.bone_name = bone_name
		skeleton.add_child(attach)
		var attach_rel := skel_rel * skeleton.get_bone_global_rest(idx)
		var desired_basis := Basis(Vector3(0, 0, 1), float(link[2]))
		part.reparent(attach, false)
		part.transform = Transform3D(attach_rel.basis.inverse() * desired_basis, Vector3.ZERO)
	# ajustes finos de pivô
	torso.position = Vector3(0, -0.06, 0)
	head.position = Vector3(0, -0.04, 0)
	# luz de contorno fria p/ o Kael ler contra a cidade escura
	var rim := OmniLight3D.new()
	rim.light_color = Color(0.55, 0.65, 1.0)
	rim.light_energy = 0.55
	rim.omni_range = 3.2
	rim.position = Vector3(0, 1.9, -1.1)
	add_child(rim)
	rig_active = true
	rig_clip = "Idle"
	anim.speed_scale = 1.0
	anim.play("Idle", 0.2)

func _rig_process(delta: float, speed: float) -> void:
	cape.rotation.x = 0.10 + clampf(speed / 6.0, 0.0, 1.2) * 0.35 + sin(time * 2.3) * 0.045
	cape.rotation.z = sin(time * 1.9) * 0.04
	var clip := "Idle"
	var rate := 1.0
	if attack_t >= 0.0:
		attack_t += delta / 0.34
		if attack_t >= 1.0:
			attack_t = -1.0
		return # Sword_Attack já disparado em play_attack
	elif special_t >= 0.0:
		special_t += delta / 0.55
		rotation.y = clampf(special_t, 0.0, 1.0) * TAU
		clip = "Sword_Attack"
		rate = 1.8
		if special_t >= 1.0:
			special_t = -1.0
			rotation.y = 0.0
	elif dash_t >= 0.0:
		dash_t += delta / 0.45
		clip = "Roll"
		rate = 1.6
		if dash_t >= 1.0:
			dash_t = -1.0
	elif hurt_t >= 0.0:
		hurt_t += delta / 0.35
		clip = "Hit_Chest"
		rate = 1.6
		if hurt_t >= 1.0:
			hurt_t = -1.0
	elif speed > 3.4:
		clip = "Jog_Fwd"
		rate = clampf(speed / 4.6, 0.8, 1.5)
	elif speed > 0.35:
		clip = "Walk"
		rate = clampf(speed / 2.2, 0.7, 1.4)
	if clip != rig_clip:
		rig_clip = clip
		rig_anim.speed_scale = rate
		rig_anim.play(clip, 0.18)
	elif rig_anim.speed_scale != rate:
		rig_anim.speed_scale = rate
