# MUSE HANDOFF | Shadow of Sivion
## Missão de continuidade, auditoria, correção e finalização

**Repositório:** https://github.com/Avelar18/shadow-of-sivion  
**Branch de trabalho autorizada:** `godot4-mobile-migration`  
**Branch protegida:** `main`  
**Data deste handoff:** 30/12/2026  
**Responsável pela execução:** Muse  
**Objetivo:** assumir o estado real do projeto, validar o que existe, corrigir o que estiver quebrado e conduzir o jogo até uma versão 1.0 estável, bonita e jogável.

> Este documento é o ponto de partida obrigatório. Não presuma que o projeto está pronto porque há uma página publicada ou workflows verdes. Leia o código e confirme cada item antes de alterar ou declarar concluído.

---

# 1. Regras inegociáveis do proprietário

1. Trabalhe exclusivamente na branch `godot4-mobile-migration`. Não faça commit, merge, rebase destrutivo ou push na `main` sem autorização explícita do proprietário.
2. Não apague, substitua ou descaracterize a versão original WebGL que está na raiz/branch principal. Preserve histórico, arquivos, saves e compatibilidade.
3. Antes de alterar qualquer coisa, leia a estrutura completa do repositório, os READMEs, cenas, scripts, recursos, workflows e histórico recente da branch.
4. Não faça grandes reescritas cegas. Faça mudanças incrementais, pequenas, revisáveis e com commits claros.
5. Não remova funcionalidades existentes para esconder bugs. Corrija a causa e mantenha compatibilidade.
6. Não invente resultados de testes. Diferencie sempre: implementado, compilado, testado automaticamente, testado no navegador, testado em aparelho físico.
7. Não declare um recurso pronto apenas porque o arquivo existe. Confirme que ele está conectado à cena, funciona no jogo e não quebra outros sistemas.
8. Não introduza assets protegidos de jogos comerciais. Toda arte, modelo, textura, áudio e interface devem ser originais ou devidamente licenciados.
9. Não coloque chaves, tokens, senhas ou credenciais no código, nos assets, nos logs ou no histórico Git.
10. Ao final de cada etapa, informe commits, arquivos alterados, testes executados, resultados, limitações e o próximo passo.
11. Preserve o idioma pt-BR nos textos do jogo.
12. Não gaste tempo/recursos criando outros personagens antes de finalizar e validar o protagonista Kael.

# 2. Estado atual conhecido

## 2.1 Duas implementações coexistem

A raiz do repositório ainda contém a implementação original WebGL/React/TypeScript. A migração Godot 4 está dentro da pasta `godot/` e nesta branch.

O README da raiz ainda descreve a arquitetura WebGL antiga. O `godot/README.md` descreve a migração. **Resolva e documente claramente qual build é a versão-alvo desta branch e qual pasta o GitHub Pages está efetivamente publicando.** Não presuma que o README raiz descreve a build Godot.

A versão original deve ser preservada. A missão atual é avançar a migração Godot 4 sem perder o legado.

## 2.2 Migração Godot

- Projeto Godot 4.4, renderer Mobile.
- Cenas principais conhecidas: `main.tscn`, `player.tscn`, `hud.tscn`.
- Scripts conhecidos: `main.gd`, `player_controller.gd`, `enemy_controller.gd`, `hud.gd`, `minimap.gd`, `mobile_joystick.gd`, `mobile_quality.gd`, `third_person_camera.gd`, `npc_controller.gd`, `legacy_save_importer.gd`, `loot_drop.gd`, `chest_controller.gd`.
- Sistemas implementados na base: movimentação relativa à câmera, câmera em terceira pessoa, combate/combo, esquiva, habilidade especial, poções, HP/mana, XP, ouro e níveis; mundo procedural inicial; famílias de inimigos e elites; chefe Malachar com fases; NPCs, diálogo e vendedor; minimapa; baús, loot, equipamentos e bônus; save nativo versionado e importador do save legado.
- Há smoke test para cenas/sistemas/save e workflow GitHub Actions para importação, parsing, teste headless e exportação Web.
- Estes itens são o estado reportado anteriormente. Revalide cada um no código e no runtime antes de considerá-los funcionais.

## 2.3 Orientação horizontal obrigatória

O jogo inteiro deve ser pensado para celular em **landscape/horizontal**. Isso inclui gameplay, câmera, HUD, menus, inventário, diálogos, lojas e telas de pausa.

