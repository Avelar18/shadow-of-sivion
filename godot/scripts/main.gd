extends Node3D
const PLAYER_SCENE:PackedScene=preload("res://scenes/player.tscn")
const SAVE_PATH:="user://shadow-of-sivion-save.json"
const LEGACY_PATH:="user://shadow-of-sivion-legacy.json"
var player:KaelController
var hud:GameHUD
var save_timer:=0.0
var merchant_purchase_armed:=false
var hud_timer:=0.0
var snow:GPUParticles3D
var quest_index:=0
var inventory:Array=[]
var equipped:Dictionary={"arma":null,"armadura":null,"elmo":null}
var opened_chests:Array=[]
var current_save_loaded:=false
var last_checkpoint_position:=Vector3(0,0.1,62)
var quest_names:=["Fale com Marta, a Vigia","Derrote os guardiões da estrada","Encontre a chave da cripta","Derrote Malachar","O Eclipse foi quebrado"]
func _ready()->void:
	hud=$HUD
	# culling: frustum (motor) + occlusion + LOD por distância (mobile)
	get_viewport().use_occlusion_culling=true
	get_viewport().mesh_lod_threshold=2.0
	_setup_environment();_build_world();_build_town();_build_density_relief();_build_landmarks();_build_church();_build_city_exits();_spawn_player();_spawn_enemy_roster();_spawn_npcs();_spawn_chests();_connect_hud();_load_current_save();_try_import_legacy();_restore_opened_chests();_update_hud()
func _setup_environment()->void:
	var e:=Environment.new();e.background_mode=Environment.BG_SKY
	var sky:=Sky.new();var m:=ProceduralSkyMaterial.new();m.sky_top_color=Color(0.07,0.055,0.14);m.sky_horizon_color=Color(0.34,0.18,0.34);m.sky_curve=0.12;m.ground_bottom_color=Color(0.015,0.015,0.03);m.ground_horizon_color=Color(0.14,0.08,0.06);m.sun_angle_max=18.0;m.sun_curve=0.08;sky.sky_material=m;e.sky=sky
	e.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR;e.ambient_light_color=Color(0.42,0.40,0.52);e.ambient_light_energy=0.86
	e.tonemap_mode=Environment.TONE_MAPPER_FILMIC;e.tonemap_exposure=1.08;e.tonemap_white=1.1
	e.fog_enabled=true;e.fog_light_color=Color(0.165,0.13,0.22);e.fog_light_energy=0.8;e.fog_density=0.0062;e.fog_sky_affect=0.45
	e.glow_enabled=true;e.glow_intensity=0.55;e.glow_strength=0.85;e.glow_bloom=0.08;e.glow_blend_mode=Environment.GLOW_BLEND_MODE_SOFTLIGHT
	e.adjustment_enabled=true;e.adjustment_brightness=1.03;e.adjustment_contrast=1.10;e.adjustment_saturation=1.12
	$WorldEnvironment.environment=e
	$Sun.light_energy=0.92;$Sun.shadow_enabled=false # sombra estática desenhada no chão (leve, sem shadow map)
func _build_world()->void:
	var body:=StaticBody3D.new();var mesh:=PlaneMesh.new();mesh.size=Vector2(240,240);var ground:=MeshInstance3D.new();ground.mesh=mesh
	var mat:=StandardMaterial3D.new();mat.albedo_color=Color(0.85,0.88,0.82);mat.roughness=0.96
	var noise:=FastNoiseLite.new();noise.noise_type=FastNoiseLite.TYPE_SIMPLEX_SMOOTH;noise.frequency=0.045;noise.fractal_octaves=5
	var noise_tex:=NoiseTexture2D.new();noise_tex.width=512;noise_tex.height=512;noise_tex.seamless=true;noise_tex.noise=noise
	var ramp:=Gradient.new();ramp.set_color(0,Color(0.03,0.055,0.04));ramp.set_color(1,Color(0.26,0.34,0.24));noise_tex.color_ramp=ramp
	mat.albedo_texture=noise_tex;mat.uv1_scale=Vector3(90,90,90)
	var normal_noise:=FastNoiseLite.new();normal_noise.frequency=0.09;normal_noise.fractal_octaves=4
	var normal_tex:=NoiseTexture2D.new();normal_tex.width=256;normal_tex.height=256;normal_tex.seamless=true;normal_tex.as_normal_map=true;normal_tex.bump_strength=2.2;normal_tex.noise=normal_noise
	mat.normal_enabled=true;mat.normal_texture=normal_tex;mat.normal_scale=0.55
	ground.material_override=mat;body.add_child(ground)
	var collision:=CollisionShape3D.new();var shape:=BoxShape3D.new();shape.size=Vector3(240,1,240);collision.shape=shape;collision.position.y=-0.5;body.add_child(collision);$WorldRoot.add_child(body)
	for i in range(17):
		var road:=MeshInstance3D.new();var slab:=BoxMesh.new();slab.size=Vector3(5.5,0.12,7);road.mesh=slab;road.position=Vector3(0,0.02,64-float(i)*8);var stone:=StandardMaterial3D.new();stone.albedo_color=Color(0.42,0.41,0.46);stone.roughness=0.66;stone.metallic=0.05;stone.uv1_scale=Vector3(6,6,6);stone.normal_enabled=true;stone.normal_texture=normal_tex;stone.normal_scale=0.8;road.material_override=stone;$WorldRoot.add_child(road)
	for i in range(8):
		var pillar:=MeshInstance3D.new();var pm:=BoxMesh.new();pm.size=Vector3(1.3,5,1.3);pillar.mesh=pm;pillar.position=Vector3(sin(float(i)*0.8)*16,2.5,-48-cos(float(i)*0.8)*16);var sm:=StandardMaterial3D.new();sm.albedo_color=Color(0.22,0.20,0.22);pillar.material_override=sm;$WorldRoot.add_child(pillar)
	var rng:=RandomNumberGenerator.new()
	rng.seed=90821
	var trunk_mesh:=CylinderMesh.new()
	trunk_mesh.top_radius=0.30
	trunk_mesh.bottom_radius=0.52
	trunk_mesh.height=1.0
	var crown_mesh:=SphereMesh.new()
	crown_mesh.radius=1.0
	crown_mesh.height=2.0
	crown_mesh.radial_segments=12
	crown_mesh.rings=7
	var trunks:=MultiMesh.new()
	trunks.transform_format=MultiMesh.TRANSFORM_3D
	trunks.mesh=trunk_mesh
	var crowns:=MultiMesh.new()
	crowns.transform_format=MultiMesh.TRANSFORM_3D
	crowns.mesh=crown_mesh
	var tree_transforms:Array[Transform3D]=[]
	var crown_transforms:Array[Transform3D]=[]
	for i in range(100):
		var x:=rng.randf_range(-100,100)
		var z:=rng.randf_range(-100,100)
		if absf(x)<9:continue
		if absf(x)<20 and z>24:continue
		var height:=rng.randf_range(2.0,3.0)
		var crown_radius:=rng.randf_range(1.05,1.75)
		tree_transforms.append(Transform3D(Basis().scaled(Vector3(1,height,1)),Vector3(x,height*0.5,z)))
		for layer in range(3):
			var lr:=crown_radius*(1.0-float(layer)*0.24)
			crown_transforms.append(Transform3D(Basis(Vector3.UP,rng.randf_range(0,TAU)).scaled(Vector3(lr,lr*0.52,lr*0.92)),Vector3(x+rng.randf_range(-0.35,0.35),height+0.75+float(layer)*0.62,z+rng.randf_range(-0.35,0.35))))
	trunks.instance_count=tree_transforms.size()
	crowns.instance_count=crown_transforms.size()
	for i in range(tree_transforms.size()):
		trunks.set_instance_transform(i,tree_transforms[i])
		crowns.set_instance_transform(i,crown_transforms[i])
	var trunk_node:=MultiMeshInstance3D.new()
	trunk_node.multimesh=trunks
	var bark:=StandardMaterial3D.new()
	bark.albedo_color=Color(0.20,0.12,0.09)
	trunk_node.material_override=bark
	trunk_node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	$WorldRoot.add_child(trunk_node)
	var crown_node:=MultiMeshInstance3D.new()
	crown_node.multimesh=crowns
	var leaves:=StandardMaterial3D.new()
	leaves.albedo_color=Color(0.13,0.26,0.19);leaves.roughness=0.95
	crown_node.material_override=leaves
	crown_node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	$WorldRoot.add_child(crown_node)
