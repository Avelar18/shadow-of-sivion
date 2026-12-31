extends Node3D
const PLAYER_SCENE:PackedScene=preload("res://scenes/player.tscn")
const SAVE_PATH:="user://shadow-of-sivion-save.json"
const LEGACY_PATH:="user://shadow-of-sivion-legacy.json"
var player:KaelController
var hud:GameHUD
var save_timer:=0.0
var hud_timer:=0.0
var quest_index:=0
var inventory:Array=[]
var equipped:Dictionary={"arma":null,"armadura":null,"elmo":null}
var opened_chests:Array=[]
var current_save_loaded:=false
var last_checkpoint_position:=Vector3(0,0.1,62)
var quest_names:=["Fale com Marta, a Vigia","Derrote os guardiões da estrada","Encontre a chave da cripta","Derrote Malachar","O Eclipse foi quebrado"]
func _ready()->void:
	hud=$HUD
	_setup_environment();_build_world();_spawn_player();_spawn_enemy_roster();_spawn_npcs();_spawn_chests();_connect_hud();_load_current_save();_try_import_legacy();_restore_opened_chests();_update_hud()
func _setup_environment()->void:
	var e:=Environment.new();e.background_mode=Environment.BG_SKY
	var sky:=Sky.new();var m:=ProceduralSkyMaterial.new();m.sky_top_color=Color(0.025,0.035,0.09);m.sky_horizon_color=Color(0.26,0.11,0.12);m.ground_bottom_color=Color(0.02,0.02,0.035);m.ground_horizon_color=Color(0.12,0.075,0.06);sky.sky_material=m;e.sky=sky
	e.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR;e.ambient_light_color=Color(0.43,0.39,0.48);e.ambient_light_energy=0.7;e.tonemap_mode=Environment.TONE_MAPPER_FILMIC;e.fog_enabled=true;e.fog_light_color=Color(0.20,0.16,0.18);e.fog_density=0.008;$WorldEnvironment.environment=e
func _build_world()->void:
	var body:=StaticBody3D.new();var mesh:=PlaneMesh.new();mesh.size=Vector2(240,240);var ground:=MeshInstance3D.new();ground.mesh=mesh
	var mat:=StandardMaterial3D.new();mat.albedo_color=Color(0.12,0.145,0.12);mat.roughness=1;ground.material_override=mat;body.add_child(ground)
	var collision:=CollisionShape3D.new();var shape:=BoxShape3D.new();shape.size=Vector3(240,1,240);collision.shape=shape;collision.position.y=-0.5;body.add_child(collision);$WorldRoot.add_child(body)
	for i in range(9):
		var road:=MeshInstance3D.new();var slab:=BoxMesh.new();slab.size=Vector3(5.5,0.12,7);road.mesh=slab;road.position=Vector3(0,0.02,48-float(i)*8);var stone:=StandardMaterial3D.new();stone.albedo_color=Color(0.23,0.21,0.19);road.material_override=stone;$WorldRoot.add_child(road)
	for i in range(8):
		var pillar:=MeshInstance3D.new();var pm:=BoxMesh.new();pm.size=Vector3(1.3,5,1.3);pillar.mesh=pm;pillar.position=Vector3(sin(float(i)*0.8)*16,2.5,-48-cos(float(i)*0.8)*16);var sm:=StandardMaterial3D.new();sm.albedo_color=Color(0.22,0.20,0.22);pillar.material_override=sm;$WorldRoot.add_child(pillar)
	var rng:=RandomNumberGenerator.new()
	rng.seed=90821
	var trunk_mesh:=CylinderMesh.new()
	trunk_mesh.top_radius=0.22
	trunk_mesh.bottom_radius=0.38
	trunk_mesh.height=1.0
	var crown_mesh:=SphereMesh.new()
	crown_mesh.radius=1.0
	crown_mesh.height=1.8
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
		if absf(x)<12 and z>10 and z<65:continue
		var height:=rng.randf_range(2.8,4.2)
		var crown_radius:=rng.randf_range(1.4,2.4)
		tree_transforms.append(Transform3D(Basis().scaled(Vector3(1,height,1)),Vector3(x,height*0.5,z)))
		crown_transforms.append(Transform3D(Basis().scaled(Vector3(crown_radius,crown_radius*0.9,crown_radius)),Vector3(x,height+0.8,z)))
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
	leaves.albedo_color=Color(0.12,0.19,0.15)
	crown_node.material_override=leaves
	crown_node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	$WorldRoot.add_child(crown_node)
