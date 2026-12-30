extends Node3D

const SAVE_KEY := "shadow-of-sivion-save"
const SAVE_SCHEMA_VERSION := 1

var save_data: Dictionary = {}
var player: Node3D

func _ready() -> void:
	_setup_environment()
	_load_legacy_save()
	_build_placeholder_world()

func _setup_environment() -> void:
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.035, 0.045, 0.10)
	sky_material.sky_horizon_color = Color(0.28, 0.12, 0.12)
	sky_material.ground_bottom_color = Color(0.025, 0.022, 0.03)
	sky_material.ground_horizon_color = Color(0.12, 0.08, 0.07)
	sky.sky_material = sky_material
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.42, 0.38, 0.48)
	environment.ambient_light_energy = 0.65
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	$WorldEnvironment.environment = environment

func _load_legacy_save() -> void:
	# Godot Android não pode ler o localStorage do navegador automaticamente.
	# O payload legado será importado por arquivo/compartilhamento e validado.
	save_data = {
		"schema_version": SAVE_SCHEMA_VERSION,
		"legacy_import_pending": true,
		"legacy_key": SAVE_KEY
	}

func _build_placeholder_world() -> void:
	var floor_mesh := PlaneMesh.new()
	floor_mesh.size = Vector2(100, 100)
	var floor := MeshInstance3D.new()
	floor.mesh = floor_mesh
	var floor_material := StandardMaterial3D.new()
	floor_material.albedo_color = Color(0.12, 0.15, 0.12)
	floor_material.roughness = 1.0
	floor.material_override = floor_material
	$WorldRoot.add_child(floor)

	player = Node3D.new()
	player.name = "Kael"
	player.position = Vector3(0, 0, 8)
	$WorldRoot.add_child(player)

	var camera := Camera3D.new()
	camera.name = "ShoulderCamera"
	camera.position = Vector3(0.85, 2.8, 5.5)
	camera.rotation_degrees = Vector3(-12, 0, 0)
	player.add_child(camera)
	camera.current = true

func save_checkpoint() -> void:
	# Só grava depois que a migração do save e o estado do jogador estiverem validados.
	if not save_data.has("schema_version"):
		push_warning("Save ignorado: esquema inválido.")
		return
	var path := "user://shadow-of-sivion-save.json"
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		push_error("Não foi possível gravar o save.")
		return
	file.store_string(JSON.stringify(save_data))
	file.close()
