extends RefCounted
class_name LegacySaveImporter

const LEGACY_KEY := "shadow-of-sivion-save"
const CURRENT_SCHEMA := 1

static func parse_legacy_envelope(raw_text: String) -> Dictionary:
	var envelope_variant: Variant = JSON.parse_string(raw_text)
	if typeof(envelope_variant) != TYPE_DICTIONARY:
		return {"ok": false, "error": "Envelope JSON inválido."}
	var envelope: Dictionary = envelope_variant
	if not envelope.has("payload") or typeof(envelope.payload) != TYPE_STRING:
		return {"ok": false, "error": "Payload legado ausente."}
	var payload_variant: Variant = JSON.parse_string(envelope.payload)
	if typeof(payload_variant) != TYPE_DICTIONARY:
		return {"ok": false, "error": "Dados do personagem inválidos."}
	return validate_payload(payload_variant)

static func validate_payload(data: Dictionary) -> Dictionary:
	var required := ["x", "z", "level", "xp", "gold", "potions", "hp", "maxHp", "maxMana", "quest", "kills", "inventory", "equipped", "chests"]
	for key in required:
		if not data.has(key):
			return {"ok": false, "error": "Campo obrigatório ausente: %s" % key}
	if typeof(data.inventory) != TYPE_ARRAY or typeof(data.equipped) != TYPE_DICTIONARY or typeof(data.chests) != TYPE_ARRAY:
		return {"ok": false, "error": "Estrutura do inventário inválida."}
	var migrated := data.duplicate(true)
	migrated["schema_version"] = CURRENT_SCHEMA
	migrated["legacy_version"] = int(data.get("v", 1))
	migrated["x"] = float(data.x)
	migrated["z"] = float(data.z)
	migrated["level"] = maxi(1, int(data.level))
	migrated["xp"] = maxi(0, int(data.xp))
	migrated["gold"] = maxi(0, int(data.gold))
	migrated["potions"] = maxi(0, int(data.potions))
	migrated["hp"] = clampf(float(data.hp), 1.0, maxf(1.0, float(data.maxHp)))
	migrated["maxHp"] = maxf(1.0, float(data.maxHp))
	migrated["maxMana"] = maxf(1.0, float(data.maxMana))
	return {"ok": true, "data": migrated}
