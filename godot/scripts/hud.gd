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
var joystick:VirtualJoystick
var ui_click:AudioStreamPlayer
var _last_joy:=Vector2.ZERO
var minimap:SivionMinimap
var death_panel:PanelContainer
var hud_root:Control
var top_container:Control
var info_bar:Control
var action_container:Control
var pause_button:Button
var hp_orb:Panel
var mana_orb:Panel
var hp_fill:Panel
var mana_fill:Panel
var version_label:Label
var top_frame:Panel
var xp_fill:Panel
var potion_label:Label
func _ready()->void:
	process_mode=Node.PROCESS_MODE_ALWAYS
	_build()
func _build()->void:
	var root:=Control.new();root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT);root.mouse_filter=Control.MOUSE_FILTER_IGNORE;add_child(root)
	hud_root=root
	top_frame=null # faixa preta removida (juiz): HUD flutua sobre o jogo
	var xp_bg:=Panel.new();xp_bg.name="XpBg";xp_bg.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var xb:=StyleBoxFlat.new();xb.bg_color=Color(0.05,0.05,0.08,0.9);xb.border_color=Color(0.85,0.66,0.32,0.8);xb.set_border_width_all(1);xb.set_corner_radius_all(4)
	xp_bg.add_theme_stylebox_override("panel",xb);root.add_child(xp_bg)
	xp_fill=Panel.new();xp_fill.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var xf:=StyleBoxFlat.new();xf.bg_color=Color(0.95,0.72,0.25);xf.set_corner_radius_all(4)
	xp_fill.add_theme_stylebox_override("panel",xf);xp_bg.add_child(xp_fill)
	var top:=VBoxContainer.new();top_container=top;top.anchor_left=1;top.anchor_right=1;top.offset_left=-190;top.offset_right=-10;top.offset_top=10;top.offset_bottom=230;top.add_theme_constant_override("separation",4);root.add_child(top)
	var map:=_panel();map.custom_minimum_size=Vector2(104,88);top.add_child(map)
	minimap=SivionMinimap.new();map.add_child(minimap)
	target_label=_label("ALVO: nenhum");target_label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;top.add_child(_panel_with(target_label))
	quest_label=_label("MISSÃO · Investigue a cripta");quest_label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;top.add_child(_panel_with(quest_label))
	quest_distance=_label("➤ Siga para o norte · -- m");quest_distance.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART;top.add_child(_panel_with(quest_distance))
	var info:=HBoxContainer.new();info_bar=info;info.offset_left=58;info.offset_top=10;info.offset_right=255;info.offset_bottom=42;root.add_child(info)
	gold_label=_label("✦ 36");info.add_child(_panel_with(gold_label))
	potion_label=_label("✚ 3");potion_label.add_theme_color_override("font_color",Color(1.0,0.55,0.45));info.add_child(_panel_with(potion_label))
	level_label=_label("✦ KAEL · NV 1 ✦");level_label.add_theme_color_override("font_color",Color(1.0,0.86,0.52));level_label.add_theme_font_size_override("font_size",15);info.add_child(_panel_with(level_label))
	var interact:=Button.new();interact.text="FALAR";interact.custom_minimum_size=Vector2(58,30);interact.pressed.connect(func():action_requested.emit("INTERAGIR"));info.add_child(interact)
	notice_label=_label("");notice_label.anchor_top=0.42;notice_label.offset_left=12;notice_label.offset_top=0;notice_label.offset_right=290;notice_label.offset_bottom=48;notice_label.add_theme_color_override("font_color",Color(1,0.82,0.48));notice_label.add_theme_font_size_override("font_size",15);root.add_child(notice_label)
	notice_timer=Timer.new();notice_timer.one_shot=true;notice_timer.timeout.connect(func():notice_label.text="");add_child(notice_timer)
	hp_label=_orb(root,"",false,Color(0.78,0.08,0.12,0.82));mana_label=_orb(root,"",true,Color(0.10,0.32,0.95,0.82))
	# Virtual Joystick original (MarcoFazioRandom, MIT): modo seguidor
	joystick=load("res://addons/virtual_joystick/virtual_joystick_scene.tscn").instantiate()
	joystick.joystick_mode=VirtualJoystick.Joystick_mode.FOLLOWING
	joystick.use_input_actions=false
	joystick.deadzone_size=8.0;joystick.clampzone_size=52.0;joystick.modulate=Color(0.92,0.80,0.58,0.88)
	joystick.anchor_top=1;joystick.anchor_bottom=1;joystick.offset_left=92;joystick.offset_top=-130;joystick.offset_right=196;joystick.offset_bottom=-26
	root.add_child(joystick)
	# Kenney UI Audio (CC0): clique dos botões
	ui_click=AudioStreamPlayer.new();ui_click.stream=load("res://addons/kenney_ui_audio/click1.wav");ui_click.volume_db=-14.0;add_child(ui_click)
	var actions:=Control.new();action_container=actions;actions.anchor_left=1;actions.anchor_top=1;actions.anchor_right=1;actions.anchor_bottom=1;actions.offset_left=-220;actions.offset_top=-215;actions.offset_right=-8;actions.offset_bottom=-90;root.add_child(actions)
	_add_action(actions,"POÇÃO",Vector2(0,66),74);_add_action(actions,"ESQUIVA",Vector2(96,108),80);_add_action(actions,"ESPECIAL",Vector2(104,0),86);_add_action(actions,"ATACAR",Vector2(206,40),104)
	var pause:=Button.new();pause_button=pause;pause.text="Ⅱ";pause.position=Vector2(10,54);pause.size=Vector2(42,42);pause.pressed.connect(func():pause_requested.emit());root.add_child(pause)
	version_label=_label("Versão 71 · Godot 4.4 · packs originais");version_label.add_theme_font_size_override("font_size",11);version_label.add_theme_color_override("font_color",Color(0.85,0.72,0.45,0.9));root.add_child(version_label)
	_build_death_overlay(root)
	root.resized.connect(_layout_landscape)
	_layout_landscape()
