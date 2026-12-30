extends Control
class_name MobileJoystick

signal moved(value: Vector2)
@export var radius := 62.0
var pointer := -1
var knob := Vector2.ZERO
func _ready() -> void:
	custom_minimum_size = Vector2(140,140)
	mouse_filter = Control.MOUSE_FILTER_STOP
	queue_redraw()
func _gui_input(event: InputEvent) -> void:
	accept_event()
	if event is InputEventScreenTouch:
		if event.pressed and pointer == -1:
			pointer = event.index
			_update_knob(event.position)
		elif not event.pressed and event.index == pointer:
			pointer = -1
			knob = Vector2.ZERO
			moved.emit(Vector2.ZERO)
			queue_redraw()
	elif event is InputEventScreenDrag and event.index == pointer:
		_update_knob(event.position)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed: pointer = 0; _update_knob(event.position)
		else: pointer = -1; knob = Vector2.ZERO; moved.emit(Vector2.ZERO); queue_redraw()
	elif event is InputEventMouseMotion and pointer == 0 and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		_update_knob(event.position)
func _update_knob(position: Vector2) -> void:
	var center := size*0.5
	knob = (position-center).limit_length(radius)
	moved.emit(Vector2(knob.x/radius,knob.y/radius))
	queue_redraw()
func _draw() -> void:
	var center := size*0.5
	draw_circle(center,radius,Color(0.05,0.07,0.11,0.52))
	draw_arc(center,radius,0,TAU,64,Color(0.78,0.62,0.32,0.8),3.0)
	draw_circle(center+knob,25,Color(0.18,0.21,0.29,0.95))
	draw_arc(center+knob,25,0,TAU,48,Color(0.9,0.72,0.39),2.0)
