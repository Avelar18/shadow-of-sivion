extends Node

const SAMPLE_INTERVAL := 1.5
const TARGET_FPS := 45.0
const MIN_SCALE := 0.65
const MAX_SCALE := 1.0

var elapsed := 0.0
var fps_samples: Array[float] = []
var current_scale := 0.85
var tier := 1

func _process(delta: float) -> void:
	elapsed += delta
	if elapsed < SAMPLE_INTERVAL:
		return
	elapsed = 0.0
	var fps := Engine.get_frames_per_second()
	fps_samples.append(float(fps))
	if fps_samples.size() > 5:
		fps_samples.pop_front()
	var average := 0.0
	for sample in fps_samples:
		average += sample
	average /= maxf(1.0, float(fps_samples.size()))
	if average < 32.0:
		_set_tier(0)
	elif average < TARGET_FPS:
		_set_tier(1)
	elif average > 57.0:
		_set_tier(2)

func _set_tier(value: int) -> void:
	if tier == value:
		return
	tier = value
	match tier:
		0:
			current_scale = MIN_SCALE
			_render_scale(current_scale)
			ProjectSettings.set_setting("rendering/lights_and_shadows/directional_shadow/size", 1024)
		1:
			current_scale = 0.82
			_render_scale(current_scale)
			ProjectSettings.set_setting("rendering/lights_and_shadows/directional_shadow/size", 1536)
		2:
			current_scale = MAX_SCALE
			_render_scale(current_scale)
			ProjectSettings.set_setting("rendering/lights_and_shadows/directional_shadow/size", 2048)

func _render_scale(value: float) -> void:
	# Viewport scaling is deliberately adjusted conservatively to avoid sudden
	# black frames or reallocating large render targets every frame.
	get_viewport().scaling_3d_scale = value
