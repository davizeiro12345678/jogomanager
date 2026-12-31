# Continuidade PR #179 — armazenamento de consentimento e preview isolado (30/11/2026)

## Base e mudanças
Base 2293c24418119d6b1de59f3272564748b0fab2bb; 11/12 workflows concluídos com sucesso, Match 3D visual evidence em execução na última consulta. Produção observada em 7bfcfea60eef026208c6b2ab38400d0d4acf2c04.
- TDD: SecurityError ao revogar opt-in prévio e QuotaExceededError ao conceder opt-in. Dois testes RED; após alteração 34/34 em 5 suítes. TypeScript, ESLint focado, Prettier e diff check passaram.
- Falha de persistência retorna estado restritivo, tenta remover decisão antiga, mantém coleta opcional desabilitada neste documento, notifica consumidores e mostra erro em vez de sucesso. Não garante revogação persistente se o navegador recusar escrita e exclusão.
- Engine: 132/132 em 10 suítes (regras, simulação determinística, realismo, física de contato, ações, interceptação, CCD, autoridade Rapier, qualidade física). Total deste lote: 166 testes. Não certifica 90 minutos renderizados em GPU física.
- Preview em worktree e cópia independente de node_modules. Primeiro ensaio: banner hidratado, conteúdo principal ausente nos quatro cenários; Vite registrou falha de scanner cloudflare:workers e cache de dependências otimizadas.
- Reensaio com configuração temporária (cacheDir exclusivo e optimizeDeps.exclude cloudflare:workers), quatro contextos Chrome isolados: 4/4 com main acessível, nenhum controle encoberto, nenhum overflow ou exceção JS capturada. Clique real de consentimento e fault injection limitada à chave de consentimento. Erro exibido corretamente. Auth mostrou indisponibilidade por falta de configuração; 503 em /api/public/football-assets nas duas partidas rápidas. Não é homologação integral. Configuração temporária não incorporada porque as duas variáveis foram alteradas juntas. Não incluir mudanças geradas pelo Vite em rotas MCP.
- CodSpeed: comparação direta com SHA fbbdcef sinalizou 65 medições com diferença significativa em hardware diferente, não atribuir ganhos/regressões ao código. [Comparação](https://app.codspeed.io/davizeiro12345678/jogomanager/runs/compare/6b0da585eb09311ca82c3107..6b0db1648070bca8a3f1a4aa).
- GDP requer vinculação da conta MetheTech (account_link_required); DNS Inspector consultado. Context7 consultado sobre opções do otimizador Vite.
- [JSON](../qa/pr179-2026-11-30/consent-storage-isolated-preview.json), 16 JPEGs, scripts e logs no VPS. Pacote SHA256 d122702b22b8f64fa29d915742f8f9505e294e6998de6c4bc3564b61d97d5ed8.

## HOLD
Revalidar CI no novo SHA; isolar variáveis do otimizador; homologar staging com bindings próprios, auth/passkey/MFA, Stripe sandbox, multiplayer 1x1/2x2, 90 min renderizados em GPU física, CSP/GraphQL, backup e restauração. Sem deploy, merge, cobrança, alteração de credenciais, bypass ou relaxamento de gates.