func _spawn_player()->void:
	player=PLAYER_SCENE.instantiate() as KaelController;player.position=last_checkpoint_position;player.rotation.y=PI;$WorldRoot.add_child(player);player.stats_changed.connect(_on_stats_changed);player.action_used.connect(func(msg:String):hud.show_notice(msg));player.interact_requested.connect(_interact)
func _spawn_enemy_roster()->void:
	var roster=[
		["cultista","Cultista do Eclipse",70,9,3.1,2.4,26,-12,-7,2],
		["esqueleto","Esqueleto de Valdris",95,12,3.4,1.9,30,12,-20,3],
		["lobo","Lobo das Cinzas",60,10,5.6,1.7,24,-34,8,2],
		["aranha","Aranha da Cripta",55,8,4.6,1.8,24,-44,-22,4],
		["golem","Golem de Pedra Negra",340,26,2.0,3.0,90,-66,-36,6],
		["espectro","Espectro Faminto",85,11,3.8,2.1,38,42,-16,5],
		["cavaleiro","Cavaleiro Caído",260,20,3.6,2.2,80,64,-42,7],
		["morcego","Morcego do Eclipse",42,7,6.2,1.6,18,38,28,3],
		["cultista","Cultista do Eclipse",70,9,3.1,2.4,26,20,-42,4],
		["esqueleto","Esqueleto de Valdris",95,12,3.4,1.9,30,-18,-36,4],
		["aranha","Aranha da Cripta",55,8,4.6,1.8,24,72,12,5],
		["lobo","Lobo das Cinzas",60,10,5.6,1.7,24,-72,26,4],
		["cavaleiro","Guardião da Cripta",260,20,3.6,2.2,120,0,-58,8],
		["malachar","Malachar, o Devorador",2400,30,3.3,3.4,600,0,-104,10],
		["golem","Golem Vampírico",340,26,2.0,3.0,90,-84,-48,7],
		["cavaleiro","Cavaleiro Flamejante",260,20,3.6,2.2,80,82,36,7]
	]
	for r in roster:
		var enemy:=SivionEnemy.new()
		enemy.enemy_kind=r[0]
		enemy.display_name=r[1]
		enemy.max_hp=float(r[2])*(1.0+float(r[9]-1)*0.22)
		enemy.damage=float(r[3])*(1.0+float(r[9]-1)*0.14)
		enemy.move_speed=float(r[4])
		enemy.attack_range=float(r[5])
		enemy.reward_xp=int(r[6])
		enemy.reward_gold=6+int(r[9])*3
		enemy.level=int(r[9])
		enemy.is_boss=r[0]=="malachar"
		if r[1]=="Golem Vampírico":
			enemy.elite_affix="Vampírico"
			enemy.max_hp*=2.6
			enemy.damage*=1.35
			enemy.reward_xp*=3
			enemy.reward_gold*=4
		elif r[1]=="Cavaleiro Flamejante":
			enemy.elite_affix="Flamejante"
			enemy.max_hp*=2.6
			enemy.damage*=1.35
			enemy.reward_xp*=3
			enemy.reward_gold*=4
		enemy.position=Vector3(float(r[7]),0.1,float(r[8]))
		enemy.player=player
		enemy.defeated.connect(_on_enemy_defeated)
		enemy.phase_changed.connect(_on_boss_phase)
		$WorldRoot.add_child(enemy)
func _on_boss_phase(phase:int)->void:
	if is_instance_valid(hud):
		hud.show_notice("Malachar entrou na fase %d!"%phase)
func _spawn_chests()->void:
	var spots=[["chest_road_01",Vector3(-18,0.1,10)],["chest_ruins_01",Vector3(18,0.1,-26)],["chest_crypt_01",Vector3(0,0.1,-66)]]
	for entry in spots:
		var chest:=SivionChest.new();chest.chest_id=entry[0];chest.position=entry[1];$WorldRoot.add_child(chest)
func _restore_opened_chests()->void:
	for n in get_tree().get_nodes_in_group("chests"):
		if n is SivionChest and opened_chests.has(n.chest_id):
			n.set_opened(true)
func _spawn_loot(position:Vector3,data:Dictionary)->void:
	var drop:=SivionLoot.new();drop.item_data=data.duplicate(true);drop.position=position+Vector3(0,0.1,0);$WorldRoot.add_child(drop)
func _apply_equipment_stats()->void:
	player.weapon_damage_bonus=float(equipped.get("arma",{}).get("damage",0.0)) if equipped.get("arma") is Dictionary else 0.0
	player.armor_defense=float(equipped.get("armadura",{}).get("defense",0.0)) if equipped.get("armadura") is Dictionary else 0.0
func _equip_item(data:Dictionary)->void:
	var slot:=str(data.get("slot",""))
	if not equipped.has(slot):return
	equipped[slot]=data.duplicate(true)
	player.weapon_damage_bonus=float(equipped.get("arma",{}).get("damage",0.0)) if equipped.get("arma") is Dictionary else 0.0
	player.armor_defense=float(equipped.get("armadura",{}).get("defense",0.0)) if equipped.get("armadura") is Dictionary else 0.0
func _spawn_npcs()->void:
	var entries=[["Marta, a Vigia","vigia","Kael, a estrada ao norte foi tomada. Investigue a cripta e encontre a chave." ,Vector3(3.5,0.1,55)],["Ivar, o Mercador","mercador","Tenho poções para vender. Uma poção custa 18 moedas. Use o botão E para negociar.",Vector3(-9.5,0.1,43)],["Bruno, o Ferreiro","ferreiro","Sua lâmina precisa de cuidado. Ainda estou preparando a forja.",Vector3(9.5,0.1,43)],["Lia, a Alquimista","alquimista","As cinzas guardam energia. Volte se precisar de poções.",Vector3(-9.5,0.1,69)],["Tomé, o Taberneiro","taberneiro","Sente-se um pouco, exilado. A noite será longa.",Vector3(9.5,0.1,69)],["Guarda do Norte","guarda","Saída norte: siga a avenida até a cripta e a arena de Malachar.",Vector3(3.2,0.1,25)],["Guarda do Oeste","guarda","Saída oeste: a estrada entra na floresta. Volte antes do eclipse fechar.",Vector3(-28,0.1,53.5)],["Guarda do Leste","guarda","Saída leste: cruze a planície até o lago, além das pedras.",Vector3(28,0.1,53.5)]]
	for entry in entries:
		var npc:=SivionNPC.new();npc.display_name=entry[0];npc.role=entry[1];npc.dialogue=entry[2];npc.position=entry[3];$WorldRoot.add_child(npc)
