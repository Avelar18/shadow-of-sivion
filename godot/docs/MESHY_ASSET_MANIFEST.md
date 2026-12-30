# Meshy asset production manifest

Target: original dark-fantasy assets for Godot 4 Mobile. No borrowed game assets.

## Shared generation rules

- Deliver GLB with embedded PBR textures.
- Characters: neutral full-body T-pose, feet flat, arms clear of torso, facing glTF +Z, realistic human proportions, readable silhouette, no base/pedestal, no text, no weapons fused into hands unless specified.
- Generate a separate weapon/shield asset where possible so combat animation can attach it to sockets.
- Start with a low/medium poly game-asset model. Retopologize/remesh before rigging; keep humanoids/quadrupeds comfortably below Meshy's 380k triangle rigging limit.
- Mobile budgets: Kael 25k–35k triangles; Malachar 30k–40k; NPC/elite 12k–22k; common enemies 8k–16k; props 1k–8k.
- Texture budgets: 1K for hero/boss, 512–1K for common mobs and NPCs, 512 for props. Prefer packed ORM (occlusion/roughness/metallic) where practical.
- Create LOD0/LOD1/LOD2 in Godot or Blender: 100%, 45%, 15% geometry. Use impostors/billboards only for distant foliage.
- Validate scale, pivots, normals, UVs, material count, transparency, skeleton, foot contact, and animation deformation before merging.

## Character prompts

### Kael (hero) | APPROVED VISUAL DIRECTION 2026-12-30
"Original dark-fantasy action RPG protagonist, adult athletic male warrior, shoulder-length messy dark brown/black hair, short rugged beard, intense angular face, no helmet. Layered near-black weathered steel armor over charcoal leather and cloth, engraved aged-bronze/gold trim and a round ornate clasp at the upper chest. Deep crimson/burgundy torn half-cloak/scarf draped around the shoulders and trailing behind, visibly frayed hem. Dark gloves, segmented armored forearms, reinforced greaves and worn leather boots. A practical long steel sword with a restrained engraved crossguard, separate from the body and attachable to a hand socket. Realistic grounded medieval craftsmanship, high-detail PBR materials with scratches, edge wear, dark steel, matte leather and textured cloth. Preserve the recognizable silhouette: dark armor + vivid red cape + long dark hair. Full body neutral T-pose, feet flat, arms clear of torso, clean game-ready topology, facing glTF +Z, no base, no text, no extra weapons, no shield unless separately requested."

**Approved concept constraints**
- Use the approved Kael concept sheet as the visual target, not a generic knight.
- No helmet; face and hair must remain visible and recognizable.
- Red cape/scarf is a primary silhouette feature and must be modeled as cloth geometry with a separate material.
- Keep sword as a separate skinned/attachable prop; do not fuse it into the hand mesh.
- Generate one hero asset only in this pass. Do not spend time or credits on other characters until Kael is reviewed.
- Deliver a rigged GLB with humanoid skeleton and at minimum idle, walk/run, attack, dodge and hit/death animation clips; if generation cannot provide all clips, deliver the rigged GLB and create the missing clips in Blender/Godot.
- Keep the hero within the existing 25k–35k triangle mobile target; provide 1K PBR textures and LODs.

### Marta, the Watcher
"Original female frontier captain of a ruined kingdom, capable athletic build, olive-green leather and practical mail, short weatherproof cloak, subtle brass insignia, alert face, functional boots and gloves, full body neutral T-pose, game-ready PBR, facing +Z, no weapon, no base, no text."

### Ivar, the Merchant
"Original middle-aged medieval merchant, sturdy build, layered brown travel coat, leather belt with pouches, weathered boots, short grey beard, expressive but grounded face, full body neutral T-pose, game-ready PBR, facing +Z, no props in hands, no base, no text."

