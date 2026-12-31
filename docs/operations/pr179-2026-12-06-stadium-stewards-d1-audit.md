# PR #179 | Diagnóstico D1 do stadium-stewards (06/12/2026)

## Status

- **P1, causa da consulta onerosa localizada; correção ainda não integrada.**
- Worker implantado: `stadium-stewards`. A função `importRounds(offset, limit, deadline)` aparece no script servido pela API Cloudflare, mas não foi localizada no código-fonte do PR #179 em `e0975e90`.
- O Worker implantado contém duas ocorrências empacotadas da função. Não substituir o script manualmente nem publicar uma implementação reconstruída sem identificar o build original.

## Evidências obtidas por leitura

- Cloudflare D1 Insights, janela 05/12 18h UTC até 06/12 18h45 UTC: consulta sobre `sportsdb_records` executada 83 vezes; duração total 622.787,87 ms, média 7.503,47 ms por execução.
- SQL implantado extrai `$.intRound` ou `$.intRoundNumber` do JSON em `payload_json`, agrupa por `parent_id`, `season`, `round_key`, ordena por número e depois por texto, e aplica `LIMIT` e `OFFSET`.
- Banco D1 `grwtww`: aproximadamente 1.969.307.648 bytes no momento da inspeção. A origem exata do erro `SQLITE_NOMEM` continua não comprovada.
- Em testes posteriores, consultas de metadados ao D1 retornaram HTTP 500. Interromper sondagens pesadas até estabilizar o banco.
- Separadamente, o `sportsdb-importer` registrou 79 respostas HTTP 403 nas últimas 24 horas observadas. O bloqueio pelo provedor não é resolvido por esta otimização.

## Benchmark isolado, reproduzível

Executar: `node scripts/benchmark-stadium-rounds-query.cjs` (Node com suporte a `node:sqlite`).

- Hardware: computador Windows conectado; banco SQLite em memória, **não** D1 Cloudflare.
- Fixture determinística: 120.000 eventos e 9.760 rodadas distintas; cinco offsets comparados com `assert.deepStrictEqual`.
- Consulta original: mediana 129,376 ms, mínimo 124,505 ms, máximo 136,130 ms (nove amostras).
- Consulta materializada: mediana 0,057 ms, mínimo 0,057 ms, máximo 0,059 ms (nove amostras).
- Razão das medianas: aproximadamente 2.269,8 vezes no experimento sintético. **Não extrapolar esse fator para produção.**
- Não inclui escrita de índices, ingestão, construção inicial, migração histórica, rede, CPU de Worker, distribuição de dados nem limites do D1.

## Proposta de substituição com controles

1. Recuperar o repositório/origem real que constrói `stadium-stewards` e mapear suas rotas, Cron Triggers, D1 bindings e segredos sem expô-los.
2. Criar tabela materializada de chaves de rodada `(parent_id, season, round_key)`, com unicidade, alimentada no mesmo fluxo que insere `event_index`.
3. Fazer backfill incremental por cursor persistente e lotes pequenos com verificação de utilização/latência, evitando `GROUP BY json_extract()` completo no D1 de 1,97 GB.
4. Testar equivalência de linhas, nulos, inteiros, textos como finais, zeros à esquerda, ordenação, paginação e atualizações.
5. Implantar em staging isolado com leitura paralela e comparação de hashes; não destruir a origem nem migrar produção diretamente.
6. Medir D1 `rows_read`, latência p50/p95/p99, memoria, erros 500, falhas do Cron e consistência de importação com rollback da flag de leitura.

## Limitações e autorização

- Nenhuma atualização de banco D1, DNS, Worker implantado, configuração de triggers, merge ou deploy de produção foi aplicada nesta investigação.
- Benchmarks locais comprovam a vantagem da leitura pré-materializada sob as condições do experimento, não a eficácia no ambiente real.
- DNSSEC permanece `pending`, backup externo segue condicionado, e não há segunda origem independente certificada.

## Correção separada já versionada

- `e0975e90`: backfill histórico do ledger de chamadas executado uma vez.
- `98824364`: cooldown de 401/403 registrado no ledger, resistente à sobrescrita da tabela `__paused__`; 39/39 testes locais aprovados.
