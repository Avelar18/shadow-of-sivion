# Kael 3D production

Status: **in progress - first procedural blockout pass**.

## Approved direction
Use the approved concept and KAEL_CHARACTER_BRIEF.md as the source of truth:
- unhelmeted adult warrior, long dark hair and short beard;
- layered near-black steel, charcoal leather and aged-bronze details;
- torn deep-crimson shoulder cape;
- separate practical longsword.

## First pass generator
tools/kael_blockout_generator.py is a Blender background script that builds a proportion/material blockout and exports:
assets/source/kael/kael_blockout.glb

Run from repository root:
```bash
blender --background --python godot/tools/kael_blockout_generator.py
```

## Quality gates
The generated asset is a **blockout**, not the final hero character. It establishes scale, silhouette, palette, separate cape/sword props and a starter humanoid armature. Before runtime approval it still needs:
1. sculpted face, hair clumps and anatomically convincing hands/feet;
2. clean retopology within 25k-35k triangles, UV unwrap and 1K PBR textures;
3. proper skin weights, cape bone deformation and animation clips (idle, walk, run, attack, dodge, hit, death);
4. LOD1/LOD2 and Godot import validation;
5. replacement of only the VisualRoot placeholder, preserving player controller, collision and camera.

Do not label the GLB final or production-ready until these gates pass. Keep Kael as the only character asset in this production pass.


## Automated build
The repository workflow `.github/workflows/kael-blockout.yml` installs Blender, runs the generator and publishes the resulting GLB as the `kael-3d-blockout-glb` Actions artifact. This artifact is a reviewable first-pass blockout, not the final rigged hero.
