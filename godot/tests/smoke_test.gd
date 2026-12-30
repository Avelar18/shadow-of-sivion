extends SceneTree
func _initialize()->void:
	call_deferred("_run")
func _run()->void:
	var packed:=load("res://scenes/main.tscn") as PackedScene
	assert(packed!=null,"Cena principal não carregou.")
	var game:=packed.instantiate()
	root.add_child(game)
	await process_frame
	await process_frame
	assert(game.get_node_or_null("WorldRoot")!=null,"WorldRoot ausente.")
	assert(game.get_node_or_null("HUD")!=null,"HUD ausente.")
	assert(get_nodes_in_group("enemies").size()>=14,"Roster de inimigos incompleto.")
	assert(get_nodes_in_group("npcs").size()>=5,"NPCs não foram instanciados.")
	assert(get_nodes_in_group("chests").size()==3,"Baús não foram instanciados.")
	var importer:=LegacySaveImporter.validate_payload({"x":0.0,"z":0.0,"level":1,"xp":0,"gold":10,"potions":2,"hp":100.0,"maxHp":100.0,"maxMana":80.0,"quest":0,"kills":0,"inventory":[],"equipped":{"arma":null,"armadura":null,"elmo":null},"chests":[]})
	assert(importer.get("ok",false),"Validação do save válido falhou.")
	var invalid:=LegacySaveImporter.validate_payload({"x":"not-a-number"})
	assert(not invalid.get("ok",false),"Validação aceitou save inválido.")
	var bad_inventory={"x":0,"z":0,"level":1,"xp":0,"gold":0,"potions":0,"hp":10,"maxHp":10,"maxMana":10,"quest":0,"kills":0,"inventory":["texto"],"equipped":{},"chests":[]}
	assert(not LegacySaveImporter.validate_payload(bad_inventory).get("ok",false),"Validação aceitou item inválido.")
	var chest:SivionChest=SivionChest.new()
	game.add_child(chest)
	assert(chest.open(),"Baú não abriu na primeira interação.")
	assert(not chest.open(),"Baú abriu duas vezes.")
	assert(chest.opened,"Estado do baú não foi persistido na instância.")
	chest.queue_free()
	game.queue_free()
	await process_frame
	print("SMOKE_TEST_OK: scene, HUD, enemies, NPCs, chests and save validation.")
	quit(0)