func _interact()->void:
	var nearest_loot:SivionLoot=null;var loot_distance:=3.2
	for item in get_tree().get_nodes_in_group("loot"):
		if not is_instance_valid(item):continue
		var d:float=player.global_position.distance_to(item.global_position)
		if d<loot_distance:loot_distance=d;nearest_loot=item
	if nearest_loot!=null:
		var data:Dictionary=nearest_loot.item_data
		if str(data.get("type",""))=="gold":player.gold+=int(data.get("amount",0))
		else:
			inventory.append(data.duplicate(true))
			if str(data.get("slot","")) in ["arma","armadura","elmo"]:_equip_item(data)
		hud.show_notice("Coletado: "+str(data.get("name","Item")))
		nearest_loot.queue_free();save_checkpoint();_update_hud();return
	var nearest_chest:SivionChest=null;var chest_distance:=3.8
	for item in get_tree().get_nodes_in_group("chests"):
		if not is_instance_valid(item) or not (item is SivionChest):continue
		var d:float=player.global_position.distance_to(item.global_position)
		if d<chest_distance:chest_distance=d;nearest_chest=item
	if nearest_chest!=null:
		if not nearest_chest.open():hud.show_notice("Este baú já está vazio.");return
		opened_chests.append(nearest_chest.chest_id)
		var reward:Dictionary={"name":"Chave da Cripta" if nearest_chest.chest_id=="chest_crypt_01" else "Relíquia de Valdris","type":"equipment","slot":"arma" if nearest_chest.chest_id=="chest_road_01" else "elmo","damage":12.0 if nearest_chest.chest_id=="chest_road_01" else 0.0,"defense":8.0 if nearest_chest.chest_id!="chest_road_01" else 0.0}
		if nearest_chest.chest_id=="chest_crypt_01":reward={"name":"Chave da Cripta","type":"quest","slot":"quest","damage":0.0,"defense":0.0};quest_index=3
		_spawn_loot(nearest_chest.global_position+Vector3(0,0.7,0),reward);hud.show_notice("Baú aberto. Um item apareceu.");save_checkpoint();_update_hud();return
	var nearest:SivionNPC=null;var best:=3.8
	for n in get_tree().get_nodes_in_group("npcs"):
		if not is_instance_valid(n):continue
		var candidate:=n as SivionNPC
		if candidate==null:continue
		var d:float=player.global_position.distance_to(candidate.global_position)
		if d<best:best=d;nearest=candidate
	if nearest==null:
		merchant_purchase_armed=false
		hud.show_notice("Nada para interagir por perto.")
		return
	if nearest.role=="mercador":
		if player.gold<18:
			merchant_purchase_armed=false
			hud.show_notice("Ivar: faltam moedas. Uma poção custa 18.")
		elif not merchant_purchase_armed:
			merchant_purchase_armed=true
			hud.show_notice("Poção: 18 moedas. Pressione INTERAGIR novamente para comprar.")
		else:
			merchant_purchase_armed=false
			player.gold-=18
			player.potions+=1
			hud.show_notice("Poção comprada por 18 moedas.")
	else:
		merchant_purchase_armed=false
		hud.show_notice(nearest.display_name+": "+nearest.dialogue)
	if nearest.role=="vigia":
		if quest_index==0:quest_index=1
		last_checkpoint_position=player.global_position
	save_checkpoint();_update_hud()
func _connect_hud()->void:
	hud.action_requested.connect(_on_action);hud.movement_changed.connect(player.set_move_input);hud.pause_requested.connect(_toggle_pause);hud.respawn_requested.connect(_respawn_player);player.player_died.connect(_on_player_died)
func _on_action(name:String)->void:
	match name:
		"ATACAR":player.perform_attack()
		"ESQUIVA":player.perform_dash()
		"ESPECIAL":player.perform_special()
		"POÇÃO":player.use_potion()
		"INTERAGIR":_interact()
func _on_stats_changed(hp:float,mhp:float,mana:float,mm:float)->void:hud.update_stats({"hp":hp,"max_hp":mhp,"mana":mana,"max_mana":mm})
func _on_enemy_defeated(enemy:SivionEnemy,xp:int,gold:int)->void:
	player.kills+=1
	player.add_rewards(xp,gold)
	hud.show_notice("%s derrotado · +%d XP · +%d ouro"%[enemy.display_name,xp,gold])
	if player.kills>=8 and quest_index<2:quest_index=2
	var drop_position:=enemy.global_position
	if enemy.enemy_kind=="malachar":
		quest_index=4
		hud.show_notice("Malachar caiu. O Coração de Cinzas é seu.")
	else:
		var loot_roll:=randi_range(0,99)
		if loot_roll<25:_spawn_loot(drop_position,{"name":"Fragmento de Cinzas","type":"equipment","slot":"arma","damage":randi_range(3,8),"defense":0})
		elif loot_roll<48:_spawn_loot(drop_position,{"name":"Selo de Valdris","type":"equipment","slot":"armadura","damage":0,"defense":randi_range(2,6)})
		elif loot_roll<78:_spawn_loot(drop_position,{"name":"Ouro","type":"gold","amount":randi_range(8,22)})
	save_checkpoint()
	_update_hud()
func _on_player_died()->void:
	get_tree().paused=true
	hud.show_death()
func _toggle_pause()->void:
	get_tree().paused=not get_tree().paused;hud.show_notice("Jogo pausado" if get_tree().paused else "Retomando Valdris")
func _notification(what:int)->void:
	if what==NOTIFICATION_WM_CLOSE_REQUEST or what==NOTIFICATION_APPLICATION_PAUSED:
		if is_instance_valid(player):save_checkpoint()
func _respawn_player()->void:
	get_tree().paused=false
	player.player_dead=false
	player.hp=player.max_hp
	player.mana=player.max_mana
	player.velocity=Vector3.ZERO
	player.position=last_checkpoint_position;player.rotation.y=PI
	player.stats_changed.emit(player.hp,player.max_hp,player.mana,player.max_mana)
	hud.hide_death()
	hud.show_notice("Kael retornou ao último marco.")
	save_checkpoint()
func _process(delta:float)->void:
	if get_tree().paused:return
	save_timer+=delta;hud_timer+=delta
	if is_instance_valid(snow) and is_instance_valid(player):snow.global_position=Vector3(player.global_position.x,13.0,player.global_position.z)
	if save_timer>=20:save_timer=0;save_checkpoint()
	if hud_timer>=0.2:hud_timer=0;_update_hud()
