# Continuação do PR #179 em 02/12/2026

Base auditada `20e2590dff40a3f439064ad933bd73c770f1a455`. Fase atual de integração dos candidatos de motor, renderização e interface, com o PR em rascunho.

## Correções

| Prioridade | Evidência de origem | Alteração | Limite de validação |
| --- | --- | --- | --- |
| P1 · bloqueio de bola | Com a física v4, dois testes falharam por descartar uma bola descendente durante um contato alcançável e por avaliar dois defensores na ordem da escalação. | A v5 recorta o movimento à faixa de altura jogável, resolve o primeiro contato e ordena as tentativas por fração do passo. A partida rápida inicia com a nova revisão. | A recuperação foi exercitada com Rapier e no integrador de compatibilidade. O teste integral usa dois motores com a mesma seed, registra a revisão no replay e compara o placar. O autoritativo multiplayer tem seu próprio contrato. |
| P1 · céu do estádio | O teste de todas as nuvens que cruzam a emenda falhou no entardecer. O filtro de chuva usava um hook exclusivo do WebGL. | A cópia usa os limites reais da silhueta. O céu nublado tem gradação e nuvens próprias, com o mesmo material básico nos dois renderizadores. | Seis combinações de horário e cobertura passam no teste de continuidade. Desempenho em GPU física depende de medição própria. |
| P1 · dependências | `bun.lock` ainda resolvia `websocket-driver@0.7.5`. A instalação npm já resolvia 0.8.2. | Ambos os lockfiles resolvem driver 0.8.2 e extensions 0.3.0. | Bun 1.4.4 aceitou o lockfile congelado. A instalação do VPS segue inventário e implantação próprios. |
| P2 · gramado | O material das lâminas 3D retornava a mesma cor e rugosidade na chuva e no seco. | As lâminas escurecem e ficam um pouco mais lisas conforme a umidade pelo mesmo material PBR. | Dois testes do material verificam a resposta nos caminhos WebGL2 e WebGPU. |
| P2 · primeira visita | As regras do aviso de privacidade apontavam para um filho do outlet. O aviso fica ao lado do outlet, e a partida tem um `main` intermediário. | Os seletores alcançam o aviso real e usam a altura da navegação de carreira no próprio aviso. | Os testes de regressão cobrem a estrutura. O ensaio em navegador é a prova de disposição visual. |

## Verificação local

- 208 testes em 19 arquivos cobrindo física, replay, worker, recuperação, apito, materiais, navegação, saúde do backend, webhooks e autoridade multiplayer.
- TypeScript, lint dos arquivos editados, build SSR isolado, build gráfico, orçamento absoluto de bundle e `git diff --check` aprovados.
- Auditoria do lockfile npm de produção retornou zero avisos na data da consulta. O aviso oficial sobre o driver está em [GHSA-7487-9gcw-9w8w](https://github.com/faye/websocket-driver-node/security/advisories/GHSA-7487-9gcw-9w8w).
- Campanha anônima na base no Chrome 158 do VPS capturou 85 endereços em 390 e 1440 px. Foram 168 respostas finais 200 e dois 404 esperados do mesmo endereço inválido. O coletor registrou 503 de ativos públicos no preview sem Supabase. Estados carregados sob demanda e hit targets exigem verificação após hidratação.

## Gates de homologação

A homologação pública respondeu com `fb07df1d`, anterior ao candidato. O branch Supabase `staging-release-132` segue com `MIGRATIONS_FAILED`. P0 inclui autenticação, passkeys, MFA, checkout sandbox e webhook, multiplayer autenticado e restauração externa. P1 inclui evidência física e de frame time em GPU dedicada, comparativos do CodSpeed e partida renderizada até o fim. A aprovação de cada gate pertence à revisão efetivamente testada.
