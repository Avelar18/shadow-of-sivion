extends CanvasLayer
class_name GameHUD
signal action_requested(action_name:String)
signal movement_changed(value:Vector2)
signal pause_requested
signal respawn_requested
var hp_label:Label
var mana_label:Label
var level_label:Label
var gold_label:Label
var target_label:Label
var quest_label:Label
var quest_distance:Label
var notice_label:Label
var notice_timer:Timer
var cooldown_buttons:Dictionary={}
var joystick:MobileJoystick
var minimap:SivionMinimap
var death_panel:PanelContainer
var hud_root:Control
var top_container:Control
var info_bar:Control
var action_container:Control
var pause_button:Button
func _ready()->void:
	process_mode=Node.PROCESS_MODE_ALWAYS
	_build()
func _build()->void:
	var root:=Control.new();root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT);root.mouse_filter=Control.MOUSE_FILTER_IGNORE;add_child(root)
	hud_root=root
	var top:=VBoxContainer.new();top_container=top;top.anchor_left=1;top.anchor_right=1;top.offset_left=-190;top.offset_right=-10;top.offset_top=10;top.offset_bottom=230;top.add_theme_constant_override("separation",4);root.add_child(top)
	var map:=_panel();map.custom_minimum_size=Vector2(104,88);top.add_child(map)
	minimap=SivionMinimap.new();map.add_child(minimap)
	target_label=_label("ALVO: nenhum");top.add_child(_panel_with(target_label))
	quest_label=_label("MISSÃO · Investigue a cripta");top.add_child(_panel_with(quest_label))
	quest_distance=_label("➤ Siga para o norte · -- m");top.add_child(_panel_with(quest_distance))
	var info:=HBoxContainer.new();info_bar=info;info.offset_left=58;info.offset_top=10;info.offset_right=255;info.offset_bottom=42;root.add_child(info)
	gold_label=_label("✦ 36");info.add_child(_panel_with(gold_label))
	level_label=_label("KAEL · NV 1");info.add_child(_panel_with(level_label))
	var interact:=Button.new();interact.text="FALAR";interact.custom_minimum_size=Vector2(58,30);interact.pressed.connect(func():action_requested.emit("INTERAGIR"));info.add_child(interact)
	notice_label=_label("");notice_label.anchor_top=0.42;notice_label.offset_left=12;notice_label.offset_top=0;notice_label.offset_right=290;notice_label.offset_bottom=48;notice_label.add_theme_color_override("font_color",Color(1,0.82,0.48));notice_label.add_theme_font_size_override("font_size",15);root.add_child(notice_label)
	notice_timer=Timer.new();notice_timer.one_shot=true;notice_timer.timeout.connect(func():notice_label.text="");add_child(notice_timer)
	hp_label=_orb(root,"VIDA",false,Color(0.68,0.08,0.06));mana_label=_orb(root,"ENERGIA",true,Color(0.25,0.16,0.68))
	joystick=MobileJoystick.new();joystick.anchor_top=1;joystick.anchor_bottom=1;joystick.offset_left=92;joystick.offset_top=-130;joystick.offset_right=196;joystick.offset_bottom=-26;joystick.moved.connect(func(v):movement_changed.emit(v));root.add_child(joystick)
	var actions:=Control.new();action_container=actions;actions.anchor_left=1;actions.anchor_top=1;actions.anchor_right=1;actions.anchor_bottom=1;actions.offset_left=-220;actions.offset_top=-215;actions.offset_right=-8;actions.offset_bottom=-90;root.add_child(actions)
	_add_action(actions,"POÇÃO",Vector2(0,65),52);_add_action(actions,"ESQUIVA",Vector2(50,18),58);_add_action(actions,"ESPECIAL",Vector2(104,55),60);_add_action(actions,"ATACAR",Vector2(142,0),72)
	var pause:=Button.new();pause_button=pause;pause.text="Ⅱ";pause.position=Vector2(10,54);pause.size=Vector2(42,42);pause.pressed.connect(func():pause_requested.emit());root.add_child(pause)
	_build_death_overlay(root)
	root.resized.connect(_layout_landscape)
	_layout_landscape()
func show_death()->void:
	if death_panel!=null:death_panel.visible=true
func hide_death()->void:
	if death_panel!=null:death_panel.visible=false
func _build_death_overlay(root:Control)->void:
	death_panel=_panel()
	death_panel.anchor_left=0.5;death_panel.anchor_top=0.5;death_panel.anchor_right=0.5;death_panel.anchor_bottom=0.5
	death_panel.offset_left=-170;death_panel.offset_top=-85;death_panel.offset_right=170;death_panel.offset_bottom=85
	var box:=VBoxContainer.new();box.alignment=BoxContainer.ALIGNMENT_CENTER;death_panel.add_child(box)
	var title:=_label("KAEL FOI DERROTADO");title.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER;box.add_child(title)
	var retry:=Button.new();retry.text="VOLTAR AO ÚLTIMO MARCO";retry.pressed.connect(func():respawn_requested.emit());box.add_child(retry)
	root.add_child(death_panel);death_panel.visible=false
func _panel()->PanelContainer:
	var p:=PanelContainer.new();var s:=StyleBoxFlat.new();s.bg_color=Color(0.045,0.055,0.08,0.88);s.border_color=Color(0.78,0.62,0.32,0.8);s.set_border_width_all(2);s.set_corner_radius_all(9);p.add_theme_stylebox_override("panel",s);return p
func _panel_with(child:Control)->PanelContainer:
	var p:=_panel();p.add_child(child);return p