Requisitos de layout:
- orientação horizontal como padrão obrigatório no Android;
- composição de câmera e mundo para widescreen;
- joystick de movimento grande à esquerda;
- botões grandes de ataque, especial, esquiva e poção à direita;
- orbes de vida e mana na parte inferior, sem ocupar o centro;
- minimapa e cartões de alvo/item nos cantos;
- notificações pequenas na borda esquerda, sem cobrir a ação;
- centro da tela livre para combate e exploração;
- menus e inventário com painéis adaptados à proporção horizontal;
- áreas seguras para recortes, barras do sistema e diferentes proporções de tela;
- suporte responsivo para celulares e tablets.

Configuração e HUD já receberam alterações para landscape, mas ainda não houve confirmação de teste em aparelho Android real. Não trate a orientação como validada até testar em dispositivos ou emuladores com diferentes proporções.

## 2.4 Publicação e CI

- Existe workflow `.github/workflows/godot-validation.yml` que tenta importar recursos, analisar scripts, rodar smoke test, exportar Web e publicar Pages em push para a branch de migração.
- O workflow de deploy já apresentou falha de permissão/configuração do ambiente `github-pages`; o proprietário ajustou a configuração de branch e uma nova tentativa foi reportada como concluída com sucesso.
- Preview informado: https://avelar18.github.io/shadow-of-sivion/
- Execução anteriormente acompanhada: https://github.com/Avelar18/shadow-of-sivion/actions/runs/52881255483
- O artefato Web dessa execução foi baixado e continha HTML, JavaScript, WebAssembly, PCK e arquivos auxiliares. Isso confirma que havia um pacote exportado, mas **não confirma que o jogo abre, chega ao menu ou permite jogar**.
- O teste interativo no navegador não foi concluído pelo assistente anterior. Também não há teste confirmado em aparelho Android físico, APK/AAB validado ou medição de FPS real.
- Ao assumir, consulte o estado atual dos workflows, artifacts e deploy. Os números acima são referências históricas, não garantias do estado atual.

## 2.5 Kael: personagem prioritário

O proprietário aprovou o conceito visual do Kael em 30/12/2026 e autorizou iniciar sua produção.

Direção visual aprovada:
- guerreiro adulto, atlético, aparência marcada e realista;
- cabelo escuro comprido e barba curta;
- rosto visível, sem capacete;
- armadura de aço escuro/preto em camadas, couro e tecido carvão;
- detalhes em bronze envelhecido/dourado discreto;
- capa/cachecol vermelho escuro ou bordô, rasgado e desgastado, parte essencial da silhueta;
- espada longa de aço como objeto separado, acoplável à mão;
- fantasia sombria realista, sem neon, sem exagero de espinhos ou aparência genérica.

Arquivos de referência:
- `godot/docs/KAEL_CHARACTER_BRIEF.md`
- `godot/docs/KAEL_3D_PRODUCTION.md`
- `godot/docs/MESHY_ASSET_MANIFEST.md`
- gerador inicial: `godot/tools/kael_blockout_generator.py`
- workflow: `.github/workflows/kael-blockout.yml`

**Estado real conhecido:** foi criado um gerador procedural Blender e um GLB de blockout inicial. O workflow de blockout já teve execuções reportadas como bem-sucedidas. O modelo é apenas um blockout, não o personagem final. Ainda faltam escultura/detalhe, retopologia, UVs, texturas PBR, pesos de rig, animações, LODs, integração na cena e validação mobile.

Metas técnicas documentadas:
- GLB/glTF 2.0;
- escala em metros, origem no chão, frente +Z;
- LOD0 de aproximadamente 25k–35k triângulos;
- texturas PBR 1K;
- LOD1 e LOD2;
- rig humanoide;
- animações idle, walk, run, light attack, dodge, hit e death;
- espada separada e anexada a socket da mão;
- capa com deformação leve por bones/secondary motion, sem simulação de tecido pesada em runtime.

Preserve controller, colisões, câmera, nós de gameplay e estados do jogador. Substitua apenas o visual placeholder do personagem quando o modelo final estiver pronto.

---

# 3. O que precisa ser feito: plano de execução obrigatório

## Fase 0 | Assumir e mapear o projeto

- [ ] Confirmar branch atual e working tree limpo.
- [ ] Ler a árvore inteira do repositório, os dois READMEs, todos os workflows e os arquivos Godot.
- [ ] Identificar a cena principal e o fluxo real de inicialização.
- [ ] Identificar duplicações, scripts não utilizados, placeholders e funcionalidades incompletas.
- [ ] Confirmar qual pasta o GitHub Pages publica e se o link aponta para a build Godot ou para a implementação antiga.
- [ ] Criar mapa de arquitetura e inventário de sistemas.
- [ ] Criar lista de bugs com severidade: bloqueador, crítico, alto, médio e baixo.
- [ ] Registrar baseline de testes e limitações do ambiente.