### Bruno, the Blacksmith
"Original broad-shouldered blacksmith, muscular working build, soot-dark apron over charcoal work clothes, leather bracers, heavy boots, short beard, practical medieval silhouette, full body neutral T-pose, game-ready PBR, facing +Z, no hammer in hands, no base, no text."

### Lia, the Alchemist
"Original dark-fantasy alchemist woman, layered violet travel robes, hood down, leather utility belt with small empty vials, restrained amethyst accents, human realistic proportions, full body neutral T-pose, game-ready PBR, facing +Z, no base, no text."

### Valdris Guard
"Original city guard of a fallen medieval kingdom, blue-grey steel armor, dark navy surcoat, brass edging, closed practical helmet, kite shield and sword as separate props, full body neutral T-pose, game-ready PBR, facing +Z, no base, no text."

### Cultist of the Eclipse
"Original sinister human cultist, lean robed figure in layered deep-plum and black fabric, stitched ritual details, weathered leather, hood with visible face, staff as separate prop, full body neutral T-pose, game-ready PBR, facing +Z, no base, no text."

### Skeleton of Valdris
"Original ancient skeletal soldier, anatomically plausible bones, remnants of corroded dark mail and torn tabard, asymmetrical helmet, sword and shield separate props, full body neutral T-pose, game-ready PBR, facing +Z, no base, no text."

### Ash Wolf (quadruped)
"Original large ashland wolf predator, lean powerful quadruped anatomy, coarse charcoal fur clumps represented with optimized geometry and texture, ember-orange eyes, scarred muzzle, neutral standing quadruped pose with all four legs grounded, game-ready PBR, facing +Z, no base, no text."

### Crypt Spider
"Original dark-fantasy crypt spider, eight clearly separated articulated legs, low armored abdomen, segmented chitin shell with muted wine-red markings, readable silhouette, neutral symmetrical standing pose, optimized game-ready PBR, facing +Z, no base, no text."

### Blackstone Golem
"Original towering humanoid blackstone golem, massive asymmetrical rock plates, visible seams with restrained ember glow, broad shoulders and heavy forearms, clearly articulated legs, neutral T-pose, optimized game-ready PBR, facing +Z, no base, no text."

### Hungry Specter
"Original floating undead wraith, elongated humanoid silhouette, layered tattered cloth and spectral lower body, pale blue inner glow, readable head and arm shapes, neutral T-pose with separated arms, game-ready PBR with restrained transparency only where essential, facing +Z, no base, no text."

### Fallen Knight
"Original corrupted medieval knight, dark battered plate armor, broken horned helm, violet eclipse etching, heavy sword and shield as separate props, broad but agile silhouette, full body neutral T-pose, game-ready PBR, facing +Z, no base, no text."

### Eclipse Bat
"Original large hostile fantasy bat, anatomically clear quadruped-like flying mammal with two wings, leathery membrane, dark plum fur, amber eyes, wings spread in neutral rigging pose, game-ready PBR, facing +Z, no base, no text."

### Malachar, the Devourer
"Original imposing eclipse demon king, towering humanoid boss, layered obsidian plate armor, broken crown and swept-back horns, restrained molten-orange fissures, heavy dark cape and separate greatsword, unmistakable three-phase boss silhouette, full body neutral T-pose, high-quality game-ready PBR, optimized topology, facing +Z, no base, no text."

## Generation and validation sequence

1. Generate hero and one humanoid test asset first.
2. Review silhouette and material quality before spending credits on the full roster.
3. Generate textured GLB; use Meshy Rigging v2 for humanoids and quadrupeds where suitable.
4. Import GLB into Blender/Godot, verify +Z forward and meter scale, fix origin and foot placement.
5. Remesh/decimate, bake normal/roughness/AO, create LODs, atlas repeated materials.
6. Test on Android before approving the remaining creature roster.
7. Keep source exports in `godot/assets/source/`; runtime-optimized files in `godot/assets/runtime/`.

API keys must stay in a local environment variable or a protected CI secret. Never put them in the Godot client, repository files, or commit history.
