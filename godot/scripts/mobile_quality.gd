extends Node
const SAMPLE_INTERVAL:=1.5
const MIN_SCALE:=0.65
const MID_SCALE:=0.82
const MAX_SCALE:=1.0
var elapsed:=0.0
var samples:Array[float]=[]
var tier:=1
var initialized:=false
var stable_time:=0.0
func _ready()->void:
	_apply_tier(tier)
	initialized=true
func _process(delta:float)->void:
	elapsed+=delta
	if elapsed<SAMPLE_INTERVAL:return
	elapsed=0.0
	samples.append(float(Engine.get_frames_per_second()))
	if samples.size()>6:samples.pop_front()
	var average:=0.0
	for value in samples:average+=value
	average/=maxf(1.0,float(samples.size()))
	var next:=tier
	if average<30.0:next=0
	elif average<43.0:next=1
	elif average>56.0:next=2
	if next!=tier:
		stable_time+=SAMPLE_INTERVAL
		if stable_time>=4.5:_apply_tier(next)
	else:stable_time=0.0
func _apply_tier(value:int)->void:
	tier=value;stable_time=0.0
	match tier:
		0:get_viewport().scaling_3d_scale=MIN_SCALE
		1:get_viewport().scaling_3d_scale=MID_SCALE
		2:get_viewport().scaling_3d_scale=MAX_SCALE
