# Auditoria visual e acessibilidade — 01/12/2026

## Identidade e critérios
Base d5d9f78d40e25ddcff595e883c86854045ca46ba. PR #179 em Draft/HOLD; não executar merge, deploy, mudanças de staging, nem alterar credenciais. Testes TDD em worktree separado `/home/jmadmin/pr179-chatgpt-quicklive-a11y-20261201`.

## Defeito corrigido
O nome acessível da partida rápida, depois de JOGAR, continha um prefixo fixo em português (`Partida rápida:`) mesmo em interface inglesa. Agora usa o rótulo traduzido existente `t("quick.title")` e conserva os nomes dos dois clubes. Teste dedicado RED confirmado antes da mudança; GREEN e regressões 22/22 em 4 suítes, TypeScript, ESLint focado, Prettier e git diff --check aprovados.

## Navegador real — dois contextos após consentimento
Google Chrome 158, 390×844 PT-BR e 1440×900 EN, com SwiftShader em preview anônimo isolado. Clique real em `Só o essencial`/`Essential only`, decisão persistida `analytics=false` e `telemetry=false`, banner invisível antes do início da partida. JOGAR/Play abriu canvas válido 376×835 e 1415×891, respectivamente. Nome acessível em inglês confirmado como `Quick match: Athletico Paranaense x Atlético Mineiro`. Em ambos: zero exceções JS, zero falhas de rede e zero overflow; as partidas não foram acompanhadas por 90 minutos contínuos.

## Erros e limites
Preview não configurado devolveu HTTP 503 em /api/public/football-assets; arquivos KTX2 hospedados pelo serviço de assets responderam 404 no preview, incluindo grass_rough.ktx2. O mesmo grass_rough.ktx2 devolveu HTTP 200 no domínio público de produção. Não atribuir o 404 à produção nem ocultar a falta de bindings do preview. Não certifica GPU física, física/IK completa, multiplayer autenticado, Stripe, recuperação de backups ou produção.

## Auditoria maior
Em outro worktree isolado, quatro contextos Chrome (PT/EN, 390/1440) percorreram 10 rotas cada; uma interação adicional JOGAR no mobile. Foram 41 JPEGs, zero exceções JavaScript e overflow na amostra, 41 elementos principais visíveis. Sete respostas HTTP 4xx/5xx capturadas (seis 503 de catálogo, um 404 de asset) e candidatos a controles cobertos requerem hit-test especializado. Script e JSON de auditoria preservados em `/home/jmadmin/pr179-chatgpt-visual-20261201/.chatgpt-qa-20261201`. Artefato `chatgpt-visual-qa-20261201.tar.gz` 1,7MB, SHA256 `9d6a1a11c62a05e943b2b896d4f43221a459bdf08810d3d9daf6980ed221ca7f`. Fotos e scripts originais permanecem no VPS; relatório HTML nativo do ChatGPT usa fotos reais previamente anexadas e distingue amostras anteriores.

## Gate
Qualquer novo commit substitui o SHA previamente aprovado nos 12 workflows: reexecutar CI, CodSpeed, CodeQL e QA visual no novo HEAD antes de promover o PR. Não alegar ganhos de FPS sem medição em hardware equivalentes.