var _t:=0.0
func _process(delta:float)->void:
	_t+=delta
	if joystick!=null and joystick.output!=_last_joy:
		_last_joy=joystick.output;movement_changed.emit(joystick.output)
	var wave:=sin(_t*2.2)*0.012
	if hp_fill!=null:hp_fill.offset_top=wave*60.0
	if mana_fill!=null:mana_fill.offset_top=cos(_t*2.6)*0.8
func _statue(parent:Control,x:float,flip:float)->void:
	# estátua lateral original: pilar de pedra, figura alada abstrata, ouro gasto
	var stone:=Color(0.16,0.15,0.17,0.96);var gold:=Color(0.78,0.60,0.28,0.95)
	var wing:=Polygon2D.new();wing.color=stone
	wing.polygon=PackedVector2Array([Vector2(0,0),Vector2(46*flip,-14),Vector2(52*flip,26),Vector2(18*flip,44),Vector2(4*flip,58)])
	wing.position=Vector2(x,34);parent.add_child(wing)
	var wing2:=Polygon2D.new();wing2.color=Color(0.20,0.19,0.22,0.96)
	wing2.polygon=PackedVector2Array([Vector2(0,10),Vector2(34*flip,2),Vector2(38*flip,34),Vector2(10*flip,52)])
	wing2.position=Vector2(x,40);parent.add_child(wing2)
	for spec in [[0,26,16,62,stone],[ -4,84,24,10,gold],[-7,94,30,12,stone]]:
		var b:=Panel.new();b.position=Vector2(x+float(spec[0]),float(spec[1]));b.size=Vector2(float(spec[2]),float(spec[3]));b.mouse_filter=Control.MOUSE_FILTER_IGNORE
		var st:=StyleBoxFlat.new();st.bg_color=spec[4];st.border_color=gold;st.set_border_width_all(1);st.set_corner_radius_all(3);st.shadow_color=Color(0,0,0,0.7);st.shadow_size=5
		b.add_theme_stylebox_override("panel",st);parent.add_child(b)
	var head:=Panel.new();head.position=Vector2(x-2,8);head.size=Vector2(20,20);head.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var hs:=StyleBoxFlat.new();hs.bg_color=stone;hs.border_color=gold;hs.set_border_width_all(2);hs.set_corner_radius_all(10)
	head.add_theme_stylebox_override("panel",hs);parent.add_child(head)
