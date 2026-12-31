# Runtime architecture

Keep gameplay systems independent and testable. Planned modules:

- Player: movement, combat, stats and equipment.
- Camera: third-person follow, orbit and mobile pinch zoom.
- Input: input abstraction for touch and editor testing.
- Combat: hit detection, damage, stagger and telegraphs.
- World: interactables, NPCs, chests and loot.
- Progression: quests, inventory, XP and save slots.
- UI: landscape HUD, menus and touch controls.

Avoid putting all gameplay logic in a single MonoBehaviour.