func _spawn_player()->void:
	player=PLAYER_SCENE.instantiate() as KaelController;player.position=last_checkpoint_position;$WorldRoot.add_child(player);player.stats_changed.connect(_on_stats_changed);player.action_used.connect(func(msg:String):hud.show_notice(msg));player.interact_requested.connect(_interact)
func _spawn_enemy_roster()->void:
	var roster=[
		["cultista","Cultista do Eclipse",70,9,3.1,11.0,26,-12,-7,2],
		["esqueleto","Esqueleto de Valdris",95,12,3.4,1.9,30,12,-20,3],
		["lobo","Lobo das Cinzas",60,10,5.6,1.7,24,-34,8,2],
		["aranha","Aranha da Cripta",55,8,4.6,1.8,24,-44,-22,4],
		["golem","Golem de Pedra Negra",340,26,2.0,3.0,90,-66,-36,6],
		["espectro","Espectro Faminto",85,11,3.8,2.1,38,42,-16,5],
		["cavaleiro","Cavaleiro Caído",260,20,3.6,2.2,80,64,-42,7],
		["morcego","Morcego do Eclipse",42,7,6.2,1.6,18,38,28,3],
		["cultista","Cultista do Eclipse",70,9,3.1,11.0,26,20,-42,4],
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
	var entries=[["Marta, a Vigia","vigia","Kael, a estrada ao norte foi tomada. Investigue a cripta e encontre a chave." ,Vector3(3.5,0.1,55)],["Ivar, o Mercador","mercador","Tenho poções para vender. Uma poção custa 18 moedas. Use o botão E para negociar.",Vector3(-9.5,0.1,43)],["Bruno, o Ferreiro","ferreiro","Sua lâmina precisa de cuidado. Ainda estou preparando a forja.",Vector3(9.5,0.1,43)],["Lia, a Alquimista","alquimista","As cinzas guardam energia. Volte se precisar de poções.",Vector3(-9.5,0.1,69)],["Tomé, o Taberneiro","taberneiro","Sente-se um pouco, exilado. A noite será longa.",Vector3(9.5,0.1,69)]]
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
	if nearest==null:hud.show_notice("Nada para interagir por perto.");return
	if nearest.role=="mercador":
		if player.gold>=18:
			player.gold-=18;player.potions+=1;hud.show_notice("Ivar vendeu uma poção por 18 moedas.")
		else:hud.show_notice("Ivar: faltam moedas. Uma poção custa 18.")
	else:hud.show_notice(nearest.display_name+": "+nearest.dialogue)
	if nearest.role=="vigia" and quest_index==0:quest_index=1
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
	player.position=last_checkpoint_position
	player.stats_changed.emit(player.hp,player.max_hp,player.mana,player.max_mana)
	hud.hide_death()
	hud.show_notice("Kael retornou ao último marco.")
	save_checkpoint()
func _process(delta:float)->void:
	if get_tree().paused:return
	save_timer+=delta;hud_timer+=delta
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
	hud.update_world({"target":target,"quest":quest_names[mini(quest_index,quest_names.size()-1)],"hint":"Norte · Cripta","distance":roundi(player.global_position.distance_to(Vector3(0,0,-58))),"gold":player.gold,"level":player.level,"player_pos":Vector2(player.global_position.x,player.global_position.z),"enemy_positions":enemy_positions,"quest_pos":Vector2(0,-58)})
	hud.update_cooldowns(player.get_cooldowns());hud.update_stats({"hp":player.hp,"max_hp":player.max_hp,"mana":player.mana,"max_mana":player.max_mana})
func save_checkpoint()->void:
	if not is_instance_valid(player):return
	if not player.player_dead:last_checkpoint_position=player.global_position
	var data:={"schema_version":2,"x":player.global_position.x,"z":player.global_position.z,"checkpoint_x":last_checkpoint_position.x,"checkpoint_z":last_checkpoint_position.z,"level":player.level,"xp":player.xp,"gold":player.gold,"potions":player.potions,"hp":player.hp,"maxHp":player.max_hp,"maxMana":player.max_mana,"mana":player.mana,"quest":quest_index,"kills":player.kills,"inventory":inventory,"equipped":equipped,"chests":opened_chests,"ending":null}
	var f:=FileAccess.open(SAVE_PATH,FileAccess.WRITE)
	if f==null:push_error("Falha ao gravar save: "+str(FileAccess.get_open_error()));return
	f.store_string(JSON.stringify(data));f.close();current_save_loaded=true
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
