# PR #179: continuidade de anatomia, vento, torcida e mosaico (04/12/2026)

## Checkpoint e política
- Base remota verificada antes das alterações: `b45d3c425119854460f7bf247033f49194093820`; árvore `333fe654ee7729c57a8c09226e5c4386e1e119a2`.
- Único PR: #179, branch `fix/audit-vps-ui-20261126`, Draft. Não fazer merge nem deploy para produção.
- PC autorizado: `DESKTOP-U9ID3US` / RTX 4060 Laptop; VPS `jm-fra-01` usada em leitura diagnóstica. Healthcheck de segurança da VPS retornou `Result=success` às 23h15 UTC, sem alterações de TLS ou serviços.

## Mudanças auditáveis
1. **P1 IK/apoio/CPU:** `sole-height-projection.ts` substitui a cadeia de objetos temporários e closures do contato da chuteira por projeção escalar da mesma FK XYZ/YXZ. `ground-contact.ts` preserva o perfil anatômico real da sola, pitch, roll, root/support smoothing, ankle correction e gestos. Teste compara **96 poses determinísticas em ambos os pés** com o Three.js e valida erro numérico até 1e-9. RED/GREEN demonstrado. Outros 61 testes de anatomia, chuteiras, marcha e ação passaram.
2. **P2 torcida:** `crowd-seat-position.ts` quebra fileiras artificialmente perfeitas por pequenos offsets determinísticos de profundidade/altura/posição sem novos draws. `StadiumStructure.tsx` calcula uma só vez a variação de cada assento, reusando em pele, camisa e localização, mantendo seeds/paletas.
3. **P2 grama/vento:** `grass-wind-response.ts` suaviza rotação e força do vento nos uniforms GLSL sem interferir na física/IA autoritativa, sem new material por frame e com proteção contra NaN/Inf/dt descontrolado.
4. **P1 mosaico:** captura real da câmera player sob chuva mostrou um painel gigantesco de quadradinhos aparentemente opacos escondendo a torcida atrás do gol. `StadiumCrowdDecor.tsx` substitui o plano vertical e sobredimensionado por duas malhas com rake e limites físicos das arquibancadas via `stadium-tifo-geometry.ts`. `textures/tifo.ts` agora desenha cartolinas individuais com lacunas alfa, irregularidade e orientação, revelando torcida e concreto por trás, mantendo as duas chamadas originais da estrutura de mosaico. TDD RED/GREEN dos alpha gaps (o código original preenchia todo o fundo). Visibilidade real ainda precisa de captura e comparação.

## Benchmark CPU: mesma CPU / Node 26.14.0
- `benchmark-ground-contact.mjs` em diretório de trabalho externo ao repositório; 80.000 cálculos por amostra, 7 rodadas por variante, descarte de 2 warmup, seed `75312065`; execução sequencial **A–B–B–A**.
- A1 mediana 266,7692 ms; B1 232,5491 ms; B2 230,4124 ms; A2 272,1818 ms.
- Médias das medianas A **269,4755 ms**, B **231,4808 ms**: **14,10% menos CPU apenas nessa operação**. Nenhuma inferência automática de FPS. O arquivo `ground-contact-before.bench.ts` é temporário e não deve ser publicado.

