extends SceneTree
func _initialize() -> void:
	call_deferred("_run")
func _run() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	var game := packed.instantiate()
	root.add_child(game)
	for i in range(35):
		await process_frame
	var img := root.get_texture().get_image()
	img.save_png("/home/hatch/workspace/your_files/cinzas-de-valdris-preview/84-assets-auditados-world-controller-icons-botoes-desenho.png")
	print("CAPTURE82_OK ", img.get_size(), " FPS=", Performance.get_monitor(Performance.TIME_FPS), " DRAW_CALLS=", Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), " OBJECTS=", Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME))
	quit(0)
