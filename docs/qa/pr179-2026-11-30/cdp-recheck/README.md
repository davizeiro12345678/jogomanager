# PR #179 — rechecagem Chrome com quatro abas, 30/11/2026

**Proveniência:** produção pública `https://jogomanager.com` e Chrome 158 em `jm-fra-01`, sem autenticação. Este artefato **não** é uma captura de staging/preview do SHA `6ee4e4a939b5af017bc37955b2861a7dbb6d9ce5`.

## Execução

- 4 sessões CDP concorrentes, Chrome headless, 390 × 844 e 1440 × 900, 4 rotas: `/loja`, `/produtos`, `/partida-rapida`, `/perfil`.
- 8 combinações e 8 JPEGs verdadeiros, com DOM consultado aos 900, 2300, 4900 e 8200 ms após `Page.navigate`.
- Configuração `--lang=pt-BR` e `Emulation.setLocaleOverride(pt-BR)`; isso **não fixa automaticamente Accept-Language/navigator.languages**.
- Sem erros HTTP >=400 nem exceções não tratadas capturados pela amostra. Não significa ausência global de erros.

## Anomalias reproduzidas em produção

- **P1**: `/loja`, `/produtos` e `/perfil` chegaram ao estado visivelmente renderizado com **0 `<main>`** em ambas as larguras.
- **P2**: `/partida-rapida` chegou a **2 `<main>` e 2 `<h1>`**, sendo os títulos em idiomas diferentes em pelo menos uma captura de DOM.
- **P2 i18n / investigar**: em páginas client-rendered, `html.lang` assumiu `en` apesar da configuração de locale do Chrome; parte do conteúdo permanece em português. Investigar Accept-Language, preferências persistidas e SSR/client antes de atribuir bug.
- O header `GET /api/health` coletado separadamente expôs release público `7bfcfea60eef026208c6b2ab38400d0d4acf2c04`, distinto do commit alvo `6ee4e4a939b5af017bc37955b2861a7dbb6d9ce5`. Portanto, **não confundir código do PR com a versão em produção**.

## Limitações / próximos gates

Os testes fonte de `src/pages/public-landmarks.test.ts` inspecionam retornos condicionais e não reproduzem SSR/hidratação em runtime. As verificações acima não cobrem login real, Stripe, física 3D, GPU física, 90 minutos, multiplayer, backups nem fluxos autenticados. Reproduzir com preview fixado no mesmo SHA, inspecionar DOM final + React hydration em runtime e corrigir causas concretas com testes browser-based. Não aplicar deploy/merge com base nesta evidência.

**Arquivos:** `recheck.json`, 8 JPEGs reais, este README. A execução bruta e o script também permanecem no VPS em `/home/jmadmin/pr179-live-audit-20261130/recheck/`.
