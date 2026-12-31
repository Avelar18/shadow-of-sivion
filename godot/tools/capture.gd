extends SceneTree
## Captura de gameplay p/ auditoria visual (desktop/Xvfb):
## godot --path godot --resolution 1280x720 -s res://tools/capture.gd
func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	var game := packed.instantiate()
	root.add_child(game)
	for i in range(100):
		await process_frame
	var img := root.get_texture().get_image()
	img.save_png("/home/hatch/workspace/shadow-godot/gameplay-v60-vila.png")
	print("CAPTURE_VILA_OK ", img.get_size())
	# combate: teleporta p/ perto do cultista e ataca
	var player: Node3D = game.get("player")
	player.global_position = Vector3(-12, 0.1, -0.5)
	player.rotation.y = PI
	player.set("max_hp", 9999.0)
	player.set("hp", 9999.0)
	for i in range(14):
		await process_frame
	player.call("perform_attack")
	for i in range(6):
		await process_frame
	var img2 := root.get_texture().get_image()
	img2.save_png("/home/hatch/workspace/shadow-godot/gameplay-v60-combate.png")
	print("CAPTURE_COMBATE_OK ", img2.get_size())
	quit(0)
