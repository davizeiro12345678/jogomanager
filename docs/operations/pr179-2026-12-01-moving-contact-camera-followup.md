# PR #179 — Física de contatos em movimento e câmera mobile, 01/12/2026

## Checkpoint
- Base confirmada: `fcac718c8206d676ed4cb9dfb8936b20e33e02d2`; branch isolada `work/pr179-v3-moving-sweep-camera-20261201`.
- PR #179: **Draft / HOLD**. Nenhum merge na `main`, deploy, acesso a pagamentos, alteração de credenciais ou modificação de configurações de SSH.
- Os seis arquivos da implementação e dos testes foram reconstituídos a partir da base do GitHub após testes no worktree isolado `/home/jmadmin/pr179-physics-graphics-20261201`. Leitura remota para comparar bytes exatos ficou bloqueada. A CI do commit GitHub deve validar a versão publicada.

## P1 — Contato bola × defensor em movimento
**Problema reproduzido:** o modelo de bloqueio anteriormente considerava o defensor parado na posição final do tick. Um defensor atravessando o passe pode intersectar a trajetória durante o frame e ser ignorado.

**Implementação:** `sweptMovingBallPlayerContact` resolve o primeiro instante de contato por movimento relativo contínuo 2D entre bola e defensor, com validação de parâmetros, sem amostragem por substeps e sem sorteios novos. `sim-ball-duels` usa esse cálculo somente em `contactPhysicsRevision === 3`; mantém a rotina v2 e o comportamento legado.

**Limitação:** a posição anterior do atleta é **estimada** por sua velocidade atual vezes dt, e não extraída de uma captura autoritativa de sua integração. Corrige o caso reproduzido, mas não garante a trajetória exata de contatos com mudança brusca de direção ou depenetração.

**Evidência TDD:** teste de reprodução RED antes da implementação (5 falharam / 1 passou). GREEN em 5 suítes: 39/39 (física de contatos, passes, expulsos, revisão v2 e métodos físicos). A versão enviada ao GitHub remove um import não utilizado da reprodução inicial; não afirmar equivalência binária com o worktree.

**Gate P0 ainda aberto:** a revisão 3 já existe em checkpoints. Mudanças na mecânica de rev3 podem alterar hashes de replays gerados em versões anteriores. Comparar replays e checkpoints reais antigos contra novos, ou introduzir uma revisão contratual nova antes de qualquer deploy.

## P1 — Enquadramento mobile do estádio
**Evidência anterior:** screenshot Chrome real de produção, 390×844, identificou grande faixa cinza à frente do gramado na transmissão TV. O código posicionava a lente wide em z=68, enquanto a cobertura da arquibancada próxima ocupa parte da trajetória da câmera em orientação retrato.

**Implementação candidata:** `avoidBroadcastRoofOcclusion` traz suavemente apenas a câmera automática `wide` para z <= `FIELD_Z+8` abaixo da razão de aspecto 0,85; não altera a câmera em desktop nem planos manuais.

**Evidência TDD:** 3 testes RED antes da função; 14/14 GREEN em 4 suítes de câmera, incluindo transições cinematográficas. **Não existe screenshot depois validada**: o servidor apresentou load average ~194 durante a captura Chrome em preview local; a execução foi encerrada. Não afirmar remoção da faixa nem melhoria de FPS sem inspeção visual e benchmark equivalentes.

## QA e regressões
- Testes focados concluídos no worktree: **53/53 aprovados em 9 suítes**, compreendendo as duas frentes, sem contabilizar CI de novo commit.
- Lint/TypeScript de toda a revisão nova: **pendentes de comprovação pela CI**. O ambiente remoto ficou sob carga elevada e o Termalin começou a recusar autenticação por ausência de `TrustedUserCAKeys`.
- O SentinelX operacional negou corretamente leitura de `/home/jmadmin` por allowlist; não foi modificada. O Remote Desktop Commander informou dispositivo online mas a leitura assíncrona não terminou. Não enfraquecer esses controles para acelerar QA.
- O preview Vite temporário foi encerrado, sem mudar produção. A validação gráfica em Chrome, browsers cruzados, renderização WebGL/WebGPU e GPU física permanecem pendentes.

## Matriz de continuidade
| Prioridade | Frente | Estado | Critério de aceitação |
| --- | --- | --- | --- |
| P0 | CI, CodeQL, CodSpeed e Quality Gates do novo HEAD | Pendente | Todas as verificações verdes no commit publicado |
| P0 | Revisão contratual / replays rev3 antigos | Pendente | Hashes, saves, restore e multiplayer continuam corretos ou modelo novo tem versão explícita |
| P1 | Colisão v3 bola × defensor móvel | Implementado, testes focados verdes | Testes de integração, seeds e 90 minutos em Worker / servidor |
| P1 | Câmera mobile wide | Implementado, validação visual pendente | Screenshots 390/768/1440, sem faixa cinza, corte de campo ou regressão desktop |
| P1 | IA tática, teleporte em divididas, chuteiras/IK, anatomia, torcida, gramado, iluminação e cutscenes | Parcial / pendente | Fotos antes/depois, métricas GPU e replay determinista |
| P0 | Stripe sandbox, Supabase staging, auth e multiplayer 1×1/2×2 | Bloqueado ou pendente | E2E com dados isolados e validação independente |
| P0 | Backup externo e restauração | Pendente | Restauração real testada sem impacto na produção |

**Política:** manter PR Draft/HOLD e não promover esta revisão para produção apenas porque os testes de unidade passaram.
