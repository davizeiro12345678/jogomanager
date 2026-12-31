# PR #179 — QA visual e divergência de produção em 30/11/2026

## Identidade e abordagem
- Branch de integração: `fix/audit-vps-ui-20261126`; SHA observado na investigação `6ee4e4a939b5af017bc37955b2861a7dbb6d9ce5`.
- Produção publica `https://jogomanager.com`: o endpoint `/api/health` relatou `release.commit=7bfcfea60eef026208c6b2ab38400d0d4acf2c04`. **Não é o PR atual.**
- Auditoria CDN pública anônima com Chrome/158.0.8127.88, quatro abas CDP, duas resoluções (390 e 1440 pixels), oito combinações, quatro amostras de DOM por rota (900, 2300, 4900 e 8200 ms).
- [8 capturas reais e JSON integral em branch de evidência](https://github.com/davizeiro12345678/jogomanager/tree/evidence/pr179-cdp-recheck-20261130/docs/qa/pr179-2026-11-30/cdp-recheck/), commit `507f37998fec139bba1f4dfe1ca07217d8f105aa`.

## Diagnóstico com comparação real de fontes
- **P1 loja/produtos/perfil**: no SHA de produção `7bfcfea`, os componentes destas páginas não possuem `<main>` nos estados públicos observados. No SHA do PR `6ee4e4a939b5af017bc37955b2861a7dbb6d9ce5`, `LojaPage`, `ProdutosPage` e o estado sem carreira de `PerfilPage` já possuem `<main>`. A divergência de release explica a ausência de landmarks sem exigir patch novo às cegas. A reprodução em preview do SHA do PR ainda é necessária.
- **P2 partida rápida**: produção apresentou dois `<main>` com títulos em idiomas diferentes após carregamento. Os ramos `started` e `!started` de `QuickMatchPage` no PR são mutuamente exclusivos e cada um contém um `<main>`. **A causa da duplicação no DOM em runtime não foi identificada**; testar SSR/hidratação/Outlet/duplicação antes de modificar a árvore.
- **P2 idioma**: algumas capturas apresentam `lang=en` e texto PT/EN misturado. O Chrome headless foi iniciado com `--lang=pt-BR` e `Emulation.setLocaleOverride(pt-BR)`, mas não fixou necessariamente `Accept-Language` e `navigator.languages`. Não classificar como falha definitiva de tradução sem teste controlado de preferências e persistência.

## Regression tests e verificação real
- Ampliado `src/pages/public-landmarks.test.ts`: agora inclui `/loja`, `/produtos` e os dois estados da partida rápida, preservando os testes já existentes de cadastro, contato e perfil vazio.
- Com instalação isolada por `npm ci --ignore-scripts` respeitando `package-lock.json`: Stripe SDK **23.2.0**, default API `2026-11-18.endive`, TypeScript `tsc --noEmit --pretty false` aprovado, ESLint do arquivo alterado aprovado, `Vitest` dos testes de landmarks e Stripe **13/13 aprovados**, `git diff --check` aprovado.
- Um erro TS2322 inicial foi causado por dependências emprestadas de outro checkout com Stripe SDK **23.1.0** e API `2026-10-28.endive`. Descartada alteração de código com base em dependências erradas; a instalação correta resolveu o erro. O manifesto e lockfiles não foram modificados.
- Esses testes **são estáticos** e não demonstram por si sós correção de hidratação/browser. A produção não foi alterada.

## P0/P1 ainda bloqueados
Stripe Sandbox com webhook assinado e concessão idempotente de ponta a ponta; Auth/OAuth/passkeys/MFA/RLS/persistência; multiplayer autenticado 1×1 e 2×2; backup externo com restauração criptográfica; Match 3D completo em GPU física, física/arbitragem/IA, cutscenes e benchmarking de caudas; revisão do gate Lighthouse/CI no novo SHA, CSP estrita e plano de rollback. Preservar PR em Draft/HOLD. Não fazer deploy ou merge por aprovação de teste de fonte.
