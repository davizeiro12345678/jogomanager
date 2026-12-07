# PR #179: evidência Lighthouse móvel de 7/12/2026

**Diagnóstico somente leitura.** Os números provêm do artefato original `lighthouse-results`, ID `16080002280`, do commit `a000f156d5cf7ebfcca6bcac7acf5b578ff07203`.

Execução: [Quality gates 47864783557](https://github.com/davizeiro12345678/jogomanager/actions/runs/47864783557). O benchmark foi realizado no servidor local de CI `127.0.0.1:4173`, com 3 rodadas em cada uma das 5 rotas.

**Critério preservado:** cada pontuação de performance deve ser >=97/100; uma única rodada abaixo reprova o gate. A mediana não substitui esse critério.

| Página | Rodada | Score /100 | FCP ms | LCP ms | TBT ms |
|---|---:|---:|---:|---:|---:|
| `/` | 1 | 99 | 1321.6 | 1621.6 | 78.0 |
| `/` | 2 | 100 | 1292.8 | 1627.8 | 16.5 |
| `/` | 3 | 96 | 1866.1 | 2475.2 | 27.0 |
| **Mediana `/`** | | **99** | **1321.6** | **1627.8** | **27.0** |
| `/guias` | 1 | 100 | 1080.0 | 1313.0 | 17.5 |
| `/guias` | 2 | 100 | 1062.7 | 1294.9 | 20.0 |
| `/guias` | 3 | 100 | 1061.8 | 1294.9 | 21.5 |
| **Mediana `/guias`** | | **100** | **1062.7** | **1294.9** | **20.0** |
| `/guia-de-scouting` | 1 | 100 | 1009.1 | 1527.3 | 18.0 |
| `/guia-de-scouting` | 2 | 100 | 1096.5 | 1382.4 | 9.0 |
| `/guia-de-scouting` | 3 | 100 | 1094.6 | 1384.1 | 6.0 |
| **Mediana `/guia-de-scouting`** | | **100** | **1094.6** | **1384.1** | **9.0** |
| `/melhores-formacoes` | 1 | 100 | 1081.6 | 1386.5 | 6.0 |
| `/melhores-formacoes` | 2 | 100 | 1072.0 | 1379.6 | 7.5 |
| `/melhores-formacoes` | 3 | 100 | 1066.2 | 1377.3 | 9.0 |
| **Mediana `/melhores-formacoes`** | | **100** | **1072.0** | **1379.6** | **7.5** |
| `/partida-rapida` | 1 | 99 | 1481.1 | 1556.1 | 8.0 |
| `/partida-rapida` | 2 | 99 | 1476.2 | 1551.2 | 7.0 |
| `/partida-rapida` | 3 | 99 | 1476.6 | 1551.6 | 6.5 |
| **Mediana `/partida-rapida`** | | **99** | **1476.6** | **1551.6** | **7.0** |

## Causa imediata da reprovação

- Na terceira rodada da homepage, o desempenho caiu para **96/100**, apesar de obter **99 e 100** nas duas primeiras rodadas. Isso comprova variabilidade na medição, não sua origem.
- Essa rodada teve FCP **1866,1 ms**, LCP **2475,2 ms**, TBT **27,0 ms**, CLS **0,00159**. Não houve grande bloqueio de thread principal na amostra.
- O LCP é a imagem `img.home-hero-image`, em AVIF, com `fetchpriority="high"` e descoberta no HTML inicial. A investigação não deve atribuir o problema à ausência desses recursos.
- Decomposição do LCP na rodada reprovada: TTFB simulado **469,0 ms**, espera antes do carregamento **79,4 ms**, transferência **299,1 ms**, espera para renderizar **1627,6 ms**.
- A auditoria indica oportunidade *estimada* de **260 ms** em recursos que bloqueiam renderização, concentrada no CSS `public-home-styles` de aproximadamente 14 KiB. Isso não é ganho comprovado.
- O bundle `hydrate-app` teve cerca de **32 KiB** estimados de JavaScript não utilizado neste ensaio. Não remover sem testar hidratação, autenticação e a aplicação.
- **Nenhum threshold foi alterado** e não foi realizada otimização de runtime nesta etapa. Qualquer melhoria exigirá benchmark A/B equivalente.

## Próximos gates

1. Examinar rastros do LCP, recursos CSS e agendamento de renderização antes de alterar a página principal.
2. Manter as três rodadas e o mínimo 97; repetir em runners equivalentes, sem selecionar somente a melhor amostra.
3. Verificar hidratação, CLS, FCP, LCP e fluxos de autenticação em desktop e celular reais antes de produção.
4. Analisar métricas de usuários reais separadamente do Lighthouse sintético.

**Estado:** P1 aberto. As demais quatro rotas registraram 99–100 nos ensaios disponíveis. Nenhum merge/deploy de produção foi realizado por esta investigação.
