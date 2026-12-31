extends SceneTree
func _initialize() -> void:
	call_deferred("_run")
func _shot(game, pos: Vector3, yaw: float, path: String) -> void:
	var player = game.player
	player.global_position = pos
	player.rotation.y = yaw + PI
	player.velocity = Vector3.ZERO
	var pivot = player.camera_pivot
	pivot.global_position = pos + Vector3(0, 1.55, 0)
	pivot.global_rotation = Vector3(-0.18, yaw, 0)
	for i in range(30):
		await process_frame
		pivot.global_position = pos + Vector3(0, 1.55, 0)
		pivot.global_rotation = Vector3(-0.18, yaw, 0)
	var img := root.get_texture().get_image()
	img.save_png(path)
	print("SHOT ", path, " ", img.get_size())
func _run() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	var game := packed.instantiate()
	root.add_child(game)
	for i in range(40):
		await process_frame
	var base := "/home/hatch/workspace/your_files/cinzas-de-valdris-preview/"
	await _shot(game, Vector3(0, 0.2, 57), 0.0, base + "87a-packs-rig-kael-praca.png")
	await _shot(game, Vector3(0, 0.2, 34), 0.0, base + "87b-saida-norte.png")
	await _shot(game, Vector3(-20, 0.2, 57), PI / 2.0, base + "87c-saida-oeste.png")
	await _shot(game, Vector3(-13, 0.2, 37), 0.71, base + "87d-igreja.png")
	print("CAPTURE87_OK FPS=", Performance.get_monitor(Performance.TIME_FPS), " DRAW_CALLS=", Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
	quit(0)
