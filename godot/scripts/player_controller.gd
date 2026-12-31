extends CharacterBody3D
class_name KaelController
signal stats_changed(hp:float,max_hp:float,mana:float,max_mana:float)
signal action_used(action_name:String)
signal player_died
signal interact_requested
@export var move_speed:=6.0
@export var acceleration:=22.0
@export var turn_speed:=13.0
@export var max_hp:=130.0
@export var max_mana:=100.0
var hp:=130.0
var mana:=100.0
var input_vector:=Vector2.ZERO
var attack_cooldown:=0.0
var special_cooldown:=0.0
var dash_cooldown:=0.0
var potion_cooldown:=0.0
var invulnerable:=0.0
var level:=1
var xp:=0
var gold:=36
var potions:=3
var kills:=0
var weapon_damage_bonus:=0.0
var armor_defense:=0.0
var combo:=0
var attack_buffer:=0.0
var hitstop_timer:=0.0
var player_dead:=false
@onready var camera_pivot:Node3D=$CameraPivot
@onready var visual:KaelVisual=$VisualRoot
func _ready()->void:
	hp=max_hp; mana=max_mana
	# sombra blob barata sob o Kael (sem shadow map)
	var blob:=MeshInstance3D.new();var bm:=CylinderMesh.new();bm.top_radius=0.55;bm.bottom_radius=0.55;bm.height=0.02;bm.radial_segments=20
	blob.mesh=bm;blob.position=Vector3(0,0.04,0)
	var bmat:=StandardMaterial3D.new();bmat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA;bmat.albedo_color=Color(0,0,0,0.42);bmat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	blob.material_override=bmat;add_child(blob)
	# câmera independente do corpo: girar o Kael não gira a câmera junto
	camera_pivot.top_level=true
	camera_pivot.global_position=global_position+Vector3(0,1.55,0)
	camera_pivot.global_rotation=Vector3.ZERO
	_bind("move_left",KEY_A); _bind("move_right",KEY_D); _bind("move_forward",KEY_W); _bind("move_back",KEY_S)
	_bind("attack",KEY_J); _bind("dash",KEY_K); _bind("special",KEY_Q); _bind("potion",KEY_R); _bind("interact",KEY_E)
func _bind(action:StringName,key:Key)->void:
	if not InputMap.has_action(action): InputMap.add_action(action)
	for e in InputMap.action_get_events(action):
		if e is InputEventKey and e.physical_keycode==key: return
	var event:=InputEventKey.new(); event.physical_keycode=key; InputMap.action_add_event(action,event)
func set_move_input(value:Vector2)->void: input_vector=value.limit_length(1.0)
func _physics_process(delta:float)->void:
	if player_dead:return
	attack_cooldown=maxf(0,attack_cooldown-delta); attack_buffer=maxf(0,attack_buffer-delta)
	if hitstop_timer>0.0:
		hitstop_timer-=delta
		if hitstop_timer<=0.0:Engine.time_scale=1.0
	if attack_buffer>0.0 and attack_cooldown<=0.0:
		attack_buffer=0.0;perform_attack()
	special_cooldown=maxf(0,special_cooldown-delta)
	dash_cooldown=maxf(0,dash_cooldown-delta); potion_cooldown=maxf(0,potion_cooldown-delta); invulnerable=maxf(0,invulnerable-delta)
	var keyboard:=Input.get_vector("move_left","move_right","move_forward","move_back")
	var input:=input_vector if input_vector.length_squared()>0.001 else keyboard
	var basis:=camera_pivot.global_transform.basis
	var forward:Vector3=-basis.z; var right:Vector3=basis.x
	forward.y=0; right.y=0
	var direction:Vector3=(right.normalized()*input.x+forward.normalized()*-input.y).normalized()
	velocity.x=move_toward(velocity.x,direction.x*move_speed,acceleration*delta)
	velocity.z=move_toward(velocity.z,direction.z*move_speed,acceleration*delta)
	if not is_on_floor():velocity.y-=18.0*delta
	else:velocity.y=0
	if direction.length_squared()>0.01:rotation.y=lerp_angle(rotation.y,atan2(direction.x,direction.z),1.0-exp(-turn_speed*delta))
	move_and_slide()
	# câmera suave (padrão third-person, código próprio): segue sem travar no mobile
	camera_pivot.global_position=camera_pivot.global_position.lerp(global_position+Vector3(0,1.55,0),1.0-exp(-10.0*delta))
	if Input.is_action_just_pressed("attack"):perform_attack()
	if Input.is_action_just_pressed("dash"):perform_dash()
	if Input.is_action_just_pressed("special"):perform_special()
	if Input.is_action_just_pressed("potion"):use_potion()
	if Input.is_action_just_pressed("interact"):interact_requested.emit()
