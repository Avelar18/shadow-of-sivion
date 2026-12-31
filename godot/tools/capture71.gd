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
	img.save_png("/home/hatch/workspace/your_files/cinzas-de-valdris-preview/71-godot-v70-hud-orbes-botoes-desenho-cidade-medieval-densa-igreja-sem-neve-caindo.png")
	print("CAPTURE70_OK ", img.get_size())
	quit(0)
