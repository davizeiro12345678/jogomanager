# PR #179 — continuidade da auditoria de gramado e redes (2026-12-04)

## Escopo e base exata

- Repositório: `davizeiro12345678/jogomanager`, PR #179, branch `fix/audit-vps-ui-20261126`.
- Base remota inspecionada: `d735abeef978955f8fda5f862cfde4783730a855`, árvore Git `4e7d5d33a4be5ead68e4fa9eeb1afa172c25394c`.
- Base do ensaio reconstruída em um worktree separado; árvore staged igual à árvore publicada, sem edições em `main` ou produção.
- Windows `DESKTOP-U9ID3US`: RTX 4060 Laptop com Vulkan/ANGLE em WebGL2, 1280×720, DPR 1, qualidade Alta.
- Câmera lateral, semente `graphics-high-v1`, cenário seco, simulador congelado com `manual=1`: minuto 0, bola (0,0,0.12), placar 0–0.
- Chrome headless, 15 s de aquecimento e 30 s de medição, quatro campanhas A–B–B–A.

## Teste de performance do gramado

A é a base publicada; B limita os uniformes de contato do shader aos atletas cujo círculo de contato pode alcançar a caixa espacial do setor da grama.

| Execução | FPS | p95 (ms) | 1% low (FPS) | GPU query médio (ms) |
| --- | ---: | ---: | ---: | ---: |
| A1 | 29,900 | 40,40 | 22,037 | 7,697 |
| B1 | 32,433 | 38,90 | 22,316 | 8,582 |
| B2 | 29,667 | 39,90 | 22,494 | 9,051 |
| A2 | 29,933 | 40,40 | 22,026 | 9,190 |
| **A média** | **29,917** | **40,40** | **22,032** | **8,444** |
| **B média** | **31,050** | **39,40** | **22,405** | **8,817** |

Observações: FPS médio +3,79% e p95 -2,48% nas duas médias; as duas execuções B variam bastante. Não é uma prova estatística de benefício consistente. As consultas de tempo da GPU em B **não melhoraram**, e o tempo total não é necessariamente só CPU. A câmera lateral gera ~206 draw calls e ~515 mil triângulos. KTX2 ativos carregaram sem erro, mas foram reportadas diferentes quantidades de recursos baixados entre as execuções; isso também limita comparações estritas.

Campanha tática adicional (câmera não congelada): A1 41,17 FPS, B1 39,10, B2 38,63, A2 39,17. **Não usar para afirmar ganho/regressão do shader**: a câmera alta não exibe os setores de grama com lâminas e as capturas terminaram com enquadramentos diferentes.

Capturas e métricas existentes somente no dispositivo autorizado, em:
`C:\Users\user\Documents\Codex\2026-12-04\melhore-os-gr-ficos-o-realismo\outputs\medicoes\grass-close-{A1,B1,B2,A2}\gfx-head-real-gpu.{json,jpg}`.
Também existem arquivos `grass-dry-*`, mas não representam comparação controlada.

## Alterações técnicas

1. Gramado: `grass-chunk-contacts.ts` faz seleção determinística e sem alocações dos jogadores dentro do AABB do chunk expandido por `sqrt(0.314)`, correspondente ao limite conservador de contato GLSL. `GrassChunks` carrega os uniformes no `onBeforeRender` por chunk. `StadiumTurf` deixa de carregar todos os 22 contatos uniformemente por frame. Nenhum raio físico ou fórmula de deformação foi alterado. Shader WebGPU não usa a rotina.
2. Redes: `NetDynamics` oferece amostragem de fase do vento no passo fixo 120 Hz, com atualização trigonométrica por recorrência. `goal-net-surface` a usa somente na qualidade Alta. Versões Média/Baixa retêm valores anteriormente gravados e passam nos testes de paridade existentes.
3. TDD: teste RED falhou antes da criação do módulo do gramado; teste RED detectou diferença de ~1,03e-4 entre 30/120 Hz em rede com vento. Depois da correção, os testes específicos passaram. A primeira tentativa de atualizar todas as qualidades quebrou os golden tests das redes; o comportamento legado foi preservado sem relaxar as asserções.

## Bloqueios antes de merge/deploy

- A meta de 60 FPS com p95 <= 20 ms **não foi atingida**.
- A suíte inteira do Vitest anteriormente executou os arquivos mas não encerrou; investigar e registrar o resultado final do novo ensaio em pool separado.
- Necessário CI/CD e CodSpeed no HEAD atualizado, E2E de partida integral, replay e rollback, validação mobile, autenticação, Supabase staging, Stripe sandbox e multiplayer 1×1/2×2.
- A atualização **não equivale a um salto visual fotorrealista** em anatomia, torcida ou estádio; continuar por evidências e testes com assets e níveis de detalhe.

**Regra:** manter o PR #179 Draft; sem merge em `main`, sem deploy de produção.