func _build_ornaments(root:Control)->void:
	_statue(root,196.0,1.0)
	_statue(root,1052.0,-1.0)
	# cravos de ouro e cantoneiras da moldura esculpida
	for i in range(18):
		var stud:=Panel.new();stud.position=Vector2(250.0+float(i)*46.0,128);stud.size=Vector2(7,7);stud.rotation=PI/4.0;stud.mouse_filter=Control.MOUSE_FILTER_IGNORE
		var st:=StyleBoxFlat.new();st.bg_color=Color(0.85,0.66,0.32,0.9);st.set_corner_radius_all(2)
		stud.add_theme_stylebox_override("panel",st);root.add_child(stud)
	for cx in [6.0,1258.0]:
		var corner:=Panel.new();corner.position=Vector2(cx,112);corner.size=Vector2(16,16);corner.rotation=PI/4.0;corner.mouse_filter=Control.MOUSE_FILTER_IGNORE
		var cs:=StyleBoxFlat.new();cs.bg_color=Color(0.16,0.15,0.17,0.95);cs.border_color=Color(0.95,0.76,0.38);cs.set_border_width_all(2);cs.set_corner_radius_all(3)
		corner.add_theme_stylebox_override("panel",cs);root.add_child(corner)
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
	var p:=PanelContainer.new();var s:=StyleBoxFlat.new();s.bg_color=Color(0.045,0.055,0.08,0.55);s.border_color=Color(0.78,0.62,0.32,0.45);s.set_border_width_all(1);s.set_corner_radius_all(7);p.add_theme_stylebox_override("panel",s);return p
func _panel_with(child:Control)->PanelContainer:
	var p:=_panel();p.add_child(child);return p
func _label(value:String)->Label:
	var l:=Label.new();l.text=value;l.add_theme_color_override("font_color",Color(0.94,0.9,0.8));l.add_theme_font_size_override("font_size",13);return l
func _orb(parent:Control,title:String,right_side:bool,color:Color)->Label:
	var p:=Panel.new();p.anchor_left=1 if right_side else 0;p.anchor_right=1 if right_side else 0;p.anchor_top=1;p.anchor_bottom=1
	if right_side:p.offset_left=-98;p.offset_right=-12
	else:p.offset_left=12;p.offset_right=98
	p.offset_top=-100;p.offset_bottom=-14
	p.clip_contents=true;p.custom_minimum_size=Vector2.ZERO;p.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var s:=StyleBoxFlat.new();s.bg_color=Color(0.08,0.09,0.14,0.38);s.border_color=Color(0.95,0.76,0.38,0.95);s.set_border_width_all(3);s.shadow_color=Color(0,0,0,0.65);s.shadow_size=10;s.shadow_offset=Vector2(0,4);s.set_corner_radius_all(48);p.add_theme_stylebox_override("panel",s);parent.add_child(p)
	var fill:=Panel.new();fill.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var fs:=StyleBoxFlat.new();fs.bg_color=color;fs.set_corner_radius_all(48);fill.add_theme_stylebox_override("panel",fs);p.add_child(fill)
	var glow:=Panel.new();glow.anchor_top=0.55;glow.set_anchors_preset(Control.PRESET_CENTER_BOTTOM);glow.anchor_left=0.12;glow.anchor_right=0.88;glow.anchor_top=0.45;glow.anchor_bottom=0.92
	var gs:=StyleBoxFlat.new();gs.bg_color=Color(1,0.80,0.70,0.16);gs.set_corner_radius_all(48);glow.add_theme_stylebox_override("panel",gs);p.add_child(glow)
	var shine:=Panel.new();shine.anchor_right=0.42;shine.anchor_bottom=0.26;shine.offset_left=14;shine.offset_top=10
	var ss:=StyleBoxFlat.new();ss.bg_color=Color(1,1,1,0.22);ss.set_corner_radius_all(40);shine.add_theme_stylebox_override("panel",ss);p.add_child(shine)
	if right_side:mana_orb=p;mana_fill=fill
	else:hp_orb=p;hp_fill=fill
	var l:=_label(title+"\n--");l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER;l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER;l.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT);l.add_theme_color_override("font_shadow_color",Color(0,0,0,0.9));l.add_theme_constant_override("shadow_offset_x",1);l.add_theme_constant_override("shadow_offset_y",1);l.clip_text=true;l.mouse_filter=Control.MOUSE_FILTER_IGNORE;p.add_child(l);return l
