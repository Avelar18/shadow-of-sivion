extends SpringArm3D
class_name ThirdPersonCamera

@export var orbit_sensitivity := 0.006
@export var pinch_sensitivity := 0.012
@export var min_distance := 2.8
@export var max_distance := 7.5
@export var follow_smoothing := 12.0

var orbit_delta := Vector2.ZERO
var previous_pinch := -1.0
var yaw := 0.0
var pitch := -0.18
var desired_length := 5.5
var active_drag := -1
var touch_points:Dictionary={}
var previous_pinch_distance:=-1.0

func _ready() -> void:
	spring_length = desired_length
	rotation = Vector3(pitch, yaw, 0.0)
	collision_mask = 1
	margin = 0.25

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			touch_points[event.index]=event.position
			if touch_points.size()==1 and active_drag == -1:active_drag=event.index
			if touch_points.size()==2:previous_pinch_distance=_pinch_distance()
		else:
			touch_points.erase(event.index)
			if event.index==active_drag:active_drag=-1
			if touch_points.size()<2:previous_pinch_distance=-1.0
	elif event is InputEventScreenDrag:
		touch_points[event.index]=event.position
		if touch_points.size()>=2:
			var current_distance:=_pinch_distance()
			if previous_pinch_distance>0.0:desired_length=clampf(desired_length+(previous_pinch_distance-current_distance)*pinch_sensitivity,min_distance,max_distance)
			previous_pinch_distance=current_distance
		elif event.index==active_drag:orbit_delta+=event.relative
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			active_drag = 0
		else:
			active_drag = -1
	elif event is InputEventMouseMotion and active_drag == 0:
		orbit_delta += event.relative
	elif event is InputEventMagnifyGesture:
		desired_length = clampf(desired_length / maxf(event.factor, 0.1), min_distance, max_distance)

func _pinch_distance()->float:
	var keys:=touch_points.keys()
	if keys.size()<2:return -1.0
	return (touch_points[keys[0]] as Vector2).distance_to(touch_points[keys[1]] as Vector2)

func _process(delta: float) -> void:
	if orbit_delta.length_squared() > 0.0:
		yaw -= orbit_delta.x * orbit_sensitivity
		pitch = clampf(pitch - orbit_delta.y * orbit_sensitivity, -0.62, 0.08)
		orbit_delta = Vector2.ZERO
	rotation.y = lerp_angle(rotation.y, yaw, 1.0 - exp(-follow_smoothing * delta))
	rotation.x = lerpf(rotation.x, pitch, 1.0 - exp(-follow_smoothing * delta))
	spring_length = lerpf(spring_length, desired_length, 1.0 - exp(-follow_smoothing * delta))
