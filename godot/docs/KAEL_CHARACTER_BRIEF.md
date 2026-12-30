# Kael | approved hero character brief

Status: visual direction approved by the project owner on 2026-12-30.
Scope: protagonist only. Do not start other character assets in this pass.

## Visual target

Use the approved concept sheet shown in the project conversation as the target:
- Adult athletic male warrior, shoulder-length messy dark hair and short rugged beard.
- Unhelmeted, angular weathered face and focused expression.
- Layered near-black steel armor over dark leather and charcoal cloth.
- Engraved aged-bronze details and a round ornate chest clasp.
- Deep crimson/burgundy scarf-cloak, torn and frayed, draped over the shoulders and trailing behind.
- Practical steel longsword with a restrained ornate crossguard.
- Worn gloves, segmented bracers, reinforced greaves and leather boots.

The signature silhouette is dark armor, long dark hair and a strong red cape. Keep the design grounded and readable in the third-person camera. Avoid oversized fantasy spikes, glowing neon, a helmet, bright gold full armor or a clean pristine cape.

## Production target

- Engine: Godot 4.4.
- Interchange: GLB/glTF 2.0.
- Humanoid rig with retargetable skeleton.
- Required animation clips: idle, walk, run, light attack, dodge, hit reaction and death.
- Sword must be a separate prop attached to a hand socket.
- Cape should use a lightweight bone/secondary-motion setup suitable for mobile; avoid expensive cloth simulation at runtime.
- Target 25k–35k triangles for LOD0, with LOD1 around 45% and LOD2 around 15%.
- 1K PBR texture set; reuse material slots and avoid excessive draw calls.
- Origin at ground between feet, real-world scale in meters, facing +Z.
- Export a neutral T-pose source and a rigged runtime GLB.

## Integration checklist

1. Generate/model Kael only, using the approved visual target.
2. Inspect face, silhouette, armor materials and cape before rigging approval.
3. Validate skeleton, scale, forward axis, pivots, UVs, normals and material slots.
4. Import GLB into Godot and replace only the current player visual placeholder. Preserve the existing player controller, collision, camera and gameplay nodes.
5. Map animation clips to the current player state machine/controller without changing combat input behavior.
6. Add sword socket attachment and test attack/dodge animation alignment.
7. Test mobile LOD and frame time before approving the asset.
8. Keep the source asset in `godot/assets/source/kael/` and optimized runtime asset in `godot/assets/runtime/characters/`.

## Current limitation

The concept image is a 2D art reference, not a mesh. This brief locks the design and reduces rework, but the actual GLB still needs to be generated or modeled, rigged, imported and tested. Do not claim the 3D character is complete until the runtime GLB is present and verified in Godot.