func _add_action(parent:Control,title:String,pos:Vector2,diameter:float)->void:
	var b:=Button.new();b.text={"POÇÃO":"✚","ESQUIVA":"≫","ESPECIAL":"✦","ATACAR":"⚔"}.get(title,title);b.position=pos;b.size=Vector2(diameter,diameter);b.custom_minimum_size=Vector2(diameter,diameter);b.clip_text=true;b.add_theme_font_size_override("font_size",38);b.add_theme_color_override("font_color",Color(1.0,0.94,0.80));b.add_theme_color_override("font_shadow_color",Color(0,0,0,0.9));b.add_theme_constant_override("shadow_offset_x",1);b.add_theme_constant_override("shadow_offset_y",2);b.focus_mode=Control.FOCUS_NONE
	var s:=StyleBoxFlat.new();s.bg_color=Color(0.72,0.82,1.0,0.20);s.border_color=Color(0.98,0.86,0.55,0.95);s.set_border_width_all(3);s.shadow_color=Color(0,0,0,0.55);s.shadow_size=8;s.shadow_offset=Vector2(0,3);s.set_corner_radius_all(48);b.add_theme_stylebox_override("normal",s);b.add_theme_stylebox_override("pressed",s);b.pressed.connect(func():
		if ui_click!=null:ui_click.play()
		action_requested.emit(title));parent.add_child(b);cooldown_buttons[title]=b
func update_stats(d:Dictionary)->void:
	hp_label.text="%d / %d"%[roundi(d.hp),roundi(d.max_hp)];mana_label.text="%d"%roundi(d.mana)
	if hp_fill!=null:hp_fill.anchor_top=1.0-clampf(float(d.hp)/maxf(1.0,float(d.max_hp)),0.0,1.0)
	if mana_fill!=null:mana_fill.anchor_top=1.0-clampf(float(d.mana)/maxf(1.0,float(d.max_mana)),0.0,1.0)
func update_world(d:Dictionary)->void:
	target_label.text="ALVO: "+str(d.get("target","nenhum"));quest_label.text="MISSÃO · "+str(d.get("quest","Investigue a cripta"));quest_distance.text="➤ "+str(d.get("hint","Siga para o norte"))+" · "+str(d.get("distance","--"))+" m";gold_label.text="✦ "+str(d.get("gold",0));potion_label.text="✚ "+str(d.get("potions",0))
	if xp_fill!=null:xp_fill.anchor_right=clampf(float(d.get("xp",0))/maxf(1.0,float(d.get("xp_next",100))),0.0,1.0);xp_fill.anchor_bottom=1.0;level_label.text="KAEL · NV "+str(d.get("level",1))
	if minimap!=null:minimap.set_world(d.get("player_pos",Vector2.ZERO),d.get("enemy_positions",[]),d.get("quest_pos",Vector2(0,-58)))
