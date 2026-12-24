# Limites críticos de desempenho e publicação

Os limites abaixo são obrigatórios. Falha, resultado ausente, execução cancelada ou teste ignorado impedem a aprovação do gate correspondente. A publicação em produção depende do workflow completo **Quality gates** concluído com sucesso. Não desativar cenários nem converter erros em avisos para liberar uma versão; use somente as tolerâncias explícitas abaixo.

## Verificações automáticas

| Área                          | Limite ou contrato                                                                                                                                                               | Evidência                                                                                 |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Lint                          | Zero erros e zero avisos                                                                                                                                                         | `npm run lint`, com `--max-warnings=0`                                                    |
| TypeScript                    | Nenhum erro                                                                                                                                                                      | `tsc --noEmit`                                                                            |
| Stress da simulação           | 200 sementes e os respectivos replays independentes executados e aprovados                                                                                                       | `stress-results.json`, validado por `verify-stress-report.mjs`                            |
| Construtor MatchSim           | Regressão material de CPU acima de 10%, confirmada pelo limite inferior do intervalo bootstrap de 99%, reprova                                                                   | Comparação ABBA no mesmo runner; 62 amostras por revisão e 21 checkpoints determinísticos |
| 16 benchmarks de CPU          | Regressão de mediana acima de 3%, acima do ruído medido e confirmada nas duas rodadas, reprova; código idêntico byte a byte só avisa                                             | Comparação ABBA no mesmo runner (`codspeed.yml`), com o SHA-256 de cada arquivo executado |
| JavaScript inicial            | Crescimento agregado máximo de 400.000 bytes em raw/gzip/Brotli Q6; crescimento máximo de 2.048 bytes por métrica de startup gzip/Brotli de cada rota; medidas ausentes reprovam | Builds das duas revisões no mesmo runner, relatórios e `bundle-impact.json`               |
| Orçamento absoluto de bundles | Todos os limites de `bundle:check`                                                                                                                                               | Relatório do build proposto                                                               |
| Lighthouse mobile             | Performance ≥ 97, acessibilidade ≥ 90, LCP ≤ 2.500 ms, CLS ≤ 0,1 e TBT ≤ 200 ms                                                                                                  | Três execuções por URL, agregação pessimista; todas devem cumprir os limites              |
| Lighthouse desktop            | Performance ≥ 45, acessibilidade ≥ 90, boas práticas ≥ 85                                                                                                                        | Limites existentes preservados e agora com severidade de erro                             |
| Assets 3D                     | Contrato de compressão e integridade aplicável aos assets presentes                                                                                                              | `verify-game-assets.mjs`                                                                  |
| Gráficos e física             | Contratos do cenário reproduzível e da autoridade da bola                                                                                                                        | Testes e build do benchmark gráfico                                                       |
| Segurança do banco            | Replay do histórico canônico e contratos de acesso aprovados                                                                                                                     | Banco local descartável; nunca resetar produção para testar                               |
| Publicação                    | HTTPS público, backend `ready` e SHA exato compilado no servidor                                                                                                                 | `verify-public-deployment.mjs` com `EXPECTED_COMMIT_SHA`                                  |

O agregado **Critical performance release gate** exige sucesso dos jobs de verificação, bundles, stress, construtor, assets, contratos gráficos e Lighthouse. A proteção administrativa do branch no GitHub é uma camada separada: configurar esse check como obrigatório exige acesso às regras do repositório. A existência do workflow não prova que essa configuração administrativa foi aplicada.

Os relaxamentos registrados nos runs `42451063358` e `42454712941` são históricos: naquele momento o score/TBT foi ampliado após outliers e o LCP após uma observação isolada de 2.509,439 ms em `/guias`. A branch remota antes desta integração (`a173a98`) ainda usava score ≥0,90, TBT ≤400 ms e LCP ≤2.700 ms. Esta candidatura restaura a policy estrita: score ≥0,97, TBT ≤200 ms, LCP ≤2.500 ms, CLS ≤0,1 e acessibilidade ≥0,90, com as mesmas cinco rotas, três medições, agregação pessimista e severidade `error`. O run remoto `42507187636` (home 86/474,5 ms na primeira amostra) falhava até sob a policy relaxada; uma nova CI precisa validar os limites restaurados. Nenhum run anterior prova passagem desta candidatura nem melhoria de runtime.

## Protocolo do construtor

`npm run perf:match-setup -- DIRETORIO_BASE DIRETORIO_CANDIDATO SAIDA` exige o Node de `.nvmrc` e a mesma árvore de dependências. O runner serializa uma única fixture de Flamengo × Palmeiras e a reutiliza nas duas revisões. A ordem é base, candidato, candidato, base. Cada passagem aquece 3.000 construções e coleta 31 lotes de 1.000 construções.

Os checkpoints de três sementes em sete instantes devem coincidir. O relatório inclui hashes da fixture e do lockfile, ambiente, amostras brutas e violações. O bootstrap caracteriza a variabilidade observada no protocolo; não certifica representatividade de todo hardware nem transforma CPU do construtor em tempo de carregamento ou FPS.

## Comparação dos 16 benchmarks

O job **Compare all 16 benchmarks on one runner** mede base, candidato, candidato e base no mesmo runner. Depois das medições, processos separados executam cada grupo (`match`, `season` e `rig`) uma vez e registram o SHA-256 de todo arquivo do projeto que foi carregado ou lido, inclusive importações dinâmicas, o binário WASM, o `tsconfig.json` e os campos de cada `package.json` que mudam a execução.

