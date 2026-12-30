extends Control
class_name SivionMinimap
var player_position:=Vector2.ZERO
var quest_position:=Vector2(0,-58)
var enemy_positions:Array[Vector2]=[]
func _ready()->void:
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	custom_minimum_size=Vector2(104,88)
func set_world(player_pos:Vector2,enemies:Array[Vector2],quest_pos:Vector2)->void:
	player_position=player_pos;enemy_positions=enemies;quest_position=quest_pos;queue_redraw()
func _draw()->void:
	var center:=size*0.5
	var radius:=minf(size.x,size.y)*0.43
	draw_circle(center,radius,Color(0.035,0.05,0.065,0.96))
	draw_arc(center,radius,0,TAU,48,Color(0.78,0.62,0.32,0.95),2.0)
	for i in range(-2,3):
		var offset:=float(i)*radius*0.42
		draw_line(Vector2(center.x+offset,center.y-radius),Vector2(center.x+offset,center.y+radius),Color(0.35,0.34,0.32,0.22),1)
		draw_line(Vector2(center.x-radius,center.y+offset),Vector2(center.x+radius,center.y+offset),Color(0.35,0.34,0.32,0.22),1)
	var scale:=radius/150.0
	for p in enemy_positions:
		var relative:Vector2=(p-player_position)*scale
		if relative.length()<radius-5:draw_circle(center+relative,2.6,Color(0.85,0.20,0.14))
	var q:Vector2=(quest_position-player_position)*scale
	if q.length()<radius-5:draw_circle(center+q,4.0,Color(1.0,0.78,0.24))
	draw_circle(center,4.5,Color(0.35,0.78,1.0))
	draw_line(center,center+Vector2(0,-10),Color(0.35,0.78,1.0),2)
