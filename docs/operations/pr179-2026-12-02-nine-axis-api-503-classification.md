# PR #179: auditoria HTTP 503 no eixo de rede (02/12/2026)

Base: 1388e55d060d984404403d6f3f627578860ad8f9. PR continua Draft/HOLD, sem merge ou deploy.

## Evidência
O artefato pr132-nine-axis-qa na revisão base registrou 23 avisos de runtime, incluindo HTTP 503 de /api/public/football-assets, mas 0 falhas no eixo de rede. O preview anônimo não tinha variáveis públicas Supabase. Isso não prova defeito em produção.

Causa: o listener só incluía respostas não-2xx para js/css/wasm e KTX2 obrigatórias; requestfailed não é emitido quando uma API responde HTTP 503 normalmente.

## Correção delimitada
O classificador registra respostas HTTP 5xx de /api/ na mesma origem como categoria api-5xx, severidade warning, e expõe a contagem network.metrics.unavailableApiResponses. Preserva erros de KTX2 obrigatórias e assets, sem considerar 401/403/404 de API ou recursos externos como indisponibilidade local. Nenhuma credencial, migration, limite Lighthouse/CodSpeed, recurso de jogo ou backend foi alterado.

## TDD e verificação
RED: teste inicial falhou com ERR_MODULE_NOT_FOUND.
GREEN: oito testes Node aprovados (inclusive servidor real HTTP 503 em loopback), Prettier, ESLint e Node --check focados, git diff --check. O workflow imutável do PR executa o teste novo. Essas verificações são locais e não certificam o novo SHA até a nova CI concluir.

## Pendências e riscos
O branch Supabase staging-release-132 foi observado com MIGRATIONS_FAILED; não homologar auth/Stripe antes de confirmar schema, RLS e contas sintéticas. A função privileged mutate_player_career contém checagens de auth.uid/MFA/revisão; o alerta automático SECURITY DEFINER não prova exploração isoladamente.
P0: Auth/MFA/passkeys, Stripe sandbox/webhooks, multiplayer autenticado 1x1 e 2x2, restauração externa.
P1: câmera do estádio com estruturas próximas residuais, partida 3D completa com replay, física e animações em GPU real.
P2: rota-a-rota hit tests, landmarks, mensagens 503 do preview.
Proibidos force push, novo PR, merge, deploy e alteração de limiares para fazer gate passar.
