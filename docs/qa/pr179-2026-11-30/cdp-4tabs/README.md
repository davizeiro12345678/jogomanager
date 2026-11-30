# QA visual CDP 4 abas: 30 de novembro de 2026

**Ambiente observado:** produção pública em `https://jogomanager.com`, não o preview do PR #179 nem homologação isolada. **Branch de código utilizada como base das evidências:** `ab418e14ca0a029aec1dffbd07824d96142780e8` (o site público pode executar código distinto). Dados públicos anônimos; sem autenticação, transações ou segredos.

## Método e amostra

- Chrome `Chrome/158.0.8127.88`, uma única instância headless com **quatro abas CDP** concorrentes (`Target.createTarget`), capturando screenshots reais e resultados via `Runtime.evaluate`, `Runtime.exceptionThrown` e `Network.responseReceived`.
- 12 URLs em larguras de 390px e 1440px, 24 verificações de página, 16 JPEGs e relatório estruturado `audit.json`.
- Páginas: /, /partida-rapida, /new, /auth, /loja, /produtos, /dashboard, /carreira, /match, /multiplayer, /carreiras, /tabelas.
- Início aproximado: `2026-11-30T14:20:02.028Z` (carimbo de término do registro). Cada URL aguardou render de `main` ou até 12 amostras de 650 ms; por isso ausência de `main` pode representar semântica inválida ou um limite de amostragem, não falha definitiva de rede.

## Resultados observados

- 24 navegações sem `Page.navigate.errorText`; nenhuma exceção JS não tratada ou resposta HTTP >=400 capturada **durante a amostra**; 0 documentos com overflow horizontal detectado; 0 skeletons `aria-label="Carregando página"` persistentes ao fim da observação.
- **P1 acessibilidade:** `/loja` **0** `<main>` tanto a 390 quanto a 1440 px; `/produtos` **0** `<main>` nas duas larguras. Todas apresentaram texto e `h1`; não se conclui falha de hidratação. Conferir DOM e versão publicada.
- **P2 acessibilidade:** `/partida-rapida` a 390 px apresentou **2** elementos `<main>` (e 2 títulos de nível 1). Apurar a origem da duplicidade (wrapper e filho ou render transitório).
- **P2 observação i18n:** o Chrome headless foi iniciado sem locale `pt-BR`; houve interface bilíngue em alguns registros. Reexecutar com `--lang=pt-BR` e controle de preferência antes de classificar bug de tradução.
- Este lote não mede FPS, 1% lows, física, precisão tática, arbitragem, 90 minutos de partida, login autenticado, Stripe Sandbox ou multiplayer real. Não substitui CI, staging isolado nem avaliação por GPU física.

## Arquivos e reprodução

- `audit.json`: telemetria por rota/resolução, H1, landmarks, loading, overflow, captura e falhas HTTP/JS.
- `run.mjs`: automação CDP reproduzível (Node 24, Chrome 158), coletada no VPS e sem dependências de Playwright.
- `390-*.jpg` e `1440-*.jpg`: 16 capturas originais. Nomes normalizados ao arquivar; são imagens do site público e não mockups.

## Proteção de deploy e continuidade

Evidências arquivadas em branch própria para não reiniciar CI ou alterar `fix/audit-vps-ui-20261126`. Ainda é necessário reproduzir P1/P2 no preview do **mesmo SHA**, corrigir por TDD, executar os portões do PR, validar backup/restauração e obter revisão independente. Nenhuma alteração foi aplicada em `main`, produção, serviço de segurança ou configuração de memória do VPS.
