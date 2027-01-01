# Shadow of Sivion — auditoria técnica inicial

Branch: `qa/visual-gameplay-3d`
Base: `main`
Escopo: leitura estática do código-fonte, sem alegar execução de build ou teste em aparelho.

## Diagnóstico confirmado

1. **Tecnologia atual:** o projeto publicado é um jogo TypeScript + React com motor WebGL2 próprio. Não há projeto Unity/C# nesta árvore. O README documenta build Bun e GitHub Pages. A migração para Unity ainda não está materializada neste repositório.
2. **Distribuição:** o GitHub Pages serve `assets/main.js` e `assets/main.css`, gerados a partir de `src/`. Alterações apenas em `src/` não chegam ao jogo publicado até executar `bun run build` e versionar os artefatos.
3. **Ciclo de vida de input:** listeners de canvas e window eram instalados sem remoção no `destroy()`. Isso pode acumular handlers quando o jogo é desmontado e recriado. Corrigido nesta branch com `AbortController`, e o áudio é encerrado no teardown.
4. **Zoom por pinça:** a divisão pela distância entre os dedos podia receber distância zero em eventos degenerados. Adicionado limite mínimo ao denominador.
5. **Transparência WebGL:** os elementos transparentes eram desenhados na ordem de inserção. Isso pode produzir composição visual incorreta em água, feixes, efeitos e fantasmas. Adicionada ordenação back-to-front por distância da câmera.

## Pontos que precisam de validação em runtime

- Reproduzir entrada/saída da tela, pause/resume e remontagem do componente; verificar se nenhum input antigo continua ativo.
- Testar pinça com dedos cruzando, aproximando-se muito e cancelando o gesto.
- Validar ordenação de água, partículas, feixes, telegraphs e efeitos sobrepostos em cenas reais.
- Confirmar FPS, temperatura e consumo em Android de entrada, intermediário e topo.
- Verificar recuperação de contexto WebGL após alternar de app ou bloquear/desbloquear o aparelho.
- Fazer build limpo com Bun e conferir console, carregamento e salvamento antes de publicar.

## Melhorias propostas

### Gráfico
- Melhorar leitura de materiais por região: metal, couro, tecido, pedra, madeira e superfícies úmidas com resposta de luz coerente.
- Refinar sombras e reduzir acne/peter-panning; manter qualidade adaptativa e orçamento térmico mobile.
- Melhorar céu, iluminação ambiente, contraste e distância de visão sem aplicar granulado nem névoa lavada.
- Adicionar LOD e instancing/batching para vegetação e props repetidos, reduzindo draw calls.
- Melhorar água e efeitos transparentes com ordenação, limites de partículas e controle de overdraw.

### Jogabilidade
- Validar hitboxes e alcance real dos três golpes, esquiva, telegraphs e cancelamento de animação.
- Ajustar lock-on/alvo, resposta de câmera, aceleração do joystick e assistência de mira para toque.
- Testar colisões de jogador, inimigos, cenário e câmera nas bordas e em passagens estreitas.
- Revisar IA de inimigos/guardas, navegação e estados para evitar travamentos e perseguição impossível.
- Criar testes automatizados para fórmulas de dano, cooldowns, loot, save e progressão.

### Modelos 3D
- Os personagens e criaturas são montados proceduralmente por peças geométricas no código. Isso dá controle e baixo custo, mas limita silhueta, anatomia, deformação e riqueza de superfícies.
- Evoluir primeiro Kael: malha de corpo mais orgânica, proporções consistentes, mãos/rosto/armadura/capa com volumes separados e materiais dedicados.
- Adotar rig esquelético com animações de locomoção, combate, esquiva, dano e idle; preservar hitboxes alinhadas ao rig.
- Preparar pipeline para modelos glTF/GLB originais, com LODs, texturas PBR e fallback procedural mobile.
- Não reutilizar modelos, texturas ou áudio extraídos de jogos comerciais.

## Estado desta branch

Foram aplicadas correções pequenas e localizadas em `src/game/game.ts` e `src/game/gl.ts`. Ainda não foi executado `bun run build`, nem teste visual em navegador/aparelho; portanto, esta branch não deve ser considerada pronta para merge ou publicação até essas verificações e a atualização de `assets/`.
