# PR #179 · Regressão Lighthouse mobile: commit c69c546 (07/12/2026)

**Estado: P1 ABERTO.** Esta é uma análise dos 15 relatórios JSON do artefato original **16087587750** (workflow Quality gates **47881335722**, job **146846821549**). O commit investigado é `c69c5465763890d4f8f1c4f87a32577bc8ecd65d`. São observações do GitHub Actions, não Web Vitals reais nem medições de GPU.

O Lighthouse 12.6.1 executou 3 rodadas para cada uma das cinco rotas públicas com viewport móvel 390×844. A asserção é **pessimista por execução**, e os limites continuam **performance ≥97/100, LCP ≤2.500 ms, TBT ≤200 ms e CLS ≤0,1**. Nenhum orçamento foi reduzido.

## Tabela de resultados brutos

| Rota | Performance nas 3 execuções | LCP nas 3 execuções (ms) | Aprovadas |
| --- | --- | --- | --- |
| `/` | 91, 100, 93 | 3.131,9; 1.610,6; 2.974,5 | 1/3 |
| `/guias` | 100, 100, 100 | 1.229,4; 1.292,3; 1.370,2 | 3/3 |
| `/guia-de-scouting` | 100, 100, 100 | 1.372,0; 1.296,7; 1.368,3 | 3/3 |
| `/melhores-formacoes` | 100, 100, 100 | 1.520,1; 1.518,5; 1.227,0 | 3/3 |
| `/partida-rapida` | 96, 100, 100 | 2.558,6; 1.385,8; 1.229,5 | 2/3 |

**12 de 15** execuções atenderam aos limites; **três reprovaram**, em duas rotas.

## Evidências relevantes e limites causais

- O LCP da home é a imagem `main.football-home > section#home-content > picture > img.home-hero-image` servida em AVIF. A imagem já é descoberta no HTML inicial, com `fetchpriority=high`, sem lazy loading. No pior run, o relatório atribuiu aproximadamente **63% dos 3.132 ms à fase de renderização**. Portanto, alterar apenas a prioridade de download não é solução fundamentada.
- Na `/partida-rapida`, o elemento LCP identificado é o parágrafo do **aviso de consentimento**, não o canvas 3D. Na execução de 2.559 ms, a fase de renderização respondeu por cerca de **82%** do LCP.
- O documento servido na própria máquina teve TTFB próximo de **10–12 ms**; as execuções problemáticas apresentaram TBT entre **0 e 24,5 ms**. Não há prova de gargalo HTTP nem de long tasks como causa suficiente.
- A CSS crítica da home apareceu em `render-blocking-resources` com economia potencial de aproximadamente **160 ms** no pior run. Trata-se de estimativa do Lighthouse e não de ganho reproduzido.
- O mesmo código gerou notas 91/100 e 100/100 para a home. Contenção do runner, pintura/composição, decodificação de imagem, carregamento de fontes, CSS e hidratação são **hipóteses**, não causas comprovadas. Faltam traces de rendering e experimento controlado.
- O CodSpeed **16/16** foi aprovado no mesmo commit, e os outros 13 jobs de Quality Gates passaram. O agregador reprovou corretamente porque o Lighthouse mobile falhou. A aprovação do CodSpeed não elimina este P1.

## Etapas exigidas para correção

1. Capturar performance trace e screenshots comparáveis das rodadas lentas e rápidas; registrar CPU, memoria, Chrome/Node, agendamento, cold/warm cache, estado do consentimento e versão dos assets.
2. Identificar em trace o intervalo efetivo de layout, paint, style, decode, font swap e hidratação; estabelecer causa reproduzível.
3. Aplicar **correção mínima com TDD** e sem ocultar consentimento, remover hero ou enfraquecer qualidade/acessibilidade.
4. Executar no mesmo runner pelo menos três medições por rota, exigir cada uma dentro de **97/100 e 2.500 ms**, comparar antes/depois, documentar riscos e rollback.
5. Reexecutar Quality Gates completo; manter PR #179 em **draft**, sem merge e sem deploy de produção até as evidências passarem.

## Referências de inspeção

- [Quality Gates #47881335722](https://github.com/davizeiro12345678/jogomanager/actions/runs/47881335722)
- [Artefato lighthouse-results #16087587750](https://github.com/davizeiro12345678/jogomanager/actions/runs/47881335722/artifacts/16087587750)
- [CodSpeed #47881335667](https://github.com/davizeiro12345678/jogomanager/actions/runs/47881335667)
- `.lighthouserc.mobile.cjs`, `src/components/home/FootballHome.tsx`, `src/components/home/home-first-paint.css`, `src/components/privacy/ConsentBanner.tsx`

**Validações desta análise:** os 15 JSONs foram extraídos e classificados; painel de análise independente testado em Chromium desktop e celular (navegação, filtros, exportação, detalhes, responsividade). **A aplicação em produção não foi modificada.**
