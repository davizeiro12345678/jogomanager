# PR #179 — continuidade deterministica das nuvens e QA visual (02/12/2026)
Base: 9f953e8f5641891f50f6aad6a396804ce417034d; branch fix/audit-vps-ui-20261126. PR Draft/HOLD sem merge nem deploy.

## Causa e correcao
A textura panoramica desenhava copias de cada nuvem nas bordas com o RNG continuando a avancar. Puffs, posicoes, raios e sombras eram diferentes entre os dois lados, abrindo costura visivel ao girar a cupula.
A correcao define seed local para cada nuvem e a repete em x +/- largura com o mesmo fluxo de numeros aleatorios. Nao adiciona geometria, desenhos por quadro ou simulacao nao-deterministica.

## TDD, regressao e limitacoes
RED: teste de correspondencia dos puffs na textura 1024px falhou (0 grupos identicos) antes da mudanca.
GREEN: 25/25 testes focados de ceu, gramado, ambiente e material passaram. 75/75 testes adicionais passaram (fisica, IA tatica, contato chuteira, regras, replays e estrutura da camera).
TypeScript --noEmit, ESLint focado, build Vite do benchmark grafico e git diff --check aprovados.
Chrome 158 SwiftShader na fixture graphics-broadcast-v1: 3 cenas (TV diurna, cinema noturno, lateral entardecer) renderizaram em ambas as revisoes; Canvas 1280x720, Worker ativo, 0 JS exceptions e 0 HTTP errors.
Fotos reais pareadas nesta pasta docs/qa/pr179-2026-12-02/. Nuvens ficam fora do campo visual dessas lentes. As imagens nao certificam a costura de nuvens; a prova direta e o teste de geometria. Sem benchmark comparavel em GPU fisica.

## Auditoria das rotas publicas
Quatro processos Chrome independentes, 69 rotas estaticas x 2 resolucoes = 138 capturas. HTTP 200 em 138/138, zero JS exceptions, erros de rede, erros HTTP ou overflow horizontal na campanha.
Nove vistas com candidatos a hit-target bloqueado; 24 observacoes sem 1 unico main. Esses detectores nao provam 9 ou 24 bugs; o ambiente alvo era producao, nao candidato PR. Capturas originais no VPS /home/jmadmin/pr179-route-qa-20261202.

## Pendencias / gates
P0: staging Supabase migration, Auth/OAuth/MFA/passkey, Stripe sandbox/webhooks e multiplayer autenticado 1x1/2x2, backup externo e restauracao.
P1: partida 3D continua renderizada 90 min em hardware fisico, IK/anatomia, fisica de jogadores e bola com replay deterministico, realismo do gramado, torcida e camera residual.
P2: repetir clicks/foco reais nas 9 views e landmarks em quatro motores de browser quando disponiveis.
A CI do commit base tinha 11/12 aprovados; o gate Supabase falhou ao baixar imagem de container no GHCR com EOF. O novo SHA requer validacao propria. Nao afrouxar controles Lighthouse/CodSpeed.

Sem alteracoes em producao, banco, segredos, SSH, kernel, containers, pagamentos ou branch main.