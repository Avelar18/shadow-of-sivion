# Shadow of Sivion · Unity

Este projeto é a nova linha de desenvolvimento em Unity. A versão Godot permanece preservada na branch `godot4-mobile-migration` e não será apagada nem substituída durante a migração.

## Objetivo

Reconstruir Shadow of Sivion como um action RPG 3D dark fantasy para mobile, com orientação horizontal (landscape), controles touch, câmera próxima ao personagem e HUD responsivo.

## Regras de migração

- Não alterar nem remover o projeto Godot.
- Não substituir o jogo WebGL legado na raiz do repositório.
- Não copiar código Godot como se fosse código Unity: reconstruir os sistemas em C#.
- Preservar o conceito aprovado de Kael e a identidade visual de Valdris.
- Migrar por sistemas verificáveis, mantendo o projeto compilável a cada etapa.
- Não declarar uma funcionalidade concluída sem teste real ou automatizado correspondente.

## Ordem de trabalho

1. Fundação Unity, configurações mobile e estrutura de cenas.
2. Controlador de Kael, câmera third-person e controles touch landscape.
3. Combate: ataque, combo, esquiva, habilidade especial e feedback de impacto.
4. Inimigos, IA, dano, morte, loot e chefe Malachar.
5. Mundo de Valdris, NPCs, baús, diálogos e interação.
6. Inventário, equipamentos, loja, missões, XP e progressão.
7. Save slots, migração de dados e validação.
8. Iluminação, materiais, VFX, áudio, otimização e testes em Android.

## Estrutura inicial

- `Assets/Scripts/Bootstrap`: inicialização e configurações comuns.
- `Assets/Scenes`: cenas Unity.
- `Assets/Art`: modelos, materiais, texturas e animações.
- `Assets/Prefabs`: personagens, inimigos, objetos e UI.
- `Assets/Tests`: testes automatizados.

## Estado

Fundação inicial criada. Ainda não há gameplay migrado nem build Android validada. O projeto Godot continua sendo a referência funcional até a Unity alcançar paridade testada.