**Entrega:** relatório de auditoria técnica com caminhos de arquivos e evidências. Não alterar arquitetura antes de compreender o fluxo atual.

## Fase 1 | Fazer o jogo abrir e jogar de ponta a ponta

- [ ] Executar importação Godot 4.4 sem erros.
- [ ] Corrigir todos os erros de parser, warnings críticos e recursos ausentes.
- [ ] Iniciar a cena principal em modo headless e, quando possível, com renderização.
- [ ] Confirmar tela inicial/menu e fluxo até gameplay.
- [ ] Confirmar spawn do jogador, câmera, cenário, colisões e controles.
- [ ] Testar movimentação, corrida, câmera, ataque, combo, esquiva, especial e poção.
- [ ] Testar inimigos, dano, morte, loot e coleta.
- [ ] Testar NPCs, diálogos, vendedor e interações.
- [ ] Testar baús, equipamentos, atributos e progressão.
- [ ] Testar chefe e transições de fase.
- [ ] Testar salvar, sair, reiniciar e carregar.
- [ ] Corrigir travamentos, softlocks, colisões erradas, câmera atravessando geometria e controles sem resposta.
- [ ] Não considerar concluído sem evidência de teste real do fluxo principal.

**Entrega:** build funcional e relatório de testes reproduzíveis.

## Fase 2 | Corrigir arquitetura e qualidade do código

- [ ] Separar responsabilidades entre gameplay, UI, mundo, save e dados.
- [ ] Evitar referências frágeis a nós e caminhos hardcoded sem validação.
- [ ] Verificar sinais duplicados, conexões ausentes, timers, processos e nós órfãos.
- [ ] Verificar memory leaks, instâncias não liberadas e geração procedural excessiva.
- [ ] Validar tipagem, nomenclatura, tratamento de erros e consistência dos recursos.
- [ ] Verificar segurança de dados e integridade do save.
- [ ] Implementar migração de versão do save se o formato mudar.
- [ ] Manter o save legado `shadow-of-sivion-save` importável e nunca apagar o save do jogador sem confirmação.
- [ ] Adicionar testes automatizados para bugs corrigidos.

**Entrega:** código sustentável, sem regressões, com testes.

## Fase 3 | Finalizar Kael

- [ ] Revisar o blockout gerado e compará-lo com o conceito aprovado.
- [ ] Melhorar anatomia, rosto, cabelo, barba, mãos, botas e proporções.
- [ ] Criar armadura em camadas com materiais diferenciados e desgaste coerente.
- [ ] Criar capa bordô com geometria e deformação leve.
- [ ] Manter espada separada e acoplável ao socket.
- [ ] Fazer retopologia, UVs, normais e texturas PBR 1K.
- [ ] Criar rig humanoide com pesos de pele corretos.
- [ ] Criar e testar idle, walk, run, attack, dodge, hit e death.
- [ ] Criar LODs.
- [ ] Importar no Godot e configurar materiais.
- [ ] Integrar apenas o visual, sem quebrar controller, câmera, colisões ou gameplay.
- [ ] Testar alinhamento de pés, mãos, espada, ataques e esquiva.
- [ ] Validar desempenho no perfil mobile.

**Entrega:** Kael final dentro do jogo, não apenas um GLB no diretório de origem.

## Fase 4 | Melhorar direção de arte e mundo

Referência de qualidade: ARPG dark fantasy de alto nível, com leitura visual e combate inspirados em Path of Exile, mas identidade e assets originais. Não copiar conteúdo comercial.

- [ ] Melhorar terreno, caminhos, ruínas, cidade, floresta e arena.
- [ ] Dar escala e profundidade ao mundo; evitar áreas vazias ou corredores apertados.
- [ ] Melhorar edifícios, props, vegetação e pontos de interesse.
- [ ] Melhorar iluminação, sombras, materiais, reflexos e atmosfera sem deixar a imagem lavada.
- [ ] Usar pós-processamento moderado, adequado ao renderer Mobile.
- [ ] Melhorar partículas de magia, impacto, poeira, fogo e efeitos de habilidade.
- [ ] Melhorar VFX de dano, telegraph e fases do chefe.
- [ ] Melhorar animações, transições e feedback visual.
- [ ] Manter a silhueta do jogador e os inimigos sempre legíveis.
- [ ] Evitar film grain, ruído, bloom excessivo, névoa opaca e efeitos que escondam a ação.
- [ ] Implementar qualidade escalável por perfil de dispositivo.

**Entrega:** comparação antes/depois com capturas reais do jogo e perfil de desempenho.

