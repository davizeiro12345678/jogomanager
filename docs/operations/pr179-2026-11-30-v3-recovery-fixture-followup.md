# PR #179 — recuperação v3 e identidade do fixture gráfico

Data: 30/11/2026. Base da branch experimental: `72d645e43b29a95924a72f33ec60225052ea1c3a`. O PR #179 permanece separado e em Draft/HOLD; esta rodada não promoveu alterações nem fez deploy.

## Correções

- **P1 — recuperação com valor não finito:** as comparações de distância aceitavam `NaN`, pois `NaN > limite` é falso. A comparação agora exige números finitos para tempo, posições, velocidades e altura antes de aceitar o snapshot. A reprodução RED aceitou erroneamente um snapshot corrompido; o teste GREEN percorre 30 combinações de campo e valor não finito. A rotina de integração física e o PRNG não foram modificados.
- **P1 — identidade do fixture:** no código versionado, `scenario=rules2` não passava a revisão de contato para o worker. O parâmetro opcional `contactPhysicsRevision=2|3` agora é validado, transmitido, exposto nos metadados e comparado ao contrato retornado pelo worker. O padrão legado e o formato de metadados legado permanecem inalterados. Os dados brutos da campanha gráfica anterior registram `contactPhysicsRevision: 3`; esta descoberta não invalida aquela campanha.

## Validação

- Suíte padrão do candidato combinado: **487 arquivos, 3.170 testes aprovados**; o script padrão exclui as duas suítes de estresse abaixo. Suítes focadas combinadas: **8 arquivos, 108 testes aprovados**. TypeScript do projeto, ESLint focado, Prettier e `git diff --check` passaram. A validação de CI remota do commit final permanece pendente.
- Estresse legado: um teste concluiu **200 partidas com 200 replays**. Estresse de regras 2: **200 testes**, cada um com partida e replay. Essas campanhas não selecionam a física de contato v3.
- Física v3: quatro seeds, dois confrontos, tempo seco e chuva, dois integradores. **16 partidas completas e oito continuações restauradas aos 45 minutos**; 96 comparações semânticas no mesmo runtime e dentro de cada integrador não encontraram divergência. Foram excluídos os bytes do mundo Rapier, não o estado da simulação ou os metadados de física. Não é prova multiplataforma nem de equivalência entre integradores. Nas oito partidas independentes da amostra houve quatro gols; a amostra é pequena e não certifica equilíbrio ofensivo.
- Reprodução da campanha: `npx tsx scripts/pr179-v3-seed-audit.ts caminho/resultado.json`. O diretório de saída deve existir. Use as dependências do lockfile e registre Node, plataforma e SHA para comparações.
- Chrome 158 no VPS: quatro abas em fixture isolado, dois tamanhos (1280 × 720 e 390 × 844), física legada e v3. Os quatro contratos corresponderam ao solicitado; nenhum overflow, erro JS, falha de rede ou HTTP >= 400 foi capturado nessa amostra. Troca para câmera tática e avanço manual ao minuto 1 foram observados no desktop v3. Em outra execução, a recuperação íntegra passou e a bola com velocidade `NaN` foi rejeitada nos dois integradores. Inicialmente esse ensaio precisou de duas tentativas de infraestrutura; a execução válida usou o fixture do projeto.
- O processo de teste identificou WebGL2 via **ANGLE/SwiftShader**; a sondagem separada não expôs WebGPU. Não são medições de GPU física ou FPS. As imagens da rodada permanecem no relatório HTML; seus hashes estão no JSON associado.

## Pendências

- **P0:** autenticação e multiplayer 1×1/2×2 em staging isolado; última evidência disponível registrou falha de migrações e autoridade desativada. Revalidar antes de qualquer mudança e não usar dados de produção.
- **P1:** captura v3 em dispositivo com GPU física, WebGPU, medição equivalente de FPS e frame time; partida renderizada contínua de 90 minutos, apito audível, cutscenes e recuperação E2E.
- **P1:** câmera em retrato ainda apresenta muito céu e recorte lateral; torcida, gramado e anatomia precisam de inspeção e melhoria adicional. O teste sem overflow não equivale a aprovação estética.
- **P1:** calibrar gols, faltas, colisões, linhas de passe, trajetórias, contato de chuteira e animações em amostras representativas; determinismo entre navegadores, processadores e rede continua pendente.
- **P2:** o clima selecionado pelo fixture gráfico controla a aparência; o worker não o transmite à simulação, que usa `clear` por padrão. Não interpretar uma captura de chuva visual como ensaio físico de chuva sem configuração explícita e validação.

Dados estruturados desta rodada: `docs/operations/pr179-2026-11-30-v3-recovery-fixture-evidence.json`. Relatório consolidado HTML entregue separadamente, com as capturas históricas e as cinco novas capturas reais.