func _update_hud()->void:
	if not is_instance_valid(hud) or not is_instance_valid(player):return
	var nearest:SivionEnemy=null;var nearest_distance:=99999.0
	for n in get_tree().get_nodes_in_group("enemies"):
		if not is_instance_valid(n):continue
		var d:float=player.global_position.distance_to(n.global_position)
		if d<nearest_distance:nearest=n;nearest_distance=d
	var target:="nenhum"
	if nearest!=null and nearest_distance<22:
		target=nearest.display_name+" · "+str(roundi(nearest.hp))+" HP"
		if not nearest.elite_affix.is_empty():target=nearest.elite_affix+" · "+target
	var enemy_positions:Array[Vector2]=[]
	for enemy_node in get_tree().get_nodes_in_group("enemies"):
		if is_instance_valid(enemy_node):enemy_positions.append(Vector2(enemy_node.global_position.x,enemy_node.global_position.z))
	hud.update_world({"target":target,"quest":quest_names[mini(quest_index,quest_names.size()-1)],"hint":"Norte · Cripta","distance":roundi(player.global_position.distance_to(Vector3(0,0,-58))),"gold":player.gold,"level":player.level,"potions":player.potions,"xp":player.xp,"xp_next":player.level*100,"player_pos":Vector2(player.global_position.x,player.global_position.z),"enemy_positions":enemy_positions,"quest_pos":Vector2(0,-58)})
	hud.update_cooldowns(player.get_cooldowns());hud.update_stats({"hp":player.hp,"max_hp":player.max_hp,"mana":player.mana,"max_mana":player.max_mana})
func save_checkpoint()->void:
	if not is_instance_valid(player):return
	var data:={"schema_version":2,"x":player.global_position.x,"z":player.global_position.z,"checkpoint_x":last_checkpoint_position.x,"checkpoint_z":last_checkpoint_position.z,"level":player.level,"xp":player.xp,"gold":player.gold,"potions":player.potions,"hp":player.hp,"maxHp":player.max_hp,"maxMana":player.max_mana,"mana":player.mana,"quest":quest_index,"kills":player.kills,"inventory":inventory,"equipped":equipped,"chests":opened_chests,"ending":null}
	var f:=FileAccess.open(SAVE_PATH,FileAccess.WRITE)
	if f==null:push_error("Falha ao gravar save: "+str(FileAccess.get_open_error()));return
	f.store_string(JSON.stringify(data));f.close();current_save_loaded=true
	# Save System original (CodingQuests, MIT): slot atômico espelhado
	var sm:=get_node_or_null("/root/SaveManager")
	if sm!=null and sm.has_method("save_slot"):sm.call("save_slot",1,data,"Kael Nv "+str(player.level))
func _load_current_save()->void:
	if not FileAccess.file_exists(SAVE_PATH):return
	var f:=FileAccess.open(SAVE_PATH,FileAccess.READ)
	if f==null:
		push_warning("Não foi possível abrir o save nativo.")
		return
	var parsed:Variant=JSON.parse_string(f.get_as_text())
	f.close()
	if typeof(parsed)!=TYPE_DICTIONARY:
		push_warning("Save nativo não contém um objeto JSON.")
		return
	var d:Dictionary=parsed
	if int(d.get("schema_version",0))!=2:
		push_warning("Versão de save nativo não suportada.")
		return
	var validation:=LegacySaveImporter.validate_payload(d)
	if not validation.get("ok",false):
		push_warning("Save nativo inválido: "+str(validation.get("error","erro desconhecido")))
		return
	d=validation.data
	player.position=Vector3(float(d.x),0.1,float(d.z))
	last_checkpoint_position=Vector3(float(d.get("checkpoint_x",d.x)),0.1,float(d.get("checkpoint_z",d.z)))
	player.level=int(d.level);player.xp=int(d.xp);player.gold=int(d.gold);player.potions=int(d.potions)
	player.max_hp=float(d.maxHp);player.hp=float(d.hp);player.max_mana=float(d.maxMana);player.mana=float(d.mana)
	player.kills=int(d.kills)
	quest_index=int(d.quest)
	inventory=d.inventory.duplicate(true)
	equipped=d.equipped.duplicate(true)
	opened_chests=d.chests.duplicate(true)
	_apply_equipment_stats()
	current_save_loaded=true
	player.stats_changed.emit(player.hp,player.max_hp,player.mana,player.max_mana)
func _try_import_legacy()->void:
	if current_save_loaded:return
	if not FileAccess.file_exists(LEGACY_PATH):return
	var f:=FileAccess.open(LEGACY_PATH,FileAccess.READ)
	if f==null:return
	var result:=LegacySaveImporter.parse_legacy_envelope(f.get_as_text());f.close()
	if not result.ok:hud.show_notice("Save antigo inválido: "+str(result.error));return
	var d:Dictionary=result.data;player.position=Vector3(float(d.x),0.1,float(d.z));last_checkpoint_position=player.position;player.level=int(d.level);player.xp=int(d.xp);player.gold=int(d.gold);player.potions=int(d.potions);player.hp=float(d.hp);player.max_hp=float(d.maxHp);player.max_mana=float(d.maxMana);player.mana=float(d.get("mana",player.max_mana));quest_index=int(d.quest);player.kills=int(d.kills);inventory=d.inventory.duplicate(true);equipped=d.equipped.duplicate(true);opened_chests=d.chests.duplicate(true);_apply_equipment_stats();save_checkpoint();hud.show_notice("Save legado importado com sucesso.")

# ---------- cenário: vila, marcos e neve (técnicas do handoff) ----------
func _mat(color:Color,metallic:=0.0,roughness:=0.9,emission:=0.0)->StandardMaterial3D:
	var m:=StandardMaterial3D.new();m.albedo_color=color;m.metallic=metallic;m.roughness=roughness
	if emission>0.0:m.emission_enabled=true;m.emission=color;m.emission_energy_multiplier=emission
	return m
func _box(parent:Node3D,pos:Vector3,size:Vector3,color:Color,metallic:=0.0,roughness:=0.9,rot:=Vector3.ZERO,emission:=0.0,collide:=false)->MeshInstance3D:
	var mi:=MeshInstance3D.new();var mesh:=BoxMesh.new();mesh.size=size;mi.mesh=mesh;mi.position=pos;mi.rotation=rot
	mi.material_override=_mat(color,metallic,roughness,emission)
	if size.length()<2.2:mi.visibility_range_end=95.0;mi.visibility_range_end_margin=12.0;mi.visibility_range_fade_mode=GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
	parent.add_child(mi)
	if collide:
		var body:=StaticBody3D.new();body.position=pos;body.rotation=rot
		var col:=CollisionShape3D.new();var shape:=BoxShape3D.new();shape.size=size;col.shape=shape
		body.add_child(col);parent.add_child(body)
	return mi
func _cyl(parent:Node3D,pos:Vector3,r_top:float,r_bottom:float,height:float,color:Color,rot:=Vector3.ZERO,emission:=0.0)->MeshInstance3D:
	var mi:=MeshInstance3D.new();var mesh:=CylinderMesh.new();mesh.top_radius=r_top;mesh.bottom_radius=r_bottom;mesh.height=height;mesh.radial_segments=14
	mi.mesh=mesh;mi.position=pos;mi.rotation=rot;mi.material_override=_mat(color,0.0,0.9,emission)
	if height<2.2 and r_bottom<1.2:mi.visibility_range_end=95.0;mi.visibility_range_end_margin=12.0;mi.visibility_range_fade_mode=GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
	parent.add_child(mi);return mi
