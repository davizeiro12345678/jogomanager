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
