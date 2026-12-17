# PR #179 — consentimento, hidratação e segurança — 30/11/2026

## Checkpoint
- Baseline CI: fbbdcef25550d9d8945fc4f374b143aac034c8ee (12/12 workflows aprovados, CodSpeed concluído).
- Produção observada: 7bfcfea60eef026208c6b2ab38400d0d4acf2c04; candidato permanece Draft/HOLD.
- Chrome CDP via Gateway, quatro abas, 390/1440 px, locale explícito PT-BR/EN-US; sem contas reais.
- Em produção, hit-testing confirmou nove controles encobertos (5 partida rápida, 3 auth, 1 loja); após escolher só o essencial, nenhum. Desktop da partida rápida registrou um main visível e outro sem largura; após interação ficou um. Não atribuir automaticamente a duplicação a uma falha de hidratação: verificar árvore de acessibilidade e streaming.
- Causa: banner fixo sobre controles e reserva de espaço fixa, textos de consentimento em PT.
- Implementação: aviso mobile em fluxo antes do outlet, desktop flutuante com reserva baseada na altura real (ResizeObserver), localização PT/EN/ES, mantendo bootstrap SSR e exigência de consentimento explícito.
- RED 3 falhas esperadas; GREEN 32/32; TypeScript, ESLint focado, Prettier e diff check passaram. Outras oito suítes da engine: 47/47 testes (replay, IA tática, contato dos pés, poses, pré-jogo, workers, cutscenes e KTX2).
- Preview local: zero controles encobertos detectados nos quatro ensaios, mas falhas do cache de otimização de dependências Vite e hidratação incompleta. Sem aprovação E2E. Repetir com dependências/cache realmente isolados e staging no SHA final; verificar CLS/LCP e o deslocamento intencional do aviso mobile.
- JSON completo: [consent-hit-testing.json](../qa/pr179-2026-11-30/consent-hit-testing.json). 8 JPEGs produção + 5 JPEGs preview, scripts e JSON arquivados no VPS. SHA256 do pacote: c1b90fbc45e93ba4f67a7d9e421c49e757ed92b1b52ca88ffd8d53586b797f3a.

## Segurança e bloqueios
- NPMScan/OSV: 978/978 dependências consultadas para vulnerabilidades conhecidas, zero reportadas; somente 100 com verificação detalhada de licença/scripts, auditoria parcial.
- AttackerView: 26 verificações aprovadas, 4 avisos (CSP, SPF soft-fail, X-XSS-Protection obsoleto, MTA-STS no endpoint consultado). Verificar host correto de MTA-STS e remetentes antes de alterar DNS.
- Cloudflare lista zona ativa; DNSSEC aparece pending no painel, enquanto a verificação externa indica validação. Reconciliar estado antes de alterar DS/DNS.
- Supabase de produção: advisories agrupados, 38 INFO sem política RLS, 26 WARN GraphQL anon, 49 WARN GraphQL authenticated, 1 WARN função SECURITY DEFINER executável. São sinais de revisão, não prova de vazamento. Não ampliar permissões nem executar mudanças em produção. Staging isolado não listado no conector.
- Stripe: contextos de teste existem; checkout, webhook e entrega idempotente ainda sem teste integral neste lote.

## Próximos gates
1. CI completa/CodSpeed/Lighthouse do novo SHA e preview com instalação limpa, navegação autenticada, teste de zoom, keyboard/focus, consentimento negado e storage indisponível.
2. Confirmar duplicação de landmark visível/acessível e SSR/hidratação sem interferir no streaming; ampliar i18n e rotas.
3. Partida completa 90 minutos, arbitragem, teleporte, física/IA, animações, GPU real e multiplayer 1x1/2x2.
4. Staging Supabase/Stripe isolado, RLS e revisão de GraphQL/funções, backup/restauração e revisão independente.
5. Sem merge/main, deploy, cobrança, alteração de segredos, relaxamento de limites ou manipulação de evidências.
