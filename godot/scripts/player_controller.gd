extends CharacterBody3D
class_name KaelController

@export var move_speed := 5.8
@export var acceleration := 18.0
@export var turn_speed := 12.0
@onready var camera_pivot: Node3D = $CameraPivot

var input_vector := Vector2.ZERO
var attacking := false
var dashing := false

func _ready() -> void:
	_ensure_action("move_left", KEY_A)
	_ensure_action("move_right", KEY_D)
	_ensure_action("move_forward", KEY_W)
	_ensure_action("move_back", KEY_S)

func _ensure_action(action_name: StringName, keycode: Key) -> void:
	if not InputMap.has_action(action_name):
		InputMap.add_action(action_name)
	var event := InputEventKey.new()
	event.physical_keycode = keycode
	if not InputMap.action_get_events(action_name).any(func(existing: InputEvent) -> bool: return existing is InputEventKey and existing.physical_keycode == keycode):
		InputMap.action_add_event(action_name, event)

func set_move_input(value: Vector2) -> void:
	input_vector = value.limit_length(1.0)

func _physics_process(delta: float) -> void:
	var keyboard := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var input := input_vector if input_vector.length_squared() > 0.001 else keyboard
	var basis := camera_pivot.global_transform.basis
	var forward := -basis.z
	var right := basis.x
	forward.y = 0.0
	right.y = 0.0
	forward = forward.normalized()
	right = right.normalized()
	var direction := (right * input.x + forward * -input.y).normalized()
	var target_velocity := direction * move_speed
	velocity.x = move_toward(velocity.x, target_velocity.x, acceleration * delta)
	velocity.z = move_toward(velocity.z, target_velocity.z, acceleration * delta)
	if not is_on_floor():
		velocity.y -= 18.0 * delta
	else:
		velocity.y = 0.0
	if direction.length_squared() > 0.01:
		var target_yaw := atan2(direction.x, direction.z)
		rotation.y = lerp_angle(rotation.y, target_yaw, 1.0 - exp(-turn_speed * delta))
	move_and_slide()