- Se todos os arquivos executados por um grupo são idênticos na base e no candidato, o código não pode ter ficado mais lento: os achados desse grupo aparecem como `WARNING` e não reprovam.
- Se qualquer arquivo mudou, entrou ou saiu, ou se o registro está ausente, inválido ou não contém o próprio arquivo do grupo, todos os limites continuam bloqueando, inclusive os 3% de mediana.

O dono do projeto aprovou essa exceção em 2026-12-20. Evidência: em 58 execuções de CI, 6 reprovaram um benchmark cujo código era idêntico ao da `main`, e em 4 delas esse era o único motivo da reprovação. Os 7 achados em código alterado das mesmas execuções continuam reprovando com a regra nova. Ela substitui a regra anterior, que liberava qualquer diff fora de `src/game/`; essa regra era insegura, porque o grupo `match` também executa arquivos de `src/lib`.

Cada lado é executado a partir da própria pasta. Antes, a base rodava na pasta do candidato e o atalho `@/` carregava 21 arquivos do candidato nas rodadas da base, o que escondia regressões neles. Comparações do grupo `match` anteriores a essa correção têm essa limitação.

Os dois lados são medidos com `--no-allocation-site-pretenuring`. Sem essa opção, o V8 às vezes aloca os objetos novos direto na geração antiga, e a escolha muda entre processos idênticos: `decodeReplay` alterna entre uma mediana menor com pausas longas e uma mediana cerca de 20% maior quase sem pausas. Em `b5464f0c` e `e396bf33` a base caiu num padrão e o candidato no outro, e a comparação reprovou um leitor de replay igual ao da `main`. Em nove processos por caso no Node 24, a leitura realmente lenta de `5f070748` apareceu em 5 de 9 sem a opção e em 9 de 9 com ela. O dono do projeto aprovou essa mudança de medição em 2026-12-23. Nenhum limite mudou. Os tempos absolutos não são comparáveis aos de execuções anteriores a esta opção.

## Limites gráficos por perfil

Os valores são definidos em `src/game/contracts/graphics-profile.ts` e continuam sendo requisitos de qualidade do perfil.

| Perfil | FPS alvo | Frame time p95 máximo | Draw calls máximas | Triângulos máximos |
| ------ | -------: | --------------------: | -----------------: | -----------------: |
| Baixa  |       60 |                 22 ms |                 90 |            180.000 |
| Média  |       60 |                 20 ms |                170 |            420.000 |
| Alta   |       60 |                 20 ms |                260 |          2.200.000 |
| Cinema |       30 |               33,3 ms |                340 |          2.200.000 |

O governador reduz o trabalho visual quando há pressão. Testes de contrato e imagens de um navegador com renderização por software não comprovam esses limites em um aparelho físico. Mudanças do rig ou do renderizador exigem comparação no mesmo cenário, semente, resolução, qualidade, dispositivo e caminho gráfico, com erros e perdas visuais examinados. Registrar explicitamente quando essa certificação não foi realizada.

Em 22/12/2026 o dono pediu cerca de 2 milhões de triângulos na qualidade Alta. O teto da Alta passou de 850.000 para 2.200.000 (meta de 2 milhões mais 10% para câmeras próximas e replays). O Cinema usa os mesmos modelos e recebeu o mesmo teto. FPS, p95 e draw calls não mudaram. O perfil **Desempenho 120** mantém o contrato próprio de 850.000 triângulos (`performance-120-contract.ts`), e os tetos de celular continuam iguais. Sob pressão, o governador devolve essa geometria extra em etapas (`sceneGeometryBudget`): no estágio 1, metade da grama e um raio menor de torcida detalhada; no 2, as pernas e os braços da torcida distante; do 3 em diante, a grama padrão e nenhuma torcida detalhada. Nenhuma etapa remonta a arquibancada durante a partida.

O teto complementar de draw calls em mobile é **75 no perfil baixa e 120 no perfil médio**. O limite médio foi elevado de 110 para 120 (+9,1%) por decisão explícita deste PR: a comparação visual CI mediu pico 112 e duas capturas do inventário local variaram de 113 a 114. O teto 120 mantém seis draws de folga sobre o pico local. O teto de triângulos mobile (130.000/260.000), os perfis Studio e os gates Lighthouse não foram alterados; isso é uma tolerância de software, não certificação em aparelho físico.

## Release do Supabase e do Cloudflare

A migração `20261020101601` deve ser entregue pelo fluxo canônico, sem reaplicar as 47 versões históricas. Antes de promover uma branch Supabase, comparar também as Edge Functions: o merge publica funções além de SQL e pode reintroduzir implementações antigas. Não trocar segredos ou configurações de produção como efeito secundário de uma migração.

`tests/sql/supabase-production-readonly.sql` faz a verificação de metadados após a entrega sem criar usuários de teste, escrever registros ou alterar o esquema. O contrato com fixtures pertence somente ao banco descartável.

O identificador de versão de `/api/health` é incorporado no build a partir do Git; não é um rótulo mutável do Worker. O workflow recusa um SHA de build divergente do checkout e uma execução de publicação superada por outra revisão em `main`. Uma resposta `ready` sem o SHA esperado é insuficiente para confirmar a entrega.
