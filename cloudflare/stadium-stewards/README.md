# stadium-stewards: índice de rodadas para validação isolada

**NÃO IMPLANTAR EM PRODUÇÃO AUTOMATICAMENTE.** Este diretório contém um módulo experimental e testes. Nenhum Worker publicado, rota ou Cron Trigger usa esse código.

## Proveniência e limites

- Worker Cloudflare stadium-stewards, versão 87, publicada por API em 25/11/2026, com binding D1 SPORTS_DB. O artefato compilado possui a função importRounds().
- A função não foi localizada no repositório GitHub do PR #179 nem no código atual do projeto Lovable associado. **Recuperar a origem e o processo completo de build antes de integrar este módulo.**
- A consulta atual extrai intRound/intRoundNumber de payload_json, agrupa por parent_id/season/round_key e ordena os grupos. D1 Insights mostrou 83 execuções no período de 05–06/12/2026, com média de 7.503 ms cada.
- O D1 remoto tem cerca de 1,97 GB e registrou SQLITE_NOMEM. A causa específica do erro ainda não foi comprovada. Não foram executadas migrações neste banco.

## Módulo candidato

- installRoundIndex(db): cria duas tabelas auxiliares, índices e triggers para acompanhar eventos e rodadas. As instruções de criação são idempotentes.
- backfillRoundIndexBatch(db,cursor,limit): percorre a tabela original em pequenos lotes por rowid, evitando agregação completa. Ignora apenas conflitos de record_key no preenchimento, preservando as atualizações realizadas pelos triggers.
- readRoundPage(db,limit,offset): consulta as rodadas distintas na mesma ordenação da consulta antiga.

O cursor precisa ser salvo de forma durável por um orquestrador de **staging** após cada lote concluído. Um lote interrompido pode ser repetido. O indicador db_changes conta modificações do D1, **inclusive as produzidas pelos triggers**, e não o número de eventos adicionados.

## Verificações realizadas

- Node.js 26.14.0 com node:sqlite: 6/6 testes, incluindo equivalência de conteúdo e ordenação, duplicatas, nulos, zero à esquerda, upserts que atualizam apenas payload_json, exclusões, mudanças de categoria e liga, backfill concorrente, idempotência e uso do índice de expressão.
- Wrangler 4.169.1 com D1 **local e isolado**, vinculado somente ao localhost: HTTP 200, consulta antiga e nova equivalentes e igualdade mantida após UPDATE/DELETE.
- Caso de base fria: 5 eventos processados por cursor, grupos equivalentes antes e depois de alterar e excluir eventos. O teste também revelou e permitiu corrigir uma métrica enganosa que confundia efeitos dos triggers com inserções diretas.
- Não existe evidência de ganho de desempenho medido no D1 de produção. O benchmark anterior em SQLite em memória não é extrapolável.

## Condições para integrar

1. Identificar o projeto-fonte exato e o build que produziram stadium-stewards, incluindo autenticação, Stripe, catálogo, assets, D1, R2 e handlers de Cron.
2. Preparar staging isolado e cópia sanitizada/representativa do D1. Não compartilhar dados reais dos usuários na fixture.
3. Testar criação dos triggers e índices somente em staging e medir amplificação de gravações, armazenamento e eventual contenção.
4. Verificar backup e restauração, registrar a versão do Worker implantado, rotas, triggers, bindings e procedimento de rollback.
5. Executar o preenchimento por lotes pequenos e cursor persistente com verificações de hash, grupos, paginação, zeros à esquerda, finais e nulos.
6. Integrar a consulta materializada atrás de uma flag **desativada por padrão** no código-fonte recuperado. Executar E2E de autenticação, pagamentos, salvamentos e partidas.
7. Medir em staging as latências p50/p95/p99, D1 rows_read, escrita, erros 500, SQLITE_NOMEM e recuperação de falhas, incluindo testes de rollback.

## Reversão

Antes de retirar os índices auxiliares, desabilitar a flag de leitura materializada e verificar que nenhuma rota utiliza as tabelas. Remover triggers somente após parar os leitores dependentes. **Não executar DROP em produção automaticamente.**

Fontes:

- https://developers.cloudflare.com/d1/sql-api/sql-statements/
- https://developers.cloudflare.com/d1/best-practices/query-d1/
- https://developers.cloudflare.com/d1/best-practices/use-indexes/

## Ponte de leitura com rollout controlado (06/12/2026)

O arquivo round-query.mjs implementa readImportRoundBatch(db,limit,offset,env) para preparar a substituição do SQL pesado de importRounds(), **sem alterar o Worker publicado**.

A leitura indexada requer simultaneamente: (1) variável STADIUM_ROUND_INDEX_READS com valor exato enabled, (2) tabela sportsdb_round_index_state criada por installRoundIndex(), (3) linha singleton=1 com phase='validated', marcada **somente depois** de comparar a consulta materializada com a consulta original em staging.

Sem a flag, com tabela ausente, ou com phase='building', a consulta antiga é preservada. Erros inesperados no D1, como SQLITE_NOMEM, são propagados para observabilidade em vez de escondidos por outra leitura pesada. A resposta do adaptador inclui strategy (legacy/indexed) para instrumentação e testes.

installRoundIndex() cria a tabela de estado e inicializa phase='building' por INSERT OR IGNORE. Reexecutar a instalação não redefine phase='validated'. O método **não ativa a flag** nem marca o índice automaticamente como validado. O passo final de validação deve ser explícito no orquestrador de homologação, após checagem de todos os grupos e verificação de cursor persistido.

### Proveniência confirmada do Worker implantado

A API Cloudflare da versão 87 (25/11/2026, publicação por API) devolve 260 partes multipart. importRounds() aparece em dois módulos:

- _chunks/sportsdb-cloudflare.server.mjs, aproximadamente 28 KB, com marcador de compilação src/lib/sportsdb-cloudflare.server.ts.
- _ssr/sportsdb-cloudflare.server--PM2CbPl.mjs, aproximadamente 33 KB.

Esses módulos são **artefatos compilados**, não a implementação TypeScript original editável. O arquivo de origem não foi encontrado no HEAD atual, na main ou nos snapshots históricos do Lovable examinados. Não publicar os módulos recuperados isoladamente como um Worker completo; a versão 87 também inclui autenticação, SSR, Stripe, assets e outras dependências.

### Evidências do rollout somente local

- 8 testes do adaptador passaram: modo desligado, schema ausente, backfill incompleto, ativação após validação, rollback imediato, flags inválidas, propagação de falhas inesperadas do D1 e validação de paginação.
- 6 testes anteriores do índice e 39 do importador permanecem no projeto.
- Wrangler 4.169.1 e D1 local: cinco respostas HTTP 200 para /before, /install, /backfill, /validate e /rollback, com resultados equivalentes à consulta antiga.
- A aplicação local da flag só mudou a estratégia para indexed depois de phase='validated'; retirar a flag retornou para legacy sem mudança de schema.
- Nenhuma versão remota do Worker, D1 de produção ou DNS foi modificada.

**Próximo gate:** recuperar integralmente o projeto-fonte que gera stadium-stewards, integrar esse adaptador a importRounds(), preparar banco de staging separado com backup testado, executar backfill com cursor durável e só então validar as rotas e o desempenho real. Uma economia de 2.345 vezes no benchmark de SQLite em memória não constitui uma medição de produção.