func _house(x:float,z:float,rot_y:float,wall:Color,roof:Color)->void:
	var house:=Node3D.new();house.position=Vector3(x,0,z);house.rotation.y=rot_y;$WorldRoot.add_child(house)
	_box(house,Vector3(0,1.7,0),Vector3(6.4,3.4,5.2),wall,0,0.95,Vector3.ZERO,0,true)
	_box(house,Vector3(0,0.35,0),Vector3(6.7,0.7,5.5),Color(0.24,0.23,0.24),0,0.95)
	var ao:=MeshInstance3D.new();var aom:=PlaneMesh.new();aom.size=Vector2(8.6,7.4);ao.mesh=aom;ao.position=Vector3(0.7,0.03,0.5)
	var aomat:=StandardMaterial3D.new();aomat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA;aomat.albedo_color=Color(0,0,0,0.34);aomat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	ao.material_override=aomat;house.add_child(ao)
	var prism:=MeshInstance3D.new();var pm:=PrismMesh.new();pm.size=Vector3(6.0,2.3,7.2);prism.mesh=pm;prism.position=Vector3(0,4.55,0)
	prism.material_override=_mat(roof,0,0.95);house.add_child(prism)
	_box(house,Vector3(0,5.72,0),Vector3(0.30,0.20,7.3),roof.lightened(0.12))
	_box(house,Vector3(0,1.25,2.63),Vector3(1.1,2.5,0.10),Color(0.20,0.12,0.07),0,0.9)
	_sphere_glow(house,Vector3(0.38,1.25,2.72),0.05,Color(0.85,0.64,0.28))
	for wx in [-2.0,2.0]:
		_box(house,Vector3(wx,2.0,2.63),Vector3(0.95,1.05,0.08),Color(1.0,0.66,0.28),0,0.4,Vector3.ZERO,1.7)
		_box(house,Vector3(wx,2.0,2.68),Vector3(0.08,1.05,0.04),Color(0.16,0.11,0.07))
		_box(house,Vector3(wx,2.0,2.68),Vector3(0.95,0.08,0.04),Color(0.16,0.11,0.07))
	_box(house,Vector3(1.9,5.15,-1.2),Vector3(0.7,1.7,0.7),Color(0.30,0.24,0.22),0,0.95)
	_box(house,Vector3(0,5.86,0),Vector3(1.15,0.10,7.3),Color(0.88,0.90,0.94),0,0.85) # neve no telhado
	# fachada: vigas enxaimel, batentes, placa, degrau e neve nos beirais
	for bx in [-3.05,-1.05,1.05,3.05]:
		_box(house,Vector3(bx,1.85,2.64),Vector3(0.16,3.3,0.10),Color(0.23,0.15,0.09))
	_box(house,Vector3(0,3.32,2.64),Vector3(6.5,0.20,0.10),Color(0.23,0.15,0.09))
	_box(house,Vector3(0,0.78,2.64),Vector3(6.5,0.16,0.10),Color(0.23,0.15,0.09))
	for wx in [-2.0,2.0]:
		_box(house,Vector3(wx,2.62,2.66),Vector3(1.25,0.14,0.12),Color(0.26,0.17,0.10))
		_box(house,Vector3(wx,1.38,2.66),Vector3(1.25,0.14,0.12),Color(0.26,0.17,0.10))
	_box(house,Vector3(0,2.78,2.70),Vector3(1.5,0.42,0.08),Color(0.34,0.22,0.12))
	_box(house,Vector3(0,0.14,3.05),Vector3(1.7,0.28,0.9),Color(0.32,0.31,0.33))
	for wx in [-2.0,2.0]:
		for sh in [-0.72,0.72]:
			_box(house,Vector3(wx+sh,2.0,2.66),Vector3(0.34,1.15,0.06),Color(0.16,0.22,0.18))
	for side in [-1.0,1.0]:
		_box(house,Vector3(side*3.23,2.0,0.4),Vector3(0.08,0.95,0.85),Color(1.0,0.62,0.26),0,0.4,Vector3.ZERO,1.4)
		_box(house,Vector3(side*3.23,2.0,-1.6),Vector3(0.08,0.8,0.7),Color(0.55,0.38,0.20),0,0.5,Vector3.ZERO,0.7)
	_box(house,Vector3(-2.85,4.05,0),Vector3(0.55,0.14,7.2),Color(0.86,0.89,0.94),0,0.8)
	_box(house,Vector3(2.85,4.05,0),Vector3(0.55,0.14,7.2),Color(0.86,0.89,0.94),0,0.8)
func _sphere_glow(parent:Node3D,pos:Vector3,radius:float,color:Color)->void:
	var mi:=MeshInstance3D.new();var mesh:=SphereMesh.new();mesh.radius=radius;mesh.height=radius*2.0;mi.mesh=mesh;mi.position=pos
	mi.material_override=_mat(color,0.7,0.35,0.8);parent.add_child(mi)
func _lantern(x:float,z:float,color:Color)->void:
	var post:=Node3D.new();post.position=Vector3(x,0,z);$WorldRoot.add_child(post)
	_cyl(post,Vector3(0,1.5,0),0.06,0.09,3.0,Color(0.12,0.11,0.13))
	_box(post,Vector3(0,3.15,0),Vector3(0.42,0.52,0.42),color,0,0.4,Vector3.ZERO,2.0)
	_cyl(post,Vector3(0,3.52,0),0.02,0.38,0.28,Color(0.14,0.13,0.16))
	var light:=OmniLight3D.new();light.light_color=color;light.light_energy=1.15;light.omni_range=9.5;light.position=Vector3(0,3.15,0);post.add_child(light)
func _build_town()->void:
	_house(-15,50,PI/2.0,Color(0.36,0.32,0.27),Color(0.30,0.13,0.11))
	_house(15,50,-PI/2.0,Color(0.33,0.31,0.29),Color(0.24,0.16,0.20))
	_house(-15,64,PI/2.0,Color(0.34,0.30,0.25),Color(0.26,0.12,0.10))
	_house(15,64,-PI/2.0,Color(0.37,0.33,0.27),Color(0.30,0.14,0.12))
	_house(-16,78,PI/2.0,Color(0.31,0.29,0.27),Color(0.22,0.15,0.19))
	_house(16,78,-PI/2.0,Color(0.35,0.32,0.26),Color(0.28,0.12,0.10))
	_house(-24,36,0.4,Color(0.34,0.31,0.27),Color(0.25,0.13,0.11))
	_house(24,36,-0.4,Color(0.32,0.30,0.28),Color(0.23,0.16,0.20))
	for spot in [[-6,44],[6,44],[-6,58],[6,58],[-6,72],[6,72],[-6,30],[6,30],[-6,16],[6,16],[-6,2],[6,2],[-6,-14],[6,-14],[-6,-32],[6,-32],[-6,-50],[6,-50]]:
		_lantern(float(spot[0]),float(spot[1]),Color(1.0,0.62,0.26))
	# poço da praça, barris e caixas
	_cyl($WorldRoot,Vector3(-9,0.55,57),1.15,1.3,1.1,Color(0.30,0.29,0.31))
	_cyl($WorldRoot,Vector3(-9,1.12,57),1.0,1.0,0.08,Color(0.05,0.08,0.14))
	_box($WorldRoot,Vector3(-10.2,1.7,57),Vector3(0.16,2.4,0.16),Color(0.28,0.19,0.11))
	_box($WorldRoot,Vector3(-7.8,1.7,57),Vector3(0.16,2.4,0.16),Color(0.28,0.19,0.11))
	_box($WorldRoot,Vector3(-9,3.05,57),Vector3(3.1,0.14,2.2),Color(0.30,0.13,0.11),0,0.95,Vector3(0,0,0.06))
	for spot in [[9,57],[10,56.2],[-11,45],[11,70],[-11,70]]:
		_cyl($WorldRoot,Vector3(float(spot[0]),0.55,float(spot[1])),0.42,0.48,1.1,Color(0.34,0.23,0.13))
		_box($WorldRoot,Vector3(float(spot[0])+0.9,0.45,float(spot[1])+0.4),Vector3(0.9,0.9,0.9),Color(0.40,0.29,0.17),0,0.95,Vector3(0,0.4,0))
	# cercas da estrada
	for i in range(10):
		var z:=40.0-float(i)*7.0
		for side in [-1.0,1.0]:
			_box($WorldRoot,Vector3(side*4.6,0.55,z),Vector3(0.14,1.1,0.14),Color(0.30,0.21,0.12))
			_box($WorldRoot,Vector3(side*4.6,0.82,z-3.5),Vector3(0.09,0.12,7.0),Color(0.34,0.24,0.14))
