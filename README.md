# Shadow of Sivion

RPG hack-and-slash de fantasia sombria em **terceira pessoa** (câmera atrás do
ombro), direto no navegador — WebGL2, sem instalar nada, otimizado para celular.

Kael, o cavaleiro exilado, atravessa o reino de Valdris apodrecido pelo eclipse
atrás do **Coração de Cinzas** — para salvar a irmã e, talvez, o próprio sol.
Cidade espaçada com ruas/calçadas e lojas (mercador, ferreiro, alquimista,
taberna), guardas que saem para ajudar na borda da cidade e voltam à base,
8 tipos de monstros em pontos estratégicos + elites com afixos, loot com
raridades e comparação ▲▼, baús, missões em cadeia e o chefe **Malachar** na
arena do eclipse, com escolha final: libertar o sol ou tomar o trono do eclipse.

Repositório público para colaboração (inclusive com ChatGPT): leia a seção
**"Para quem for mexer no código"** antes de alterar qualquer coisa.

## Jogar online

GitHub Pages: **https://avelar18.github.io/shadow-of-sivion/**

A prévia publicada é exportada do projeto Godot em `godot/` pela workflow
`.github/workflows/godot-validation.yml`, a partir da branch
`godot4-mobile-migration`. O jogo WebGL legado continua preservado na raiz do
repositório (`index.html`, `src/` e `assets/`), mas não é a origem dessa prévia
enquanto a publicação automatizada do Godot estiver ativa.

O progresso salva sozinho no navegador (`localStorage`); **Continuar** retoma
no mesmo aparelho/navegador.

## Rodar localmente

Pré-requisito: [Bun](https://bun.sh) — ou qualquer servidor estático.

```bash
bunx serve .          # só jogar: arquivos compilados já estão em assets/
# ou, para compilar do fonte:
bun install
bun run build         # gera assets/main.js + assets/main.css a partir de src/
bunx serve .
```

`python3 -m http.server` na raiz também serve. Não abra via `file://`.

## Controles

- **Toque:** joystick esquerdo move · arrastar gira a câmera orbital · pinça
  aproxima · botões medalhão **ATACAR** (combo 3 golpes, pode segurar),
  **ESPECIAL** (Giro do Eclipse, 40 mana), **ESQUIVA** (dash intocável),
  **POÇÃO** · botão de conversa perto de NPC/baú/portão.
- **Teclado:** `WASD`/setas mover · mouse arrastando = câmera · `J` atacar ·
  `K` esquiva · `Q` especial · `R` poção · `E` interagir.

## Estrutura do código

```
index.html        página servida pelo GitHub Pages (carrega assets/)
assets/           jogo COMPILADO (main.js + main.css) — regenerar com bun run build
src/
  main.tsx        entrada React
  App.tsx         HUD (orbes vida/mana, minimapa + cartão mob/item, missão),
                  diálogos/lojas, inventário, pausa, tela de título
  api.ts          save em localStorage (getSave/saveGame/resetSave)
  theme.css       visual da interface (CSS próprio, sem framework)
  game/
    game.ts       REGRAS: combate/combo, câmera 3ª pessoa, missões, loot,
                  NPCs/guardas, elites, chefe, save, animações procedurais
    world.ts      MUNDO: cidade, estrada, floresta, arena; colisões e props
    models.ts     MODELOS 3D procedurais (Kael, monstros, prédios, árvores)
    gl.ts         MOTOR WebGL2 próprio: sombras suaves, névoa volumétrica,
                  partículas, reflexo, rim light, qualidade adaptativa
package.json      dependências: react, react-dom, @tanstack/react-query
```

Sem servidor, sem chaves de API, sem rastreadores. Textos do jogo em pt-BR.

## Para quem for mexer no código (humanos e IAs)

Regras do dono do jogo — **não quebrar**:

1. **Terceira pessoa sempre**: câmera atrás do ombro, orbital livre ao
   arrastar, nunca travar a visão nem voltar para isométrico.
2. **Centro da tela livre**: nada de avisos/dicas no meio. Informações de
   mob/item ficam no cartão resumido ao lado do minimapa; avisos são
   pequenos na borda esquerda e somem em 3–4 segundos.
3. **Sem granulado/ofuscamento**: nada de film grain, ruído ou névoa lavada
   sobre a imagem. Gráfico bonito e limpo, otimizado para celular Android.
4. **Visão clara do personagem**: o que ficar entre a câmera e o Kael deve
   clarear/sumir; árvores grandes e espaçadas, cidade ampla (nada apertado).
5. **HUD só nos orbes** de vida (esquerda) e mana (direita) + minimapa;
   sem barra de HUD no topo. Botões de combate estilo medalhão pedra/ouro.
6. **Guardas** ajudam se o jogador for atacado na borda da cidade e voltam
   à base quando ele se afasta. **Mobs poucos e em lugares estratégicos**,
   nunca enxame junto.
7. **Save compatível**: não quebrar o formato salvo em `localStorage`
   (chave `shadow-of-sivion-save`); migrar se mudar.
8. Depois de mexer em `src/`, rode `bun run build` e commite também
   `assets/` atualizado — é o que o GitHub Pages serve.
9. Não copie assets de jogos comerciais (ex.: Diablo); arte original apenas.
