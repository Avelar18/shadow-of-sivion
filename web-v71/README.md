# Shadow of Sivion — Versão 71 (web)

Código-fonte web da v71 (31/12/2026): pacote Blender do Luiz
(`sivion_blender_assets`) substituindo todos os GLBs e corrigindo as texturas.

- Kael = `the_cartoon_knight.glb` (rig de 71 ossos, braços abaixados da pose
  de repouso, espelhado, ossos colapsados nos 17 do `src/game/rig.ts`).
- NPCs/mobs/mini-boss/boss/cenário dos outros 17 GLBs em `sivion_pack.bin`
  (hierarquia assada, virados p/ +Z, cor sRGB corrigida, UV de projeção).
- Texturas PNG do zip amostradas no shader: cobble albedo+bump (avenida,
  praça e chão GLB), pedra (paredes), ardósia (telhados) — sRGB→linear,
  tile de 3,2 m, REPEAT + mipmap + anisotropia, bump como relevo.
- HUD do kit do Luiz e concept × jogo lado a lado mantidos.
- Sem GLB no zip (seguem procedurais): aranha, espectro, morcego, Marta,
  taberneiro e moradores.

## Binários (não sobem pelo conector GitHub — snapshot é só UTF-8)

Ficam no Space `cinzas-de-valdris-3a-pessoa`, em `client/src/assets/`.
SHA-256 p/ conferência:

```
b21a8055a939856abdd4dc2bacd33b5f8bd91201f5c089bdab1015d9d9336115  assets/models/kael.bin
0088ccfa63ac19d12f46f518db8a7c102b1f675e985a71964bb69243c62efa02  assets/models/kael.jpg
01b9d4b94ee088953b0ae25548256938fc1b09fdf571b05ee8c863c328d69679  assets/models/sivion_pack.bin
57c5aad01d44434f5aa05671aa8211cf9c7f041ed30cb170522ff0b62b02996b  assets/textures/cobble_albedo.png
a58c30f998d3e1aaa1777897d19ecedcf5bea6405c2b5457c2925f42043b7c3c  assets/textures/cobble_bump.png
44d6ba48d32d38274bf0e187a9746341b95f61cb056b5fdb009d022462efd68c  assets/textures/roof_slate_albedo.png
9990f360103ef327c9ed747aeed4fd1594585d48e9a4b1efc7c63de155487735  assets/textures/stone_wall_albedo.png
32cca4497fe02112cbf71cebb3d49583f54454c0f47e2254195900c47b  assets/concept.jpg
603fbf38c4f3b6fc6303788025a640ffac4d95fce322aece48061338c51d0564  assets/hud/kael_portrait.jpg
```

Ícones SVG do HUD kit: `assets/hud/icons/*.svg` (9 arquivos do kit do Luiz).

## Pages

O GitHub Pages deste repo publica o export Godot (`godot/**`, workflow
"Godot validation and web preview"). Este snapshot web não altera o Pages.