## Fase 5 | Melhorar gameplay e progressão

- [ ] Refinar sensação de movimento, aceleração, desaceleração e controle de câmera.
- [ ] Tornar combate responsivo, com hit feedback, cancelamentos intencionais e janelas claras.
- [ ] Melhorar IA dos inimigos: percepção, perseguição, ataque, recuo, retorno e navegação.
- [ ] Garantir que inimigos não ataquem através de paredes nem fiquem presos no cenário.
- [ ] Manter grupos de inimigos controlados e posicionados estrategicamente.
- [ ] Balancear vida, dano, mana, cooldowns, poções, XP, ouro e raridades.
- [ ] Dar utilidade clara a armas, armaduras e bônus.
- [ ] Completar inventário/equipamentos com interface funcional.
- [ ] Completar missões, objetivos, diálogos e recompensas.
- [ ] Completar lojas/mercadores e feedback de compra.
- [ ] Fazer o chefe Malachar ter fases justas, telegráficos claros e padrões distinguíveis.
- [ ] Garantir que o jogador entende objetivos e próximos passos sem poluir o centro da tela.
- [ ] Testar todo o loop: explorar → lutar → obter loot → equipar → evoluir → avançar.

**Entrega:** gameplay completo, equilibrado e testado de ponta a ponta.

## Fase 6 | HUD, menus e mobile horizontal

- [ ] Conferir orientação landscape no preset Android e no runtime.
- [ ] Testar proporções 16:9, 19.5:9, 20:9 e tablets.
- [ ] Ajustar safe areas e recortes.
- [ ] Garantir joystick esquerdo e botões de combate à direita, com áreas de toque grandes.
- [ ] Garantir orbes de vida/mana na parte inferior e minimapa/cartões nos cantos.
- [ ] Manter centro livre e avisos discretos na borda esquerda.
- [ ] Criar telas de inventário, equipamentos, missões, mapa, pausa e configurações adaptadas ao landscape.
- [ ] Garantir escala de texto legível e contraste acessível.
- [ ] Testar multitouch: mover e atacar simultaneamente, girar câmera e esquivar, usar botões sem perder input.
- [ ] Testar mudança de foco, pausa/resume e rotação inesperada do aparelho.
- [ ] Não permitir que o sistema mude para portrait.

**Entrega:** interface mobile landscape consistente e comprovada em emulador/aparelho.

## Fase 7 | Performance e compatibilidade

- [ ] Medir FPS, frame time, memória e tempo de carregamento.
- [ ] Testar dispositivo Android intermediário e de entrada, além de aparelho mais forte.
- [ ] Otimizar draw calls, materiais, luzes, sombras, partículas e geometria.
- [ ] Usar LODs e culling apropriados.
- [ ] Evitar alocação de recursos e geração de meshes em cada frame.
- [ ] Otimizar carregamento de cenas e assets.
- [ ] Testar Web export em navegadores Chromium e Firefox, se suportados pelo build.
- [ ] Testar toque, teclado e mouse.
- [ ] Gerar APK de debug e validar instalação e inicialização.
- [ ] Gerar build de release somente após configurar assinatura com segredos protegidos; nunca commitar keystore ou senhas.

**Entrega:** tabela de desempenho, dispositivos testados e limitações conhecidas.

## Fase 8 | Publicação e versão 1.0

- [ ] Confirmar pipeline CI do zero em commit limpo.
- [ ] Confirmar exportação Web e Android.
- [ ] Confirmar GitHub Pages publicando a pasta correta.
- [ ] Testar URL pública em navegador real.
- [ ] Criar checklist de regressão.
- [ ] Revisar licenças de assets e créditos.
- [ ] Atualizar README raiz e `godot/README.md` para explicar claramente versão original e migração.
- [ ] Documentar controles, requisitos, instalação, limitações e changelog.
- [ ] Criar tag de versão apenas quando todos os critérios de aceite passarem.
- [ ] Não fazer merge para `main` sem autorização expressa do proprietário.

**Entrega:** candidato a versão 1.0, builds reproduzíveis, notas de versão e relatório final.

---

# 4. Direção visual e referências de experiência

O jogo deve parecer um RPG de ação dark fantasy em terceira pessoa, com leitura visual limpa e sensação de peso no combate.

Prioridades:
- câmera próxima o suficiente para valorizar Kael e seus movimentos, sem perder visão do campo;
- mundo amplo, com ruas e espaços de combate que permitam esquiva e leitura de inimigos;
- iluminação dramática, mas sem esconder objetos ou lavar as cores;
- aço escuro, couro, bronze envelhecido e vermelho bordô como identidade visual do protagonista;
- interface elegante e funcional, com centro livre;
- combate com impacto, animações e VFX que comuniquem dano e perigo;
- performance mobile como requisito de design desde o início, não como otimização tardia.

