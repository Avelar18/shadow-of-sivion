# Shadow of Sivion · Godot 4

Esta pasta inicia a migração paralela para Godot 4. O jogo WebGL atual permanece na raiz e não é removido nem sobrescrito.

## Estado

- [x] Projeto Godot 4 separado, com renderer Mobile e escala 3D inicial conservadora.
- [x] Cena de inicialização, controlador base, câmera touch e sistema de save versionado.
- [ ] Importar e otimizar modelos Meshy (GLB), materiais e rigs.
- [ ] Migrar mapa, NPCs, oito famílias de inimigos, elites e Malachar.
- [ ] Recriar HUD, inventário, lojas, diálogos e combate.
- [ ] Testar em Android físico e ajustar perfis por faixa de FPS.
- [ ] Validar migração de save com cópias reais da chave localStorage.

## Requisitos de projeto

- Godot 4.x, projeto 3D.
- Renderer Mobile como perfil principal; avaliar Compatibility para aparelhos Android antigos.
- Assets de personagem em GLB, com escala e orientação padronizadas. Humanoides em T/A-pose para rig; quadrúpedes em pose neutra.
- Meta inicial de personagens: 15k–30k triângulos por personagem principal; inimigos comuns 5k–15k; LODs e materiais compartilhados.
- Texturas 1K para personagens principais e 512–1K para inimigos/props; compressão ETC2/ASTC conforme suporte do dispositivo.
- Sem chaves Meshy no repositório. A geração deve usar a conta/API do proprietário fora do cliente do jogo.

## Save compatível

O save legado usa a chave `shadow-of-sivion-save` e contém um envelope JSON com `payload` e `updatedAt`. O payload é o objeto `SaveData` versão 1. O importador futuro deve aceitar esse formato, validar cada campo, converter para o esquema Godot versionado e manter um backup do payload original antes de gravar.

## Executar

1. Instale Godot 4.x.
2. Importe esta pasta pelo Project Manager.
3. Execute a cena principal com F6/F5.
4. Para Android, instale os templates de exportação da mesma versão do Godot, configure Android SDK/JDK e crie um preset Android. A exportação final depende desses componentes no computador de build.

O projeto ainda é uma fundação de migração, não uma versão final jogável nem um APK validado.
