# PR #179 — Continuidade de clima físico, poças e verificação de 400 seeds (04/12/2026)

## Checkpoint, autorização e integridade
- Base do trabalho: PR #179, branch `fix/audit-vps-ui-20261126`, HEAD remoto original `d1f76330156dcffd6dd01a0eb315b6300998a96b` (árvore `671e5ce27e71ee0694d2fc1b75e8e99aab378e05`). Publicar apenas nesta branch, preservar Draft, jamais fazer merge/deploy produção sem homologação.
- Dispositivos autorizados online: `DESKTOP-U9ID3US` / RTX 4060 Laptop e VPS `jm-fra-01.jogomanager.com`. SentinelX informou 2 hosts ativos em 4 slots e Desktop Commander confirmou dois online. VPS analisada apenas em modo leitura: nenhum systemd failed, /dev/vda1 650GB / 420GB usados / 197GB livres (69%). Nenhuma alteração de TLS, serviços ou dados.
- Índice Git local antes da nova etapa exatamente a árvore remota anterior; `src/routeTree.gen.ts` estava unstaged como arquivo gerado e permaneceu fora do escopo. O checkout local é um checkpoint técnico, não é o commit HEAD remoto.

## P1: 200/200 seeds adicionais no Match Engine original
- `src/game/sim.stress.test.ts` continha um teste de 200 seeds em loop único com timeout de 600.000 ms. Para preservar **cada asserção**, foram feitas 4 cópias temporárias alterando somente o intervalo do loop: 0–49, 50–99, 100–149, 150–199; cada cópia executou exatamente o mesmo corpo de teste original.
- Resultados independentes dos 4 grupos: code 0, cada um com 1 teste agregador (50 partidas e 50 replays completos) aprovado, 0 falhas; durações **153,37 s / 152,49 s / 151,37 s / 151,67 s**. Cobertura dos **200 seeds do original**, 200 partidas completas e 200 reproduções independentes. O teste verifica clock/guard, finalização, bola solta não congelada acima de 5,2s, igualdade de `stats`, `scorers`, `shotMap`, `events` e ticks do replay.
- Arquivos temporários `sim.stress-shard-{0..3}.test.ts` removidos após o verde; original permaneceu inalterado SHA-256 `5A40059047DD397075C0845705ECFFEE99DC3EC44FECD831D48FE425F7B1779A`.
- O outro conjunto `sim-rules-revision.stress.test.ts` já havia sido validado 200/200 seeds no checkpoint anterior. **400 cenários-semente em dois regimes de teste, todos aprovados**. Isso NÃO equivale a uma partida 3D integral renderizada com E2E de 90min, que continua pendente.

## P2: coerência direcional do vento nas partículas de chuva/neve
- Bug encontrado: vento da bola possui `WindVector{x,z,strength01}`, mas o render das partículas GPU/CPU movia o clima somente pelo eixo X usando intensidade visual sem orientação. Ao mudar lado físico do vento, chuva permanecia inclinada na mesma direção.
- `weather-wind-direction.ts`: função pura que normaliza o vetor do motor e preserva o controle de intensidade das preferências gráficas. Fallback histórico para X sem vento válido; segura NaN/Infinity.
- `StadiumWeather.tsx`: uniform vetorial `precipitationWind` em WebGL2, movimentação e inclinação XZ; mesmo vetor XZ no fallback CPU. `StadiumScene.tsx` fornece `sim.wind`. Nenhuma mudança na física autoritativa da bola, no RNG do MatchSim ou na quantidade de partículas.
- `weather-instance-data.ts` suporta orientação 3D das gotas mantendo semântica antiga quando Z=0. TDD RED/GREEN: 3 testes novos e 5 legados, todos verdes, incluindo igualdade de matrizes com o modelo anterior e vento oblíquo.

## P2: ondulações localizadas em poças físicas, sem mais draw calls
- `puddle-ripple-material.ts` preserva material PBR, `alphaMap` e clearcoat, e adiciona no WebGL2 pequena onda radial por `instanceMatrix` e tempo do jogo, com rugosidade local variando em cada uma das 12 poças já instanciadas. Não adiciona mapas, geometria, partículas ou passes de pós-processamento. WebGPU recebe material físico padrão, sem hook GLSL não compatível.
- `Puddles.tsx` reutiliza a malha instanciada, atualiza só o uniform de tempo; `StadiumTurf.tsx` propaga o backend WebGL2. TDD RED/GREEN e regressões: 2 testes novos + 3 anteriores, 5/5 verdes.