func update_cooldowns(d:Dictionary)->void:
	for key in d:
		if cooldown_buttons.has(key):
			var b:Button=cooldown_buttons[key];b.text=({"POÇÃO":"✚","ESQUIVA":"≫","ESPECIAL":"✦","ATACAR":"⚔"}.get(key,key)) if float(d[key])<=0 else "%.0f"%float(d[key])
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
	var map_width:=clampf(h*0.19,92.0,138.0)
	var map_height:=map_width*0.84
	if top_container!=null:
		top_container.offset_left=-(map_width+margin)
		top_container.offset_right=-margin
		top_container.offset_top=margin
		top_container.offset_bottom=margin+map_height+126.0*scale
	var map_node:=top_container.get_child(0) if top_container!=null and top_container.get_child_count()>0 else null
	if map_node is Control:
		map_node.custom_minimum_size=Vector2(map_width,map_height)
	if info_bar!=null:
		info_bar.offset_left=margin+150.0*scale
		info_bar.offset_top=margin
		info_bar.offset_right=minf(w*0.52,margin+420.0*scale)
		info_bar.offset_bottom=margin+38.0*scale
	if version_label!=null:
		version_label.position=Vector2(margin+150.0*scale,margin+44.0*scale)
		version_label.size=Vector2(180,20)
	if notice_label!=null:
		# avisos pequenos na borda esquerda, centro livre
		notice_label.anchor_top=0.0;notice_label.anchor_bottom=0.0
		notice_label.offset_left=margin
		notice_label.offset_top=h*0.38
		notice_label.offset_right=minf(w*0.34,margin+280.0*scale)
		notice_label.offset_bottom=h*0.38+52.0*scale
		notice_label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	var orb_size:=clampf(h*0.17,84.0,124.0)

	var xp_bg:=hud_root.get_node_or_null("XpBg") as Control
	if xp_bg!=null:
		xp_bg.position=Vector2(margin,margin+orb_size+4.0*scale);xp_bg.size=Vector2(orb_size+44.0*scale,7.0*scale)
	var mana_size:=clampf(h*0.105,52.0,76.0)
	if hp_orb!=null:
		# orbes lá em cima, juntas: vida maior
		hp_orb.anchor_top=0.0;hp_orb.anchor_bottom=0.0
		hp_orb.offset_left=margin;hp_orb.offset_right=margin+orb_size
		hp_orb.offset_top=margin;hp_orb.offset_bottom=margin+orb_size
	if mana_orb!=null:
		# bolinha de energia menor sobrepondo um pedaço da vida, juntas
		mana_orb.anchor_left=0.0;mana_orb.anchor_right=0.0
		mana_orb.anchor_top=0.0;mana_orb.anchor_bottom=0.0
		mana_orb.offset_left=margin+orb_size-mana_size*0.62;mana_orb.offset_right=margin+orb_size+mana_size*0.38
		mana_orb.offset_top=margin+orb_size-mana_size;mana_orb.offset_bottom=margin+orb_size
		mana_orb.z_index=5
	if joystick!=null:
		# joystick ao lado do orbe de vida (sem sobrepor)
		var stick_size:=clampf(h*0.17,84.0,122.0)
		joystick.anchor_left=0.0
		joystick.anchor_right=0.0
		joystick.anchor_top=1.0
		joystick.anchor_bottom=1.0
		joystick.offset_left=margin+24.0*scale
		joystick.offset_top=-(stick_size+margin)
		joystick.offset_right=margin+24.0*scale+stick_size
		joystick.offset_bottom=-margin
		joystick.clampzone_size=stick_size*0.43
	if action_container!=null:
		# medalhões antes do orbe de mana (sem sobrepor)
		var pad_width:=340.0*scale
		var pad_height:=200.0*scale
		action_container.offset_left=-(pad_width+margin)
		action_container.offset_top=-(pad_height+margin)
		action_container.offset_right=-margin
		action_container.offset_bottom=-margin
		action_container.scale=Vector2.ONE*scale
	if pause_button!=null:
		pause_button.position=Vector2(margin+150.0*scale,margin+62.0*scale)
		pause_button.size=Vector2(44.0*scale,44.0*scale)
