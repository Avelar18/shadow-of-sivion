extends CanvasLayer
class_name GameHUD

var target_label: Label
var target_detail: Label
var loot_label: Label
var loot_detail: Label
var quest_label: Label
var quest_distance: Label
var hp_label: Label
var mana_label: Label
var notice_label: Label
var notice_timer: Timer
var action_buttons: Dictionary = {}

func _ready() -> void:
	_build()

func _build() -> void:
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	var top := HBoxContainer.new()
	top.anchor_left = 1.0
	top.anchor_right = 1.0
	top.offset_left = -410
	top.offset_top = 14
	top.offset_right = -14
	top.offset_bottom = 205
	top.add_theme_constant_override("separation", 8)
	root.add_child(top)

	var map_panel := _panel()
	map_panel.custom_minimum_size = Vector2(142, 142)
	top.add_child(map_panel)
	var map_label := Label.new()
	map_label.text = "MAPA"
	map_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	map_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	map_label.add_theme_color_override("font_color", Color(0.92, 0.84, 0.68))
	map_panel.add_child(map_label)

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 5)
	top.add_child(info)

	var target_panel := _panel()
	info.add_child(target_panel)
	target_label = _label("ALVO: nenhum")
	target_panel.add_child(target_label)
	target_detail = _label(" ")
	target_panel.add_child(target_detail)

	var loot_panel := _panel()
	info.add_child(loot_panel)
	loot_label = _label("ITEM PRÓXIMO: nenhum")
	loot_panel.add_child(loot_label)
	loot_detail = _label(" ")
	loot_panel.add_child(loot_detail)

	var quest_panel := _panel()
	info.add_child(quest_panel)
	quest_label = _label("MISSÃO")
	quest_panel.add_child(quest_label)
	quest_distance = _label("Siga a indicação · 0 m")
	quest_panel.add_child(quest_distance)

	notice_label = _label("")
	notice_label.anchor_left = 0.0
	notice_label.anchor_top = 0.42
	notice_label.offset_left = 12
	notice_label.offset_top = 0
	notice_label.offset_right = 280
	notice_label.offset_bottom = 46
	notice_label.add_theme_color_override("font_color", Color(1.0, 0.88, 0.66))
	notice_label.add_theme_font_size_override("font_size", 15)
	root.add_child(notice_label)
	notice_timer = Timer.new()
	notice_timer.one_shot = true
	notice_timer.wait_time = 3.5
	notice_timer.timeout.connect(func() -> void: notice_label.text = "")
	add_child(notice_timer)

	hp_label = _make_orb(root, "VIDA", Vector2(18, -112), Color(0.68, 0.08, 0.06))
	mana_label = _make_orb(root, "ENERGIA", Vector2(-112, -112), Color(0.25, 0.16, 0.68))

	var actions := HBoxContainer.new()
	actions.anchor_left = 1.0
	actions.anchor_top = 1.0
	actions.anchor_right = 1.0
	actions.anchor_bottom = 1.0
	actions.offset_left = -410
	actions.offset_top = -102
	actions.offset_right = -14
	actions.offset_bottom = -14
	actions.add_theme_constant_override("separation", 8)
	root.add_child(actions)
	for action_name in ["POÇÃO", "ESQUIVA", "ESPECIAL", "ATACAR"]:
		var button := Button.new()
		button.text = action_name
		button.custom_minimum_size = Vector2(88, 82)
		button.add_theme_font_size_override("font_size", 13)
		button.add_theme_color_override("font_color", Color(1.0, 0.88, 0.63))
		button.add_theme_stylebox_override("normal", _button_style())
		button.add_theme_stylebox_override("pressed", _button_style(Color(0.34, 0.27, 0.16)))
		button.pressed.connect(_on_action_pressed.bind(action_name))
		actions.add_child(button)
		action_buttons[action_name] = button

func _make_orb(parent: Control, title: String, bottom_right: Vector2, fill_color: Color) -> Label:
	var orb := Panel.new()
	orb.anchor_left = 0.0 if title == "VIDA" else 1.0
	orb.anchor_top = 1.0
	orb.anchor_right = 0.0 if title == "VIDA" else 1.0
	orb.anchor_bottom = 1.0
	if title == "VIDA":
		orb.offset_left = bottom_right.x
		orb.offset_right = bottom_right.x + 96
	else:
		orb.offset_left = bottom_right.x - 96
		orb.offset_right = bottom_right.x
	orb.offset_top = bottom_right.y
	orb.offset_bottom = bottom_right.y + 96
	var style := StyleBoxFlat.new()
	style.bg_color = fill_color.darkened(0.48)
	style.border_color = Color(0.78, 0.62, 0.32)
	style.set_border_width_all(3)
	style.set_corner_radius_all(48)
	orb.add_theme_stylebox_override("panel", style)
	parent.add_child(orb)
	var label := Label.new()
	label.text = title + "\n--"
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	label.add_theme_color_override("font_color", Color.WHITE)
	label.add_theme_font_size_override("font_size", 15)
	orb.add_child(label)
	return label

func _panel() -> PanelContainer:
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _button_style(Color(0.055, 0.06, 0.085, 0.94)))
	return panel

func _button_style(color: Color = Color(0.10, 0.11, 0.15, 0.96)) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.border_color = Color(0.78, 0.62, 0.32)
	style.set_border_width_all(2)
	style.set_corner_radius_all(12)
	style.content_margin_left = 9
	style.content_margin_right = 9
	style.content_margin_top = 7
	style.content_margin_bottom = 7
	return style

func _label(value: String) -> Label:
	var label := Label.new()
	label.text = value
	label.add_theme_color_override("font_color", Color(0.94, 0.91, 0.84))
	label.add_theme_font_size_override("font_size", 14)
	return label

func update_state(data: Dictionary) -> void:
	if is_instance_valid(hp_label):
		hp_label.text = "VIDA\n%s / %s" % [data.get("hp", "--"), data.get("max_hp", "--")]
	if is_instance_valid(mana_label):
		mana_label.text = "ENERGIA\n%s / %s" % [data.get("energy", "--"), data.get("max_energy", "--")]
	if is_instance_valid(target_label):
		target_label.text = "ALVO: %s" % data.get("target_name", "nenhum")
		target_detail.text = "Nv. %s · %s" % [data.get("target_level", "--"), data.get("target_affix", "normal")]
	if is_instance_valid(loot_label):
		loot_label.text = "ITEM PRÓXIMO: %s" % data.get("loot_name", "nenhum")
		loot_detail.text = "%s · %s" % [data.get("loot_rarity", "--"), data.get("loot_comparison", "--")]
	if is_instance_valid(quest_label):
		quest_label.text = str(data.get("quest_title", "MISSÃO"))
		quest_distance.text = "%s · %s m" % [data.get("quest_hint", "Siga a seta"), data.get("quest_distance", 0)]

func show_notice(message: String) -> void:
	notice_label.text = message
	notice_timer.start(3.5)

func set_cooldown(action_name: String, seconds: float) -> void:
	if action_buttons.has(action_name):
		var button: Button = action_buttons[action_name]
		button.text = "%s\n%.1f s" % [action_name, seconds] if seconds > 0.0 else action_name

func _on_action_pressed(action_name: String) -> void:
	# Os sinais serão ligados ao controlador de combate na etapa de migração.
	show_notice("%s: sistema de combate em migração." % action_name)