func _stall(x:float,z:float,rot_y:float,canopy:Color)->void:
	var s:=Node3D.new();s.position=Vector3(x,0,z);s.rotation.y=rot_y;$WorldRoot.add_child(s)
	_box(s,Vector3(0,0.55,0),Vector3(2.6,1.1,1.3),Color(0.36,0.25,0.15),0,0.95,Vector3.ZERO,0,true)
	_box(s,Vector3(0,1.16,0),Vector3(2.8,0.12,1.5),Color(0.46,0.33,0.19))
	for px in [-1.25,1.25]:
		for pz in [-0.6,0.6]:
			_box(s,Vector3(px,1.55,pz),Vector3(0.12,2.1,0.12),Color(0.28,0.19,0.11))
	_box(s,Vector3(0,2.72,0),Vector3(3.2,0.14,2.0),canopy,0,0.95,Vector3(0.10,0,0))
	_box(s,Vector3(0,2.82,0),Vector3(3.2,0.08,0.7),Color(0.86,0.89,0.94))
	for i in range(5):
		_sphere_glow(s,Vector3(-1.0+float(i)*0.5,1.38,0.25),0.16,Color(0.75,0.45,0.18) if i%2==0 else Color(0.45,0.55,0.30))
	_cyl(s,Vector3(1.7,0.5,0.7),0.36,0.42,1.0,Color(0.34,0.23,0.13))
	_box(s,Vector3(-1.7,0.4,0.6),Vector3(0.8,0.8,0.8),Color(0.40,0.29,0.17),0,0.95,Vector3(0,0.35,0))
func _build_density_relief()->void:
	# volume/densidade: segunda fileira + fundo de quarteirão (alturas variadas via escala)
	var back=[[-27,43,1.15],[27,43,0.92],[-27,71,1.25],[27,71,1.0],[-28,85,0.9],[28,85,1.12],[-14,92,1.05],[14,92,0.95],[0,96,1.3]]
	for i in range(back.size()):
		var b=back[i]
		var before:=$WorldRoot.get_child_count()
		_house(float(b[0]),float(b[1]),PI/2.0 if b[0]<0 else -PI/2.0,Color(0.36+0.03*float(i%3),0.31,0.26),Color(0.27,0.13,0.11) if i%2==0 else Color(0.22,0.16,0.21))
		var h:Node3D=$WorldRoot.get_child(before)
		h.scale=Vector3(1.0,float(b[2]),1.0)
		if b[0]==0:h.rotation.y=PI
	# mais casas diferentes e lojas fechando os quarteirões (medieval denso)
	_house(-15,36,PI/2.0,Color(0.45,0.36,0.26),Color(0.18,0.24,0.28));_house(15,36,-PI/2.0,Color(0.40,0.30,0.34),Color(0.32,0.14,0.10))
	_house(-15,92,PI/2.0,Color(0.38,0.38,0.30),Color(0.24,0.20,0.16));_house(15,92,-PI/2.0,Color(0.46,0.38,0.28),Color(0.16,0.26,0.24))
	_house(-24,50,PI/2.0,Color(0.34,0.28,0.24),Color(0.28,0.12,0.16));_house(24,64,-PI/2.0,Color(0.42,0.34,0.24),Color(0.20,0.18,0.30))
	_house(-24,78,PI/2.0,Color(0.40,0.32,0.38),Color(0.30,0.18,0.10));_house(24,50,-PI/2.0,Color(0.36,0.30,0.22),Color(0.14,0.22,0.20))
	_stall(-8.5,36,PI/2.0,Color(0.36,0.10,0.28));_stall(8.5,92,-PI/2.0,Color(0.14,0.30,0.34))
	_stall(-8.5,92,PI/2.0,Color(0.44,0.30,0.10));_stall(8.5,36,-PI/2.0,Color(0.24,0.34,0.16))
	# ambientação de época: carroça, poço extra, pilhas, varais e brasões
	for spot in [[-7,44],[7,58],[-7,72],[7,84]]:
		_box($WorldRoot,Vector3(float(spot[0]),0.85,float(spot[1])),Vector3(2.2,0.5,1.3),Color(0.36,0.24,0.13),0,0.95,Vector3(0,0.3,0))
		_cyl($WorldRoot,Vector3(float(spot[0])-0.8,0.45,float(spot[1])+0.7),0.45,0.45,0.12,Color(0.26,0.17,0.09),Vector3(PI/2.0,0,0))
		_cyl($WorldRoot,Vector3(float(spot[0])+0.8,0.45,float(spot[1])+0.7),0.45,0.45,0.12,Color(0.26,0.17,0.09),Vector3(PI/2.0,0,0))
		_cyl($WorldRoot,Vector3(float(spot[0])+1.6,0.55,float(spot[1])-0.6),0.42,0.48,1.1,Color(0.34,0.23,0.13))
		_box($WorldRoot,Vector3(float(spot[0])-1.7,0.45,float(spot[1])-0.5),Vector3(0.9,0.9,0.9),Color(0.40,0.29,0.17),0,0.95,Vector3(0,0.5,0))
	# mercado denso nas laterais da praça/rua
	_stall(-8.5,50,PI/2.0,Color(0.42,0.12,0.16));_stall(8.5,50,-PI/2.0,Color(0.16,0.28,0.30))
	_stall(-8.5,64,PI/2.0,Color(0.30,0.20,0.38));_stall(8.5,64,-PI/2.0,Color(0.44,0.26,0.10))
	_stall(-8.5,78,PI/2.0,Color(0.18,0.32,0.22));_stall(8.5,78,-PI/2.0,Color(0.42,0.12,0.16))
	# relevo urbano: calçadas elevadas, degraus e praça em patamares
	for side in [-1.0,1.0]:
		# calçadas com vão na travessia das saídas oeste/leste (z=57)
		for seg in [[42.0,22.0],[72.0,22.0]]:
			_box($WorldRoot,Vector3(side*5.4,0.14,seg[0]),Vector3(3.4,0.28,seg[1]),Color(0.27,0.26,0.29),0,0.75,Vector3.ZERO,0,true)
			_box($WorldRoot,Vector3(side*3.85,0.07,seg[0]),Vector3(0.5,0.14,seg[1]),Color(0.34,0.33,0.36),0,0.7)
	for i in range(4):
		_box($WorldRoot,Vector3(0,0.06+float(i)*0.07,84.0-float(i)*1.1),Vector3(14.0-float(i)*2.0,0.12,1.1),Color(0.30,0.29,0.32),0,0.75)
	# poças reflexo contido (15% da rua) + pedras de borda
	var rng:=RandomNumberGenerator.new();rng.seed=7311
	for i in range(14):
		var px:=rng.randf_range(-2.2,2.2);var pz:=rng.randf_range(-52,82)
		_cyl($WorldRoot,Vector3(px,0.10,pz),rng.randf_range(0.7,1.4),rng.randf_range(0.7,1.4),0.03,Color(0.10,0.13,0.24))
	for i in range(40):
		var side:=-1.0 if i%2==0 else 1.0
		_box($WorldRoot,Vector3(side*3.35,0.16,82.0-float(i)*3.4),Vector3(0.45,0.32,0.7),Color(0.32,0.31,0.34),0,0.9,Vector3(0,rng.randf_range(-0.2,0.2),0))
	# relevo natural: colinas achatadas irregulares (não cone) + terraços fora da cidade
	for i in range(22):
		var x:=rng.randf_range(-105,105);var z:=rng.randf_range(-105,100)
		if absf(x)<24 and z>18:continue
		if absf(x)<11:continue
		var r:=rng.randf_range(4.0,11.0);var hh:=rng.randf_range(0.7,2.4)
		var mound:=MeshInstance3D.new();var sm:=SphereMesh.new();sm.radius=r;sm.height=r*2.0;sm.radial_segments=18;sm.rings=8
		mound.mesh=sm;mound.position=Vector3(x,-r+hh,z);mound.scale=Vector3(1.25,1.0,rng.randf_range(0.7,1.1));mound.rotation.y=rng.randf_range(0,TAU)
		mound.material_override=_mat(Color(0.13,0.19,0.15),0,0.95);$WorldRoot.add_child(mound)
		var cap:=MeshInstance3D.new();cap.mesh=sm;cap.position=Vector3(x,-r+hh+0.16,z);cap.scale=Vector3(0.55,0.96,0.5)
		cap.material_override=_mat(Color(0.80,0.84,0.90),0,0.85);$WorldRoot.add_child(cap)
	# muros baixos e portões laterais (densidade sem bloquear a rua)
	for side in [-1.0,1.0]:
		for seg in range(5):
			_box($WorldRoot,Vector3(side*20.5,0.65,38.0+float(seg)*11.0),Vector3(0.7,1.3,9.0),Color(0.28,0.27,0.30),0,0.95,Vector3.ZERO,0,true)
			_box($WorldRoot,Vector3(side*20.5,1.38,38.0+float(seg)*11.0),Vector3(0.9,0.16,9.0),Color(0.84,0.87,0.92))
	# estandartes nos postes da rua
	for i in range(6):
		var side:=-1.0 if i%2==0 else 1.0
		_box($WorldRoot,Vector3(side*6.0,2.35,72.0-float(i)*14.0),Vector3(0.08,1.5,0.85),Color(0.35,0.07,0.13) if i%2==0 else Color(0.20,0.14,0.38))
