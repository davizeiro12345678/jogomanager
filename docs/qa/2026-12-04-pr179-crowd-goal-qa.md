# PR #179: auditoria da torcida, rede e gargalos estáticos (04/12/2026)

## Rastreabilidade
- Repositório: `davizeiro12345678/jogomanager`; PR #179, branch `fix/audit-vps-ui-20261126`, Draft; **sem merge/deploy de produção**.
- HEAD publicado antes deste trabalho: `9aa853b8d3ab773a75cd6b62676ffec0b424858a`; árvore Git `f1bb04ce059346b69952c19514c949702d9d27e9`.
- A versão A foi extraída do índice do checkout, confirmado anteriormente idêntico ao HEAD remoto; B adiciona as mudanças descritas abaixo.
- PC autorizado: `DESKTOP-U9ID3US`, Nvidia RTX 4060 Laptop, Chrome com WebGL2/ANGLE-Vulkan. VPS `jm-fra-01` consultada apenas em modo diagnóstico.

## Correções implementadas

1. **P1 custo CPU do estado estático da trave**: `StadiumGoals` configura `<StaticBatch immutable signature=goal-frame:{side}:{quality}>` para a estrutura rígida; a deformação da rede e o tremor do grupo pai continuam dinâmicos. O observador da geometria fixa deixa de examinar estados todos os frames após a estabilização.
2. **P1 geometria/física da rede**: `createGoalNetSurface` computa bounding sphere uma vez no setup, expandida em 1,1 m sobre o estado-base para cobrir o máximo de deformação física simulado, inclusive sag. `GoalNet` habilita `frustumCulled` para descartar a rede fora do enquadramento, sem per-frame traversal. Teste cobre 120 frames de chuva/vento e contato, os dois lados.
3. **P2 repetição visual da torcida**: atlas 4×1 de silhuetas variadas (repouso, aceno, celebração, cachecol), reusando um único material/instanced draw para o LOD distante; a pose é selecionada determinística e exclusivamente no UV do shader WebGL2 via atributo `crowdStyle` preexistente. O caminho WebGPU nativo mantém fallback de silhueta única. A transformação cosmética não afeta simulação/replay.

## Evidência de TDD / compatibilidade
- Regressão RED do gol: esperava lote imutável, mas detectava o antigo modo observável.
- Regressão RED da rede: bounding sphere era nula, impedia culling e cálculo seguro de frustum.
- Regressão RED do atlas: módulo de seleção não existia; depois passou.
- Pós-correções: 21 testes focados dos cinco arquivos de teste (torcida, materiais LOD, redes, física da rede e batch), 15 testes de batch em três arquivos; todos passaram.
- `ESLint --max-warnings=0`, `tsc --noEmit -p tsconfig.json`, `graphics-vite.config.ts` e `vite build` passaram.
- Na primeira execução integral, durante o TDD, **3.323 passaram / 1 falhou**: era especificamente o teste RED do gol, corrigido depois.
- Na execução final **estável**, com o script oficial e código sem alterações simultâneas: **517 arquivos e 3.327 testes aprovados, zero falhas, exit code 0, duração 241,36 segundos**. Foram mantidas as duas exclusões de estresse já previstas no script oficial, para execução em gate separado.

## ABBA com GPU física, câmera de torcida e jogo congelado

Protocolo: simulação em `manual=1`, minuto 0, semente `graphics-high-v1`, tempo seco, qualidade alta, Chrome headless 1280×720 DPR1, 15 s warmup, 30 s medição, formato A–B–B–A, mesma máquina e mesmo estado da partida.

| Execução | FPS | Frame p95 (ms) | 1% low (FPS) | Draw calls | Triângulos | Query GPU média (ms) |
|:--|--:|--:|--:|--:|--:|--:|
| A1 | 36,833 | 33,90 | 26,36 | 175,54 | 547.732 | 5,831 |
| B1 | 35,967 | 34,30 | 25,26 | 171,55 | 533.404 | 7,028 |
| B2 | 37,700 | 33,50 | 26,81 | 171,55 | 533.402 | 6,818 |
| A2 | 36,033 | 35,30 | 25,07 | 175,54 | 547.732 | 7,132 |
| **Base A média** | **36,433** | **34,60** | **25,72** | **175,54** | **547.732** | **6,482** |
| **Candidata B média** | **36,833** | **33,90** | **26,04** | **171,55** | **533.403** | **6,923** |

- FPS médio **+1,10%**; p95 **-2,02%**; geometria **-14.329 triângulos** e **-3,99 draw calls**. Valores medidos nesta cena específica, não generalizáveis.
- Tempo de GPU medido piorou de 6,48 para 6,92 ms em média (**+6,8%**); nenhuma melhoria de GPU comprovada e pouca amostragem (n=2 por variante). A variação intra-rodada é relevante.
- Todas as 7 texturas solicitadas carregaram em cada execução; erro HTTP 404 foi somente `/favicon.ico`, e houve aviso depreciação `THREE.Clock`. Nenhum erro de compilação de shader constatado nas capturas.
- Capturas reais e JSON no PC: `C:\Users\user\Documents\Codex\2026-12-04\melhore-os-gr-ficos-o-realismo\outputs\medicoes\crowd-fan-{A1,B1,B2,A2}\gfx-head-real-gpu.{json,jpg}`.
- Meta de ≥60 FPS e p95≤20ms permanece **não atendida**. O atlas melhora variedade de silhuetas, mas **não é fotorrealismo**. Nenhuma melhoria visual de anatomia facial, estádios licenciados ou nuvens volumétricas foi validada nesta revisão.

## VPS de Frankfurt: alerta de integridade identificado sem alteração
- `jm-security-stack-healthcheck.service` terminou com status 2 em 22:45 UTC por `FAIL_ELASTICSEARCH_HTTP=000`; todos os demais verificadores exibidos passaram.
- Elasticsearch permaneceu online em contêiner; HTTPS local com CA verificada retornou 401 (autenticação exigida) em cinco sondagens consecutivas (7–13 ms; `ssl_verify_result=0`), indicando ocorrência transitória em vez de certificado quebrado. Causa raiz e próxima execução do timer não validadas.
- Armazenamento VPS: 68% usado; memória disponível ~23 GiB; swap 3,5 GiB de 4 GiB em uso; monitorar impacto de swap e fullscan. Nenhum serviço foi reiniciado nem configuração TLS enfraquecida.

## Pendências e riscos de publicação
- Gate da suíte regular do Vitest **aprovado**. Permanecem pendentes os dois testes de estresse excluídos pelo script oficial, CodSpeed, GitHub Actions no novo HEAD e homologação E2E; não declarar produção pronta.
- Comparar visualmente no mobile, WebGPU nativo, chuva/neve/noite, partida integral 90 min, replay determinístico e rollback.
- Auditoria adicional de shaders/física dos atletas, IK, torcida próxima e cinematografia requer novos baselines e revisão específica.
- PR #179 deve permanecer Draft; **não publicar em main ou deploy de produção**.

### Capturas do mesmo cenário (somente imagens reais do benchmark)

![Captura da câmera de torcida antes da alteração](pr179-crowd-goal/crowd-base-before.jpg)

![Captura da câmera de torcida depois da alteração](pr179-crowd-goal/crowd-candidate-after.jpg)