func _label(value:String)->Label:
	var l:=Label.new();l.text=value;l.add_theme_color_override("font_color",Color(0.94,0.9,0.8));l.add_theme_font_size_override("font_size",13);return l
func _orb(parent:Control,title:String,right_side:bool,color:Color)->Label:
	var p:=Panel.new();p.anchor_left=1 if right_side else 0;p.anchor_right=1 if right_side else 0;p.anchor_top=1;p.anchor_bottom=1
	if right_side:p.offset_left=-98;p.offset_right=-12
	else:p.offset_left=12;p.offset_right=98
	p.offset_top=-100;p.offset_bottom=-14
	var s:=StyleBoxFlat.new();s.bg_color=color.darkened(0.48);s.border_color=Color(0.78,0.62,0.32);s.set_border_width_all(3);s.set_corner_radius_all(48);p.add_theme_stylebox_override("panel",s);parent.add_child(p)
	var l:=_label(title+"\n--");l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER;l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER;l.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT);p.add_child(l);return l
func _add_action(parent:Control,title:String,pos:Vector2,diameter:float)->void:
	var b:=Button.new();b.text=title;b.position=pos;b.size=Vector2(diameter,diameter);b.add_theme_font_size_override("font_size",10);b.focus_mode=Control.FOCUS_NONE
	var s:=StyleBoxFlat.new();s.bg_color=Color(0.10,0.12,0.17);s.border_color=Color(0.82,0.65,0.34);s.set_border_width_all(3);s.set_corner_radius_all(48);b.add_theme_stylebox_override("normal",s);b.add_theme_stylebox_override("pressed",s);b.pressed.connect(func():action_requested.emit(title));parent.add_child(b);cooldown_buttons[title]=b
func update_stats(d:Dictionary)->void:
	hp_label.text="VIDA\n%d / %d"%[roundi(d.hp),roundi(d.max_hp)];mana_label.text="ENERGIA\n%d / %d"%[roundi(d.mana),roundi(d.max_mana)]
func update_world(d:Dictionary)->void:
	target_label.text="ALVO: "+str(d.get("target","nenhum"));quest_label.text="MISSÃO · "+str(d.get("quest","Investigue a cripta"));quest_distance.text="➤ "+str(d.get("hint","Siga para o norte"))+" · "+str(d.get("distance","--"))+" m";gold_label.text="✦ "+str(d.get("gold",0));level_label.text="KAEL · NV "+str(d.get("level",1))
	if minimap!=null:minimap.set_world(d.get("player_pos",Vector2.ZERO),d.get("enemy_positions",[]),d.get("quest_pos",Vector2(0,-58)))
func update_cooldowns(d:Dictionary)->void:
	for key in d:
		if cooldown_buttons.has(key):
			var b:Button=cooldown_buttons[key];b.text=key if float(d[key])<=0 else "%s\n%.1f"%[key,float(d[key])]
func show_notice(message:String)->void:
	notice_label.text=message;notice_timer.start(3.5)

# Recalcula todos os pontos de toque usando a altura disponível. O jogo permanece
# em landscape; esta rotina apenas adapta o HUD a celulares e tablets widescreen.
func _layout_landscape()->void:
	if hud_root==null:return
	var viewport_size:=get_viewport().get_visible_rect().size
	var w:=viewport_size.x
	var h:=viewport_size.y
	if w<=0.0 or h<=0.0:return
	var scale:=clampf(h/720.0,0.72,1.22)
	var margin:=clampf(h*0.025,10.0,22.0)
	var map_width:=clampf(h*0.27,116.0,190.0)
	var map_height:=clampf(h*0.30,88.0,150.0)
	if top_container!=null:
		top_container.offset_left=-(map_width+margin)
		top_container.offset_right=-margin
		top_container.offset_top=margin
		top_container.offset_bottom=margin+map_height+126.0*scale
	var map_node:=top_container.get_child(0) if top_container!=null and top_container.get_child_count()>0 else null
	if map_node is Control:
		map_node.custom_minimum_size=Vector2(map_width,map_height)
	if info_bar!=null:
		info_bar.offset_left=margin+48.0*scale
		info_bar.offset_top=margin
		info_bar.offset_right=minf(w*0.52,margin+420.0*scale)
		info_bar.offset_bottom=margin+38.0*scale
	if notice_label!=null:
		notice_label.offset_left=margin+8.0*scale
		notice_label.offset_top=h*0.40
		notice_label.offset_right=minf(w*0.42,margin+300.0*scale)
		notice_label.offset_bottom=h*0.40+52.0*scale
	if joystick!=null:
		var stick_size:=clampf(h*0.25,112.0,172.0)
		joystick.anchor_left=0.0
		joystick.anchor_right=0.0
		joystick.anchor_top=1.0
		joystick.anchor_bottom=1.0
		joystick.offset_left=margin
		joystick.offset_top=-(stick_size+margin)
		joystick.offset_right=margin+stick_size
		joystick.offset_bottom=-margin
		joystick.radius=stick_size*0.43
	if action_container!=null:
		var pad_width:=clampf(h*0.48,220.0,330.0)
		var pad_height:=clampf(h*0.31,132.0,210.0)
		action_container.offset_left=-(pad_width+margin)
		action_container.offset_top=-(pad_height+margin)
		action_container.offset_right=-margin
		action_container.offset_bottom=-margin
		action_container.scale=Vector2.ONE*scale
	if pause_button!=null:
		pause_button.position=Vector2(margin,margin+42.0*scale)
		pause_button.size=Vector2(44.0*scale,44.0*scale)
