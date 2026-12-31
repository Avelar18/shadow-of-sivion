# Shadow of Sivion · migração Godot 4

A versão WebGL original permanece na raiz e na branch `main`. Esta branch contém a migração nativa em `godot/`.

## Versão 60 (31/12/2026)

- Cápsulas visuais removidas: Kael articulado procedural (armadura em camadas, capa bordô rasgada, cabelo comprido, barba, espada longa na mão) com animação de andar, combo de 3 cortes, esquiva, especial giratório e recuo de dano.
- Inimigos com silhueta própria por família (cultista, esqueleto, lobo, aranha, golem, espectro, cavaleiro, morcego, Malachar) e NPCs com corpo e ofício visível.
- HUD landscape sem sobreposição: orbe de vida à esquerda, joystick ao lado, medalhões antes do orbe de mana, minimapa/missão no canto, avisos na borda esquerda, centro livre.
- Vila com casas, lanternas, poço e cercas; cripta, arena de Malachar, eclipse no céu, montanhas nevadas, neve em partículas, chão com ruído procedural + normal map, névoa, glow e sombras suaves.
- Câmera desacoplada do corpo do Kael (girar o personagem não gira a câmera).
- Validado localmente com Godot 4.3: importação, smoke test e capturas de gameplay 1280x720. Android físico: NÃO TESTADO.

## Implementado

- Godot 4.4 com renderer Mobile e escala 3D adaptativa.
- Kael com movimentação relativa à câmera, combo, esquiva, habilidade especial, poções, vida, energia, XP, ouro e níveis.
- Câmera de terceira pessoa, órbita por toque/arrasto e zoom por pinça.
- HUD mobile em orientação horizontal obrigatória (landscape), com layout responsivo para celulares e tablets widescreen; joystick à esquerda, combate à direita, orbes nos cantos inferiores, minimapa no alto e centro livre para ação.
- A orientação landscape é definida no projeto Android e o HUD recalcula posições e dimensões conforme a resolução e a proporção da tela.
- Mundo procedural inicial com estrada, ruínas, árvores e colisão de solo.
- Oito famílias de inimigos, elites com afixos, ataques com aviso visual e Malachar com três fases.
- NPCs, diálogos contextuais, interação e compra de poções.
- Minimap desenhado com jogador, inimigos e marcador do objetivo.
- Três baús persistentes, loot aleatório, coleta, ouro, armas, armaduras e bônus aplicados ao dano/defesa.
- Save nativo versionado e importador validado do envelope JSON WebGL, mantendo inventário, equipamentos e baús.

## Preview Web

O workflow GitHub Actions valida os scripts, inicia a cena em modo headless e exporta o preset Web. Em push na branch de migração, tenta publicar a versão em GitHub Pages. O link público só deve ser considerado disponível quando a etapa **Deploy live preview** terminar com sucesso. O artefato ZIP também fica disponível na execução do workflow por 14 dias.

## Importar save do navegador

O Android não pode ler o `localStorage` do navegador automaticamente. No navegador onde existe o save, execute no console:

```js
const raw = localStorage.getItem("shadow-of-sivion-save");
const blob = new Blob([raw ?? ""], { type: "application/json" });
const link = document.createElement("a");
link.href = URL.createObjectURL(blob);
link.download = "shadow-of-sivion-legacy.json";
link.click();
URL.revokeObjectURL(link.href);
```

Copie o arquivo exportado para o diretório de dados do app como `shadow-of-sivion-legacy.json`. O seletor de arquivos Android ainda precisa ser integrado para uma importação dentro do app. Preserve o JSON original como backup.

## Abrir no Godot

1. Instale Godot 4.4.
2. Abra a pasta `godot/` no Project Manager.
3. Execute a cena principal.
4. Teste teclado e mouse no desktop e toque no Android.
5. Para APK/AAB, instale os templates da mesma versão, Android SDK e JDK, e configure o preset Android.

## Limitações conhecidas

- A migração ainda não tem paridade completa com o WebGL: painel visual de inventário, árvore de habilidades, lojas e diálogos com fluxos completos, todas as missões/finais, animações esqueléticas, efeitos avançados de combate e telegráficos completos do chefe ainda faltam.
- O inventário é persistido e recebe os itens; armas/armaduras aplicam bônus, mas ainda falta uma interface dedicada de gerenciamento.
- O minimapa mostra jogador, inimigos e objetivo, mas não edifícios, NPCs ou loot.
- Os personagens ainda usam meshes procedurais provisórios. O GLB de blockout de Kael foi gerado como artefato de produção, mas ainda não foi integrado como modelo final jogável.
- Não há APK nem teste em aparelho físico. A exportação Web e o smoke test precisam passar no workflow antes de qualquer afirmação de build aprovado.

## Protagonista Kael

A direção visual do protagonista foi aprovada em 30/12/2026. O escopo prioritário agora é somente Kael: `docs/KAEL_CHARACTER_BRIEF.md` contém o briefing de modelagem, rig, animações e integração. O manifesto de assets também foi atualizado para refletir o conceito aprovado. A arte de referência é conceitual; o GLB final ainda precisa ser produzido e validado no Godot.

## Assets Meshy

Ver `docs/MESHY_ASSET_MANIFEST.md`. Nunca armazene API keys no projeto, no cliente ou no histórico Git.
