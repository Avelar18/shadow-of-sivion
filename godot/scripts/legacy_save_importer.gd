extends RefCounted
class_name LegacySaveImporter
const LEGACY_KEY:="shadow-of-sivion-save"
const CURRENT_SCHEMA:=2
static func parse_legacy_envelope(raw_text:String)->Dictionary:
	var envelope_variant:Variant=JSON.parse_string(raw_text)
	if typeof(envelope_variant)!=TYPE_DICTIONARY:return {"ok":false,"error":"Envelope JSON inválido."}
	var envelope:Dictionary=envelope_variant
	if typeof(envelope.get("payload"))!=TYPE_STRING:return {"ok":false,"error":"Payload legado ausente."}
	var payload:Variant=JSON.parse_string(str(envelope.payload))
	if typeof(payload)!=TYPE_DICTIONARY:return {"ok":false,"error":"Dados do personagem inválidos."}
	return validate_payload(payload)
static func validate_payload(data:Dictionary)->Dictionary:
	var required:=["x","z","level","xp","gold","potions","hp","maxHp","maxMana","quest","kills","inventory","equipped","chests"]
	for key in required:
		if not data.has(key):return {"ok":false,"error":"Campo obrigatório ausente: %s"%key}
	if typeof(data.inventory)!=TYPE_ARRAY or typeof(data.equipped)!=TYPE_DICTIONARY or typeof(data.chests)!=TYPE_ARRAY:return {"ok":false,"error":"Estrutura do inventário inválida."}
	for key in ["x","z","level","xp","gold","potions","hp","maxHp","maxMana","quest","kills"]:
		if not (data[key] is int or data[key] is float) or not is_finite(float(data[key])):return {"ok":false,"error":"Valor numérico inválido: %s"%key}
	var max_hp:=maxf(1.0,float(data.maxHp))
	var max_mana:=maxf(1.0,float(data.maxMana))
	var migrated:=data.duplicate(true)
	migrated["schema_version"]=CURRENT_SCHEMA
	migrated["legacy_version"]=int(data.get("v",1))
	migrated["x"]=clampf(float(data.x),-115.0,115.0)
	migrated["z"]=clampf(float(data.z),-115.0,115.0)
	migrated["level"]=clampi(int(data.level),1,1000)
	migrated["xp"]=clampi(int(data.xp),0,2147483647)
	migrated["gold"]=clampi(int(data.gold),0,2147483647)
	migrated["potions"]=clampi(int(data.potions),0,9999)
	migrated["hp"]=clampf(float(data.hp),1.0,max_hp)
	migrated["maxHp"]=max_hp
	migrated["maxMana"]=max_mana
	migrated["mana"]=clampf(float(data.get("mana",max_mana)),0.0,max_mana)
	migrated["quest"]=clampi(int(data.quest),0,4)
	migrated["kills"]=clampi(int(data.kills),0,2147483647)
	if typeof(migrated.get("loot",[]))!=TYPE_ARRAY:return {"ok":false,"error":"Estrutura de loot inválida."}
	if typeof(migrated.get("chests",[]))!=TYPE_ARRAY:return {"ok":false,"error":"Estrutura de baús inválida."}
	return {"ok":true,"data":migrated}
