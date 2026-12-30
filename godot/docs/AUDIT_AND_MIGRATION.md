# Auditoria e plano de migração

## Achados no código WebGL atual

1. HUD não cumpre integralmente o layout solicitado: barra de XP separada dos orbes, avisos acumuláveis, alvo e loot não coexistem, barra superior e interação central.
2. O renderer WebGL2 é um motor próprio com shaders extensos, sem ciclo de vida de contexto robusto nem recuperação explícita após perda de contexto.
3. O anti-oclusão só encurta o braço da câmera por colisores circulares; não faz fade de árvores/casas.
4. Materiais procedurais simulam relevo e rugosidade no shader; não há pipeline completo de mapas PBR importados.
5. Céu é gradiente procedural, reflexo da água é aproximação do ambiente e AO é principalmente uma sombra circular de contato.
6. Culling é baseado em distância para atores, mas o mundo estático agregado é enviado em lote; não há LOD/occlusion culling granular.
7. A adaptação de qualidade usa FPS médio e altera resolução, detalhe e sombras, mas não regula densidade de NPCs, partículas, luzes, transparências e distância de desenho.
8. A persistência usa localStorage e mascara falhas de escrita; o carregamento aceita JSON sem validação de esquema completa.
9. A simulação percorre inimigos repetidamente para separação, contagem de atacantes e seleção de alvo. Deve migrar para grupos espaciais/áreas de percepção.
10. A versão atual tem uma base narrativa e de gameplay valiosa que deve ser tratada como fonte da verdade durante a migração.

## Estratégia

- Manter raiz e branch main intactas.
- Construir Godot em `godot/` na branch `godot4-mobile-migration`.
- Migrar primeiro o contrato de save e o fluxo de início/continuar.
- Migrar mundo e navegação; depois personagem/câmera e HUD.
- Migrar combate, inimigos, elites, chefe, NPCs, missões, loot, inventário e lojas.
- Substituir placeholders por GLBs Meshy revisados, retopologizados, rigados e com LOD.
- Adicionar testes automatizados de save, transições de cena e regressão de combate.
- Testar Android em perfis baixo/médio/alto e registrar FPS, memória, temperatura e tempo de carregamento.

## Metas de performance a validar em aparelho

- 30 FPS estáveis como piso em Android de entrada.
- 45–60 FPS em aparelhos intermediários/altos.
- Evitar alocação de arrays/recursos em cada frame.
- Instancing para vegetação e props repetidos.
- LOD por distância, frustum culling e limite de inimigos ativos.
- Resolução dinâmica com histerese para evitar oscilação de qualidade.
- Texturas comprimidas, atlas, materiais compartilhados e limite de transparências.

## Meshy

A geração de personagens deve partir de referência visual consistente e prompts por personagem. Humanoides precisam de pose T/A para rigging; quadrúpedes usam pipeline próprio. Gerar GLB texturizado, validar orientação/escala, reduzir polígonos, criar LODs e revisar pesos de skinning antes de importar. Não armazenar chave de API no jogo, no Git ou em arquivos versionados.