func _build_landmarks()->void:
	# cripta ao norte (z=-66): portal de pedra com tochas violeta
	var crypt:=Node3D.new();crypt.position=Vector3(0,0,-70);$WorldRoot.add_child(crypt)
	_box(crypt,Vector3(-3.4,3.2,0),Vector3(2.2,6.4,2.6),Color(0.23,0.22,0.26),0,0.95,Vector3.ZERO,0,true)
	_box(crypt,Vector3(3.4,3.2,0),Vector3(2.2,6.4,2.6),Color(0.25,0.23,0.27),0,0.95,Vector3.ZERO,0,true)
	_box(crypt,Vector3(0,6.9,0),Vector3(9.2,1.5,2.8),Color(0.20,0.19,0.24),0,0.95)
	_box(crypt,Vector3(0,2.6,-1.6),Vector3(4.6,5.2,0.4),Color(0.02,0.02,0.05),0,1.0)
	_cyl(crypt,Vector3(0,5.6,1.45),0.55,0.55,0.12,Color(0.62,0.44,0.20),Vector3(PI/2.0,0,0),0.7)
	_lantern(-5.6,-64,Color(0.62,0.40,1.0))
	_lantern(5.6,-64,Color(0.62,0.40,1.0))
	# arena de Malachar (z=-104): anel de pilares e eclipse no céu
	for i in range(10):
		var a:=TAU*float(i)/10.0
		var px:=sin(a)*17.0
		var pz:=-104.0+cos(a)*17.0
		_cyl($WorldRoot,Vector3(px,3.4,pz),0.85,1.05,6.8,Color(0.20,0.19,0.24))
		_box($WorldRoot,Vector3(px,7.1,pz),Vector3(2.0,0.6,2.0),Color(0.26,0.24,0.29))
		_sphere_glow($WorldRoot,Vector3(px,7.65,pz),0.22,Color(1.0,0.42,0.14))
	var disc:=MeshInstance3D.new();var dm:=CylinderMesh.new();dm.top_radius=17.0;dm.bottom_radius=17.0;dm.height=0.4;dm.radial_segments=48
	disc.mesh=dm;disc.position=Vector3(0,38,-165);disc.rotation.x=PI/2.0
	disc.material_override=_mat(Color(0.01,0.01,0.02),0,1.0);$WorldRoot.add_child(disc)
	var corona:=MeshInstance3D.new();var tm:=TorusMesh.new();tm.inner_radius=16.6;tm.outer_radius=18.4;tm.rings=64;tm.ring_segments=10
	corona.mesh=tm;corona.position=Vector3(0,38,-164);corona.rotation.x=PI/2.0;corona.material_override=_mat(Color(0.79,0.65,1.0),0,0.5,2.4);$WorldRoot.add_child(corona)
	# montanhas nevadas ao redor
	var rng:=RandomNumberGenerator.new();rng.seed=4242
	for i in range(16):
		var a:=TAU*float(i)/16.0+rng.randf_range(-0.08,0.08)
		var dist:=rng.randf_range(128.0,148.0)
		var h:=rng.randf_range(22.0,40.0)
		var mx:=sin(a)*dist;var mz:=cos(a)*dist
		_cyl($WorldRoot,Vector3(mx,h*0.5,mz),0.5,rng.randf_range(18.0,28.0),h,Color(0.23,0.25,0.29))
		_cyl($WorldRoot,Vector3(mx+rng.randf_range(-14,14),h*0.32,mz+rng.randf_range(-12,12)),0.5,rng.randf_range(11.0,17.0),h*0.64,Color(0.20,0.22,0.27))
		_cyl($WorldRoot,Vector3(mx,h*0.86,mz),0.4,rng.randf_range(5.0,8.0),h*0.3,Color(0.72,0.76,0.84))
	# pedras e ruínas espalhadas
	for i in range(26):
		var x:=rng.randf_range(-95,95);var z:=rng.randf_range(-100,95)
		if absf(x)<9:continue
		var sc:=rng.randf_range(0.5,1.8)
		_box($WorldRoot,Vector3(x,sc*0.35,z),Vector3(sc,sc*0.8,sc*0.9),Color(0.26,0.26,0.29),0,0.95,Vector3(rng.randf_range(-0.2,0.2),rng.randf_range(0,TAU),rng.randf_range(-0.2,0.2)))
