# Shadow of Sivion

RPG de fantasia sombria em terceira pessoa. A página publicada atualmente carrega uma build **Unity WebGL**.

## Jogar

GitHub Pages: https://avelar18.github.io/shadow-of-sivion/

O arquivo `index.html` inicializa a build Unity localizada em `Build/`:
- `WebGLBuild.loader.js`
- `WebGLBuild.framework.js`
- `WebGLBuild.wasm.gz.b64.part*`
- `WebGLBuild.data.gz.b64.part*`

Os arquivos grandes de WASM e DATA são armazenados em partes Base64 comprimidas com gzip e remontados pelo navegador. É necessário um navegador moderno com WebGL 2, WebAssembly, `DecompressionStream` e suporte a gzip.

## Estado real do repositório

**Importante:** o projeto Unity editável (cenas, scripts C#, prefabs, materiais, modelos e configurações) não está presente nesta árvore. Só está versionada a build WebGL exportada. Portanto, não é possível alterar com segurança os modelos 3D, animações, física, IA ou gameplay internos da Unity apenas editando os arquivos da build.

Também existe uma implementação anterior em `src/` (React + TypeScript + motor WebGL2 próprio), junto com `assets/main.js` e `assets/main.css`. Ela não é carregada pelo `index.html` atual. O comando `bun run build` recompila essa implementação anterior e **não** recompila a build Unity que o site publica.

Não confundir:
- `Build/`: build Unity atualmente carregada pelo site.
- `src/` e `assets/`: implementação web anterior, não ligada ao ponto de entrada atual.
- `docs/`: auditorias e plano de trabalho.

## Para continuar o desenvolvimento Unity

É necessário adicionar ao repositório o projeto Unity editável (ou fornecer um ZIP/exportação do projeto), incluindo pelo menos `Assets/`, `Packages/manifest.json` e `ProjectSettings/`. A partir daí será possível corrigir scripts, cenas, rig, animações, colisões, materiais, iluminação e gerar uma nova build WebGL.

Não editar manualmente os binários WASM/DATA esperando alterar o jogo. Não substituir `Build/` por uma build feita a partir de `src/`.

## Cuidados para publicação

1. Preservar os nomes dos arquivos e todas as partes `.partN` referenciadas em `index.html`.
2. Atualizar os parâmetros de cache/versionamento (`?v=`) quando publicar uma build nova.
3. Testar carregamento, controles por toque, orientação horizontal, pausa/retorno ao app e desempenho em Android.
4. Não publicar até validar uma build limpa em navegador real.
5. Usar somente modelos, texturas e áudio originais ou devidamente licenciados.