## Benchmark real A–B–B–A do vento (sem ondulações)
- NVIDIA GeForce RTX 4060 Laptop, Chrome headless WebGL2 ANGLE/Vulkan, 1280x720, qualidade alta, câmera player, chuva, seed estável `graphics-high-v1`, 15s aquecimento + 30s medição. Duas repetições de A e duas de B:
  - A1: FPS **30,67**, p95 **38,7ms**, 1%low **23,04FPS**, GPU query média **7,20ms**.
  - B1: FPS **29,73**, p95 **40,1ms**, 1%low **22,39FPS**, GPU query média **9,24ms**.
  - B2: FPS **30,13**, p95 **39,4ms**, 1%low **22,33FPS**, GPU query média **9,11ms**.
  - A2: FPS **31,40**, p95 **39,1ms**, 1%low **22,20FPS**, GPU query média **8,78ms**.
- Média A **31,04 FPS** vs B **29,93 FPS**, diferença **−3,56%**. Com apenas 2 medições por grupo não atribuir causalidade nem afirmar regressão definitiva, porém **não houve ganho geral de FPS demonstrado**.
- Captura da versão final com vento direcional **e** ripple `ripple-C1`: **30,23 FPS**, p95 **39,7ms**, p99 **41,8ms**, 1% low **23,33 FPS**, 203,53 draw calls, 233.977 triângulos, GPU query média **7,41ms**, 25/25 assets carregados. Uma captura não é demonstração de aumento de FPS.
- Apenas `/favicon.ico` teve 404, aviso preexistente `THREE.Clock` descontinuado. Nenhum erro de compilação de shader capturado. O zoom da câmera player não permite ver claramente as pequenas ondas das poças, portanto captura comprova renderização/estabilidade, não um salto visual da superfície da água.
- Teste de controle CDP, `about:blank` no mesmo Chrome/ANGLE/Vulkan: **239 intervalos requestAnimationFrame**, média **16,666ms / 60,002 FPS**, p95 **16,7ms**. Não há cap fixo de 30FPS do Chrome. Tempo da cena >30ms, enquanto o GPU timer médio ~7–9ms, sugere custo de CPU, callbacks de Three, submissão ou sincronização, ainda NÃO causalmente isolado.

## Evidências visuais reais

![Antes: chuva sem orientação do vento físico e poças sem ondas](pr179-weather-ripple/rain-player-before.jpg)

![Depois: visual direcional de vento e ripple no shader, mesma câmera e chuva](pr179-weather-ripple/rain-player-after.jpg)

Arquivos são screenshots de Chrome na RTX 4060 durante o benchmark do jogo, não gerados por IA. A posição dos atletas e placar/cena podem variar ao longo da simulação: fotografias ilustram execução em tempo real, não certificam fidelidade temporal quadro a quadro.

## Gates e pendências
- Validações pontuais: 8/8 testes do vento, 5/5 dos materiais e instâncias de poças; TypeScript `tsc --noEmit` exit 0 depois das alterações; ESLint dos 9 arquivos alterados exit 0; build gráfico Vite exit 0.
- **Gates finais aprovados no código desta revisão:** Vitest suíte regular **524 arquivos / 3.338 testes aprovados / 0 falhas / exit code 0 / 244,52 s** (5 novos testes, incluindo vento + ripple); TypeScript `tsc --noEmit` exit 0; ESLint do repositório INTEIRO `eslint . --max-warnings=0` exit 0; build completo Vite/Nitro exit 0; build gráfico Vite exit 0; diff Git sem erros. Logs de execução `work/pr179-weather-ripple-full-vitest.log`, `work/pr179-weather-ripple-full-eslint.log`, `work/pr179-weather-ripple-full-build.log` no computador autorizado.
- **Pendentes após estes testes:** CodSpeed/CI do novo SHA, WebGPU nativo, jogo real em navegadores desktop/mobile, chuva/neve/noite com testes visuais, cena próxima das poças, renderização 90min em tempo real, staging isolado, rollback e 60FPS/p95≤20ms.
- Qualidade visual da anatomia, cabelos, pele, torcedores, céu, iluminação e estádio ainda estilizada. Não declarar entregue um salto fotorrealista nem alegar ganho de FPS que não foi medido. Nenhuma alteração em produção.
