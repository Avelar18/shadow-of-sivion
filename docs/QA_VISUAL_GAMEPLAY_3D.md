# Shadow of Sivion — auditoria técnica e plano de correção

Branch: `qa/visual-gameplay-3d`

## Descoberta crítica sobre a arquitetura

A auditoria inicial foi corrigida após inspecionar a árvore completa do repositório:

- O `index.html` é o ponto de entrada servido pelo GitHub Pages.
- Ele carrega `Build/WebGLBuild.loader.js`, `WebGLBuild.framework.js` e partes comprimidas do WASM/DATA. Essa é a build **Unity WebGL ativa**.
- O projeto Unity editável (cenas, scripts C#, prefabs, modelos, materiais e configurações) não está versionado nesta árvore.
- `src/` contém uma implementação anterior em React/TypeScript com motor WebGL2 próprio. `assets/main.js` e `assets/main.css` pertencem a essa implementação anterior. O `index.html` atual não os carrega.
- `bun run build` só recompila a implementação TypeScript anterior. Não recompila a build Unity em `Build/`.

Consequência: não é seguro afirmar que alterações em `src/game/game.ts` ou `src/game/gl.ts` corrigem o jogo Unity publicado. As pequenas correções feitas nesses arquivos permanecem isoladas nesta branch, mas não mudam a build ativa.

## Correções feitas nesta branch

1. Em `src/game/game.ts`: listeners de input agora podem ser removidos pelo `AbortController` no `destroy()`; o áudio é encerrado no teardown; distância de pinça protegida contra zero.
2. Em `src/game/gl.ts`: objetos transparentes da implementação antiga passam a ser ordenados do mais distante para o mais próximo antes da composição.
3. README reescrito para documentar corretamente o ponto de entrada Unity, a implementação web anterior e os limites de build.

Essas mudanças de código em `src/` são para a implementação antiga, não para a Unity WebGL ativa.

## O que falta para corrigir gráfico, gameplay e 3D da Unity

É necessário receber/versionar o projeto Unity editável, no mínimo:
- `Assets/` com cenas, scripts C#, prefabs, modelos, materiais, animações e texturas;
- `Packages/manifest.json` e, se necessário, `Packages/packages-lock.json`;
- `ProjectSettings/`.

Com esses arquivos será possível localizar e corrigir bugs reais, ajustar física/colisões, IA, controles, câmera, rig/animações, iluminação, materiais PBR, LOD e otimização mobile, e gerar uma nova build WebGL.

## Plano de validação da build

- Confirmar que todas as partes `.partN` listadas em `index.html` existem e são baixadas sem erro.
- Testar inicialização e carregamento em Android Chrome e desktop.
- Verificar orientação horizontal, safe areas, controles de toque e redimensionamento.
- Medir FPS, memória e temperatura em aparelhos de entrada/intermediários.
- Testar pausa, retorno após trocar de aplicativo, perda/restauração de contexto WebGL e salvamento.
- Só substituir `Build/` depois de uma exportação Unity limpa e testes de regressão.

## Regra de segurança

Não editar WASM/DATA manualmente nem substituir a build Unity por `assets/main.js`. Não declarar correções de gameplay ou 3D concluídas sem acesso aos arquivos fonte Unity e sem executar a build.
