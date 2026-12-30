# Shadow of Sivion · migração Godot 4

A versão WebGL original permanece na raiz e na branch `main`. Esta branch contém a migração nativa em `godot/`.

## Implementado nesta etapa

- Projeto Godot 4 com renderer Mobile e escala 3D adaptativa por amostras de FPS com histerese.
- Kael: movimento relativo à câmera, ataque em combo, esquiva com invulnerabilidade curta, especial em área, poções, vida, energia, XP, ouro e evolução.
- Câmera de terceira pessoa com órbita por arrasto/toque e zoom por gesto.
- HUD mobile: joystick virtual, quatro botões de ação, cooldowns, orbes de vida/energia, alvo próximo, missão/distância e aviso único temporário.
- Cenário procedural inicial com estrada, ruínas, vegetação e colisão de solo.
- Oito famílias de inimigos, dois elites com afixos, perseguição/ataque, recompensas e Malachar com três fases de combate.
- NPCs básicos, diálogos contextuais, interação por toque/tecla e compra de poções com Ivar.
- Minimap desenhado com posição do jogador, inimigos próximos e marcador do objetivo.
- Save nativo versionado e importador do envelope JSON da versão WebGL. O payload legado mantém inventário, equipamentos e baús no novo save.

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

Copie o arquivo para o diretório de dados do app com o nome `shadow-of-sivion-legacy.json`. O importador lê o envelope, valida os campos obrigatórios e cria o save nativo. O seletor de arquivos Android ainda precisa ser integrado para uma experiência de importação dentro do app. Preserve o JSON exportado como backup.

## Validar e executar

1. Instale Godot 4.4 ou compatível.
2. Abra a pasta `godot/` no Project Manager e execute a cena principal.
3. Teste teclado no desktop e toque/joystick em Android.
4. A workflow `Godot headless validation` executa importação de recursos e um smoke test quando houver push/PR com mudanças em `godot/**`.
5. Para APK/AAB, instale templates de exportação da mesma versão, Android SDK e JDK, e configure o preset Android.

- Três baús persistentes, itens aleatórios, coleta por proximidade, ouro, armas/armaduras e bônus de atributos equipados.

## O que ainda não está concluído

Esta é uma migração jogável inicial, não uma paridade completa com o jogo WebGL. Ainda faltam diálogos e NPCs interativos, lojas, inventário/equipamento com interface e efeitos nos atributos, inventário com painel visual completo, árvore de habilidades e progressão narrativa completa, finais narrativos, elites/afixos e fases/telegráficos do chefe. A minimapa desenha marcadores simplificados e ainda não mostra estruturas, NPCs, loot ou escala cartográfica detalhada. Os modelos são meshes procedurais de placeholder, não assets Meshy; nenhum GLB foi gerado/importado. Não há APK nem teste em aparelho físico até a validação Godot/Android.

## Assets Meshy

Ver `docs/MESHY_ASSET_MANIFEST.md`. As chaves de API devem permanecer fora do projeto, do cliente e do histórico Git.