func perform_attack()->void:
	if player_dead:return
	if attack_cooldown>0:
		attack_buffer=0.15 # buffer de input
		return
	attack_cooldown=0.38; combo=(combo+1)%3
	if is_instance_valid(visual):visual.play_attack(combo)
	_spawn_slash()
	# soft-lock: encara o inimigo mais próximo e avança até ele
	var nearest:Node3D=null;var nearest_d:=5.2
	for enemy in get_tree().get_nodes_in_group("enemies"):
		if not is_instance_valid(enemy):continue
		var dd:=global_position.distance_to(enemy.global_position)
		if dd<nearest_d:nearest_d=dd;nearest=enemy
	if nearest!=null:
		var to:=nearest.global_position-global_position;to.y=0
		rotation.y=atan2(to.x,to.z)
		if nearest_d>2.3:
			var step:=to.normalized()*minf(0.85,nearest_d-1.9)
			global_position+=step
	var hits:=0
	for enemy in get_tree().get_nodes_in_group("enemies"):
		if not is_instance_valid(enemy):continue
		if global_position.distance_to(enemy.global_position)<=3.1:
			var toward:Vector3=(enemy.global_position-global_position).normalized()
			if (-global_transform.basis.z).dot(toward)>-0.15:
				enemy.receive_damage(34.0+level*4.0+combo*7.0+weapon_damage_bonus); hits+=1
	if hits>0:
		Engine.time_scale=0.18;hitstop_timer=0.045 # hitstop: peso do impacto
	action_used.emit("Golpe acertou %d alvo(s)"%hits if hits>0 else "Ataque")
func perform_dash()->void:
	if dash_cooldown>0 or player_dead:return
	dash_cooldown=2.2; invulnerable=0.32
	if is_instance_valid(visual):visual.play_dash()
	var dir:Vector3=-camera_pivot.global_transform.basis.z
	dir.y=0
	if input_vector.length_squared()>0.01:
		dir=camera_pivot.global_transform.basis.x*input_vector.x-camera_pivot.global_transform.basis.z*input_vector.y; dir.y=0
	velocity.x=dir.normalized().x*15; velocity.z=dir.normalized().z*15
	action_used.emit("Esquiva")
func perform_special()->void:
	if player_dead:return
	if special_cooldown>0 or mana<30:action_used.emit("Energia insuficiente");return
	mana-=30; special_cooldown=7
	if is_instance_valid(visual):visual.play_special()
	_spawn_special_ring()
	var hits:=0
	for enemy in get_tree().get_nodes_in_group("enemies"):
		if is_instance_valid(enemy) and global_position.distance_to(enemy.global_position)<=6.5:
			enemy.receive_damage(82.0+level*8.0+weapon_damage_bonus*1.5);hits+=1
	stats_changed.emit(hp,max_hp,mana,max_mana);action_used.emit("Explosão de cinzas · %d atingidos"%hits)
func use_potion()->void:
	if potion_cooldown>0 or potions<=0 or hp>=max_hp or player_dead:return
	potions-=1;hp=minf(max_hp,hp+65);mana=minf(max_mana,mana+20);potion_cooldown=1
	stats_changed.emit(hp,max_hp,mana,max_mana);action_used.emit("Poção consumida")
func receive_damage(amount:float)->void:
	if invulnerable>0 or player_dead:return
	amount=maxf(0.0,amount)
	hp=maxf(0,hp-maxf(1.0,amount-armor_defense));stats_changed.emit(hp,max_hp,mana,max_mana)
	if is_instance_valid(visual):visual.play_hurt()
	if hp<=0:player_dead=true;player_died.emit()