func _build_church()->void:
	# igreja da vila: nave de pedra, torre sineira com agulha, rosácea do eclipse
	var c:=Node3D.new();c.position=Vector3(-26,0,22);c.rotation.y=0.5;$WorldRoot.add_child(c)
	_box(c,Vector3(0,3.0,0),Vector3(8.0,6.0,13.0),Color(0.30,0.28,0.30),0,0.95,Vector3.ZERO,0,true)
	var prism:=MeshInstance3D.new();var pm:=PrismMesh.new();pm.size=Vector3(7.4,3.0,14.2);prism.mesh=pm;prism.position=Vector3(0,7.5,0)
	prism.material_override=_mat(Color(0.16,0.15,0.22),0,0.95);c.add_child(prism)
	_box(c,Vector3(0,9.05,0),Vector3(1.2,0.12,14.2),Color(0.86,0.89,0.94),0,0.85)
	_box(c,Vector3(0,6.5,7.6),Vector3(3.4,13.0,3.4),Color(0.27,0.25,0.28),0,0.95,Vector3.ZERO,0,true)
	_cyl(c,Vector3(0,15.6,7.6),0.08,2.5,5.4,Color(0.13,0.12,0.18))
	_sphere_glow(c,Vector3(0,18.6,7.6),0.22,Color(0.85,0.64,0.28))
	_box(c,Vector3(0,10.6,9.35),Vector3(1.5,2.6,0.10),Color(1.0,0.66,0.28),0,0.4,Vector3.ZERO,1.8)
	_cyl(c,Vector3(0,4.6,6.56),1.15,1.15,0.12,Color(0.62,0.44,0.90),Vector3(PI/2.0,0,0),1.6)
	_cyl(c,Vector3(0,4.6,6.62),0.55,0.55,0.12,Color(0.02,0.02,0.04),Vector3(PI/2.0,0,0))
	_box(c,Vector3(0,1.7,6.56),Vector3(1.9,3.4,0.12),Color(0.16,0.10,0.06),0,0.9)
	for wz in [-4.2,0.0,4.2]:
		for side in [-1.0,1.0]:
			_box(c,Vector3(side*4.03,3.4,wz),Vector3(0.10,2.7,1.0),Color(0.55,0.30,0.62),0,0.4,Vector3.ZERO,1.5)
	for bx in [-3.6,3.6]:
		_box(c,Vector3(bx,2.2,6.4),Vector3(0.9,4.4,0.9),Color(0.24,0.22,0.25),0,0.95)
	_lantern(-20.5,28.5,Color(0.72,0.50,1.0))
func _build_snow()->void:
	snow=GPUParticles3D.new()
	snow.amount=700
	snow.lifetime=5.5
	snow.preprocess=5.5
	snow.visibility_aabb=AABB(Vector3(-45,-16,-45),Vector3(90,32,90))
	var pm:=ParticleProcessMaterial.new()
	pm.direction=Vector3(0.25,-1,0.08)
	pm.spread=14.0
	pm.gravity=Vector3(0,-1.6,0)
	pm.initial_velocity_min=1.2
	pm.initial_velocity_max=2.6
	pm.emission_shape=ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents=Vector3(42,2,42)
	pm.scale_min=0.6
	pm.scale_max=1.5
	snow.process_material=pm
	var quad:=QuadMesh.new();quad.size=Vector2(0.09,0.09)
	var qm:=StandardMaterial3D.new();qm.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	qm.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA;qm.albedo_color=Color(0.95,0.96,1.0,0.85)
	qm.billboard_mode=BaseMaterial3D.BILLBOARD_ENABLED
	quad.material=qm
	snow.draw_pass_1=quad
	snow.position=Vector3(0,13,62)
	$WorldRoot.add_child(snow)

func _gate(pos:Vector3,rot_y:float,label:String)->void:
	# portão de saída: 2 torres, viga, estandartes, tochas, placa legível dos dois lados
	var g:=Node3D.new();g.position=pos;g.rotation.y=rot_y;$WorldRoot.add_child(g)
	for side in [-1.0,1.0]:
		_cyl(g,Vector3(side*4.2,3.4,0),1.15,1.35,6.8,Color(0.30,0.28,0.30))
		_cyl(g,Vector3(side*4.2,7.6,0),0.1,1.7,1.8,Color(0.16,0.15,0.22))
		_sphere_glow(g,Vector3(side*4.2,8.7,0),0.18,Color(0.85,0.64,0.28))
		_box(g,Vector3(side*3.1,4.6,0.55),Vector3(0.85,2.2,0.08),Color(0.36,0.07,0.12))
		_box(g,Vector3(side*3.1,5.55,0.62),Vector3(0.85,0.16,0.05),Color(0.85,0.66,0.32),0.6,0.4)
	_box(g,Vector3(0,6.6,0),Vector3(10.6,1.0,1.6),Color(0.26,0.24,0.28),0,0.95,Vector3.ZERO,0,true)
	_cyl(g,Vector3(0,6.6,0.85),0.42,0.42,0.1,Color(0.85,0.66,0.32),Vector3(PI/2.0,0,0),0.9)
	for flip in [0.0,PI]:
		var sign:=Label3D.new();sign.text=label;sign.font_size=72;sign.pixel_size=0.0075;sign.double_sided=false
		sign.modulate=Color(1.0,0.88,0.60);sign.outline_size=14;sign.outline_modulate=Color(0.05,0.03,0.02)
		sign.position=Vector3(0,5.45,0.95 if flip==0.0 else -0.95);sign.rotation.y=flip;g.add_child(sign)
	_lantern(pos.x+sin(rot_y)*5.8+cos(rot_y)*0.0,pos.z+cos(rot_y)*5.8,Color(1.0,0.62,0.26))
func _build_city_exits()->void:
	# 3 saídas sinalizadas da cidade (pedido do Luiz): norte cripta/arena,
	# oeste floresta, leste planície — estradas laterais + portões + placas
	for i in range(9):
		for side in [-1.0,1.0]:
			var slab:=MeshInstance3D.new();var bm:=BoxMesh.new();bm.size=Vector3(7,0.12,5.5);slab.mesh=bm
			slab.position=Vector3(side*(14.0+float(i)*7.0),0.02,57)
			slab.material_override=_mat(Color(0.38,0.37,0.42),0.05,0.66);$WorldRoot.add_child(slab)
	_gate(Vector3(0,0,22),0.0,"SAÍDA NORTE · CRIPTA E ARENA")
	_gate(Vector3(-31,0,57),PI/2.0,"SAÍDA OESTE · FLORESTA")
	_gate(Vector3(31,0,57),-PI/2.0,"SAÍDA LESTE · PLANÍCIE")
	# poste de placas na praça
	_cyl($WorldRoot,Vector3(3.4,1.5,57),0.09,0.11,3.0,Color(0.28,0.19,0.11))
	for spec in [["NORTE · CRIPTA →",2.75,0.0],["← OESTE · FLORESTA",2.35,PI],["LESTE · PLANÍCIE →",1.95,0.0]]:
		var board:=Label3D.new();board.text=str(spec[0]);board.font_size=56;board.pixel_size=0.0042;board.double_sided=false
		board.modulate=Color(1.0,0.90,0.68);board.outline_size=10;board.outline_modulate=Color(0.05,0.03,0.02)
		board.position=Vector3(3.4,float(spec[1]),57);board.rotation.y=float(spec[2]);$WorldRoot.add_child(board)
