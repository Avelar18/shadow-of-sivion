extends Node3D

const SAVE_KEY := "shadow-of-sivion-save"
const SAVE_SCHEMA_VERSION := 1
const PLAYER_SCENE: PackedScene = preload("res://scenes/player.tscn")

var save_data: Dictionary = {}
var player: KaelController

func _ready() -> void:
	_setup_environment()
	_load_legacy_save()
	_build_world_root()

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
	# Android não consegue ler o localStorage do navegador automaticamente.
	# O payload legado será importado por arquivo/compartilhamento e validado.
	save_data = {
		"schema_version": SAVE_SCHEMA_VERSION,
		"legacy_import_pending": true,
		"legacy_key": SAVE_KEY
	}

func _build_world_root() -> void:
	var floor_mesh := PlaneMesh.new()
	floor_mesh.size = Vector2(100, 100)
	var floor_body := StaticBody3D.new()
	floor_body.name = "Ground"
	floor_body.collision_layer = 1
	floor_body.collision_mask = 1
	var floor_shape := BoxShape3D.new()
	floor_shape.size = Vector3(200, 1, 200)
	var floor_collision := CollisionShape3D.new()
	floor_collision.shape = floor_shape
	floor_collision.position.y = -0.5
	floor_body.add_child(floor_collision)
	var floor := MeshInstance3D.new()
	floor.mesh = floor_mesh
	floor.position.y = -0.5
	var floor_material := StandardMaterial3D.new()
	floor_material.albedo_color = Color(0.12, 0.15, 0.12)
	floor_material.roughness = 1.0
	floor.material_override = floor_material
	floor_body.add_child(floor)
	$WorldRoot.add_child(floor_body)

	player = PLAYER_SCENE.instantiate() as KaelController
	player.position = Vector3(0, 0.1, 8)
	$WorldRoot.add_child(player)

func save_checkpoint() -> void:
	if not save_data.has("schema_version"):
		push_warning("Save ignorado: esquema inválido.")
		return
	var file := FileAccess.open("user://shadow-of-sivion-save.json", FileAccess.WRITE)
	if file == null:
		push_error("Não foi possível gravar o save.")
		return
	file.store_string(JSON.stringify(save_data))
	file.close()