func add_rewards(gained_xp:int,gained_gold:int)->void:
	xp+=gained_xp;gold+=gained_gold
	var threshold:=level*120
	var levels_gained:=0
	while xp>=threshold and level<1000:
		xp-=threshold;level+=1;max_hp+=12;max_mana+=8;levels_gained+=1;threshold=level*120
	if levels_gained>0:hp=max_hp;mana=max_mana;action_used.emit("Nível %d alcançado!"%level)
	stats_changed.emit(hp,max_hp,mana,max_mana)
func get_cooldowns()->Dictionary:
	return {"ATACAR":attack_cooldown,"ESQUIVA":dash_cooldown,"ESPECIAL":special_cooldown,"POÇÃO":potion_cooldown}

func _spawn_slash()->void:
	var slash:=Node3D.new()
	slash.position=Vector3(0,1.12,0)
	add_child(slash)
	var mat:=StandardMaterial3D.new()
	mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color=Color(1.0,0.74,0.36,0.75)
	mat.emission_enabled=true
	mat.emission=Color(1.0,0.52,0.16)
	for i in range(9):
		var a:=lerpf(-1.15,1.15,float(i)/8.0)
		var seg:=MeshInstance3D.new()
		var mesh:=BoxMesh.new()
		mesh.size=Vector3(0.62,0.10,0.16)
		seg.mesh=mesh
		seg.material_override=mat
		seg.position=Vector3(sin(a)*2.05,sin(float(i)/8.0*PI)*0.35,cos(a)*2.05)
		seg.rotation.y=a
		slash.add_child(seg)
	var tween:=create_tween()
	tween.set_parallel(true)
	tween.tween_property(slash,"rotation:y",-0.9,0.24)
	tween.tween_property(mat,"albedo_color:a",0.0,0.24)
	tween.chain().tween_callback(slash.queue_free)
func _spawn_special_ring()->void:
	# Kenney Particle Pack (CC0): explosão mágica do especial
	var burst:=GPUParticles3D.new()
	burst.amount=64;burst.lifetime=0.7;burst.one_shot=true;burst.explosiveness=0.92
	burst.visibility_aabb=AABB(Vector3(-8,-3,-8),Vector3(16,8,16))
	var pm:=ParticleProcessMaterial.new()
	pm.direction=Vector3(0,1,0);pm.spread=180.0;pm.gravity=Vector3(0,-2.5,0)
	pm.initial_velocity_min=3.5;pm.initial_velocity_max=7.5
	pm.scale_min=0.5;pm.scale_max=1.1
	pm.color=Color(0.72,0.55,1.0)
	burst.process_material=pm
	var quad:=QuadMesh.new();quad.size=Vector2(0.42,0.42)
	var qm:=StandardMaterial3D.new();qm.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	qm.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	qm.albedo_texture=load("res://addons/kenney_particle_pack/magic_02.png")
	qm.billboard_mode=BaseMaterial3D.BILLBOARD_ENABLED
	quad.material=qm;burst.draw_pass_1=quad
	burst.position=Vector3(0,1.0,0);add_child(burst);burst.emitting=true
	get_tree().create_timer(1.4).timeout.connect(burst.queue_free)
	var ring:=MeshInstance3D.new()
	var mesh:=TorusMesh.new()
	mesh.inner_radius=5.6
	mesh.outer_radius=6.4
	mesh.rings=48
	mesh.ring_segments=8
	ring.mesh=mesh
	var mat:=StandardMaterial3D.new()
	mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color=Color(0.62,0.42,1.0,0.65)
	mat.emission_enabled=true
	mat.emission=Color(0.45,0.25,1.0)
	ring.material_override=mat
	ring.position=Vector3(0,0.35,0)
	add_child(ring)
	var tween:=create_tween()
	tween.set_parallel(true)
	tween.tween_property(ring,"scale",Vector3(1.25,1.25,1.25),0.45)
	tween.tween_property(mat,"albedo_color:a",0.0,0.45)
	tween.chain().tween_callback(ring.queue_free)