## GPU física: Chrome WebGL2/ANGLE Vulkan, RTX 4060 Laptop, chuva, câmera player
- 1280×720, qualidade alta, mesmo seed `graphics-high-v1`, manual=1, warmup 15s, medição 30s, A–B–B–A. Baseline isolada de `git checkout-index` do checkpoint anterior; candidata anterior ao reparo de mosaico.
- A1 30,9667 FPS / p95 39,1 ms / 1% low 22,35 FPS / query GPU média 7,19 ms.
- B1 30,1000 FPS / p95 39,7 ms / 1% low 22,54 FPS / query GPU média 9,34 ms.
- B2 29,6667 FPS / p95 40,1 ms / 1% low 22,02 FPS / query GPU média 9,50 ms.
- A2 29,4667 FPS / p95 40,6 ms / 1% low 22,03 FPS / query GPU média 9,44 ms.
- Média A **30,2167 FPS**, B **29,8833 FPS**, diferença **-1,10%**. Resultado não sustenta melhoria geral de FPS. Possível contaminação de A1 por conclusão de checagens; duas amostras por variante são insuficientes para isolar ruído/termal.
- A configuração de shader/material/câmera muda submissões e triângulos ao longo da partida; não atribuir a diferença diretamente à otimização do contato. Metas 60 FPS, p95≤20 ms e 1% low próximo de 60 FPS ainda NÃO alcançadas.
- Nenhum KTX2 falhou; avisos `THREE.Clock` deprecated e 404 capturado em ambas as variantes; conferir URL do 404. Sem evidência de erro de compilação de shader.
- Pastas originais A1/B1/B2/A2: `C:\Users\user\Documents\Codex\2026-12-04\melhore-os-gr-ficos-o-realismo\outputs\medicoes\sole-visual-{A1,B1,B2,A2}`.

## Diagnóstico e riscos residuais
- O estado da torcida em plano fechado ainda é estilizado; densidade, animação próxima, rostos, iluminação HDR, material de grama e estádios fotorrealistas exigem trabalho futuro sustentado por comparações visuais e frames da GPU.
- Não apagar testes para obter verde; separar os dois testes de estresse excluídos do script oficial; não considerar build/HTTP 200 como homologação.
- **Validado agora**: RED/GREEN da transparência do mosaico e geometria inclinada; screenshot real da RTX 4060 demonstrou a remoção do painel retangular opaco, expondo o fundo da arquibancada. Nova captura `tifo-C1` sob chuva e câmera player: **29,233 FPS, p95 40,6ms, 1% low 21,92 FPS, 203,51 draws, 233.964 triângulos, consulta GPU média 7,78ms (344 consultas)**. Apenas uma execução nesta nova versão, sem alegar ganho de performance. 25/25 assets sem falha; único 404 do `/favicon.ico` e aviso depreciação `THREE.Clock`.
- **Validação de código final**: TDD RED/GREEN nas três frentes, ESLint dos 14 arquivos modificados sem erros, `tsc --noEmit -p tsconfig.json` código de saída 0, build gráfico Vite e build completo Vite/Nitro código de saída 0. Vitest oficial estável **522 arquivos de teste / 3.333 testes aprovados / zero falhas / exit code 0 / 241,60 segundos**, executado sem alterações simultâneas no código de produção. Inclui os testes novos de tifo, mosaico, vento, público e sole FK.
- **Estresse adicional aprovado após o commit:** `sim-rules-revision.stress.test.ts` foi executado integralmente em quatro grupos independentes e complementares: seeds 0–49, 50–99, 100–149, 150–199. Cada grupo: **50 aprovados, 150 não selecionados, exit code 0**, durações 144,97 s / 144,55 s / 143,50 s / 144,97 s. Auditoria automática do conjunto confirmou **200 resultados aprovados, 200 sementes únicas, nenhuma ausente ou duplicada**, com comparação determinística de partida e replay e invariantes de estados. Arquivos de log disponíveis somente no Windows autorizado: `work/pr179-stress-S*.log`. A seleção individual dos grupos não omitiu testes na união das quatro execuções.
- **Pendente**: o outro teste `src/game/sim.stress.test.ts` (200 seeds + replays), CI/CodSpeed no novo HEAD, WebGPU nativo, mobile, cenários noite/neve, E2E autêntico de 90 min, validação de staging e rollback. A aprovação do build não autoriza produção.

## Evidências visuais reais: comparação da mesma câmera

![Antes: mosaico opaco em formato de parede, escondendo a arquibancada](pr179-anatomy-tifo/player-rain-before.jpg)

![Depois: arquibancada visível, cartolinas perfuradas e geometria escalonada](pr179-anatomy-tifo/player-rain-after.jpg)

Capturas da **RTX 4060 Laptop, cenário de chuva, câmera player**, ambas PNG/JPEG do próprio jogo; não imagens geradas ou referências externas. Mudança visual identificável: a parede de quadrados some, substituída por espectadores e setores reais ao fundo. O jogo ainda possui modelos, clima e materiais estilizados.