Não transformar o jogo em isométrico. A câmera deve continuar em terceira pessoa, atrás do personagem, com controle orbital.

# 5. Critérios objetivos de aceite

A versão só pode ser considerada pronta quando:

1. Projeto importa e abre sem erros críticos.
2. Cena principal inicia sem crash.
3. Menu → gameplay → combate → loot → progressão → save/load funciona.
4. Todas as ações essenciais respondem corretamente a toque.
5. Orientação permanece horizontal em Android.
6. HUD e menus cabem em diferentes proporções sem cobrir o centro.
7. Kael final está integrado, animado e sem quebrar o controlador.
8. Inimigos, NPCs, baús, lojas, missões e chefe funcionam no loop completo.
9. Save antigo é preservado/importável e save novo persiste corretamente.
10. Web build publicada foi aberta e testada em navegador real.
11. Android build foi instalada e testada em dispositivo/emulador.
12. Não há bugs bloqueadores ou críticos conhecidos.
13. Performance e limitações foram medidas e documentadas.
14. CI passou a partir do commit candidato.
15. O proprietário recebeu links para build, commits, evidências e relatório.

Se algum item não puder ser testado por falta de hardware, ferramenta ou acesso, marque **NÃO TESTADO**, explique o motivo e proponha um método de validação. Não marque como concluído.

# 6. Como trabalhar e reportar ao proprietário

Trabalhe em ciclos curtos:

1. Inspecione uma área.
2. Explique o problema com caminho/linha e impacto.
3. Implemente uma correção delimitada.
4. Rode os testes pertinentes.
5. Revise o diff para evitar alterações não relacionadas.
6. Faça commit na branch autorizada.
7. Verifique o workflow e o artefato resultante.
8. Atualize o checklist deste documento com status real.

Formato de relatório por ciclo:

- **Etapa:** nome.
- **Estado:** concluída / parcial / bloqueada.
- **Problemas encontrados:** lista objetiva.
- **Correções:** arquivos e resumo.
- **Commit:** SHA e link.
- **Testes:** comando, ambiente e resultado.
- **Evidências:** logs, screenshots, vídeo ou artifact.
- **Pendências:** o que ainda falta.
- **Próxima ação:** uma tarefa concreta.

Nunca use “pronto”, “100%”, “testado” ou “publicado” sem evidência correspondente.

# 7. Primeira tarefa do Muse

Comece pela **Fase 0 e Fase 1**, não por novos recursos.

Primeiro, faça a leitura integral e produza:
1. mapa real da arquitetura e do fluxo de inicialização;
2. comparação entre a versão WebGL original e a migração Godot;
3. confirmação de qual versão está publicada no GitHub Pages;
4. lista priorizada de erros reais, com evidências;
5. plano de correção ordenado por dependência e risco.

Depois, corrija os bloqueadores que impedem abrir e jogar. Rode os testes, publique a branch de migração e confirme o resultado. Em seguida, avance para Kael e para as demais fases.

**Não pare na auditoria.** Depois de apresentar o diagnóstico, execute as correções aprovadas e continue até cumprir os critérios de aceite, mantendo o proprietário informado e sem tocar na `main`.

---

## Links úteis

- Repositório: https://github.com/Avelar18/shadow-of-sivion
- Branch de migração: https://github.com/Avelar18/shadow-of-sivion/tree/godot4-mobile-migration
- Pasta Godot: https://github.com/Avelar18/shadow-of-sivion/tree/godot4-mobile-migration/godot
- Briefing Kael: https://github.com/Avelar18/shadow-of-sivion/blob/godot4-mobile-migration/godot/docs/KAEL_CHARACTER_BRIEF.md
- Produção 3D Kael: https://github.com/Avelar18/shadow-of-sivion/blob/godot4-mobile-migration/godot/docs/KAEL_3D_PRODUCTION.md
- Manifesto de assets: https://github.com/Avelar18/shadow-of-sivion/blob/godot4-mobile-migration/godot/docs/MESHY_ASSET_MANIFEST.md
- Preview informado: https://avelar18.github.io/shadow-of-sivion/
- Actions: https://github.com/Avelar18/shadow-of-sivion/actions

**Mensagem final ao Muse:** assuma a continuidade com responsabilidade técnica. O proprietário quer um jogo realmente jogável, visualmente forte, em terceira pessoa e horizontal no celular. Preserve o que funciona, prove o que testar e transforme as pendências em entregas concretas.
