# PR #179 — correção delimitada da oclusão da cobertura

**Estado:** Draft/HOLD. Base: `12ada4eef61f2d349e66ee4a9a847b9ae53a6376`. Sem novo PR, merge na main, deploy ou credenciais.

## Causa reproduzida
A câmera de transmissão horizontal (posição aproximadamente [0,37,68], FOV 45°) projeta o terço inferior da imagem através do topo da cobertura próxima. Raycasts com THREE atingiram a caixa da placa em coordenadas NDC inferiores para anéis 3–7. A captura do HEAD anterior mostrou uma faixa cinza uniforme de 97 pixels na fixture de 1280×720.

## Implementação
A cobertura próxima +Z e seu forro saíram da fusão estática para um grupo dinâmico controlado por visibilidade; vigas, cantos, paredes e outras coberturas permanecem em StaticBatch. Uma função pura mantém o teto em câmeras internas, baixas, voltadas às arquibancadas e na torre manual alta. Só oculta a placa que atravessa a lente externa elevada apontada ao campo. Não muda física, regras, estado autoritativo ou replay.

## TDD e QA
- RED documentado: teste novo começou sem o módulo e falhou; um segundo teste reproduziu o erro de visibilidade da torre alta.
- GREEN: 8/8 testes específicos, 13/13 combinados de câmera/estrutura, e 86/86 regressões (12 suítes incluindo bola/CCD, contato, passes, IA tática, árbitro e Worker).
- ESLint focado sem warnings, TypeScript `tsc --noEmit`, `git diff --check` e `npm run graphics:build` aprovados.
- A/B local na mesma seed `graphics-broadcast-v1`, preset média, canvas 1280×720, renderizador SwiftShader: faixa cinza 97 → 0 pixels; zero exceções JS ou HTTP em ambas as amostras. Bola mantida em [−7.09,5.36,0.12], placar 0–0, posse home.
- Foto auditável neste commit: `docs/qa/pr179-2026-12-01/roof-before-after.jpg` (SHA256 6590488fd603a605c404a409296d2e70c19ddd13477107a7044b4cb62084021e); PNGs brutos em ambiente de QA: /home/jmadmin/pr179-audit-current-20261201/.qa-camera-broadcast/{baseline,candidate}.png.

## Risco residual e limites
Após a remoção da placa cinza, vigas e torcedores da arquibancada próxima ainda aparecem na borda inferior. **Não** considerar a câmera inteiramente resolvida. A/B é renderização CPU SwiftShader, sem homologação de GPU física ou benchmark FPS comparável. Verificar CI, draw calls e regressões visuais em outros modos antes de merge/deploy.

## Auditoria pública anônima
Quatro processos Chrome, 69 rotas × duas resoluções: 138 screenshots/HTTP200, 0 exceções JS/falhas de rede/overflow na amostra, 11 observações de possível sobreposição e 24 sem main nativo. Evidências originais na VPS `/home/jmadmin/pr179-route-qa-12ada`; fluxos autenticados e rotas parametrizadas não estão integralmente cobertos. Tratar hit-test como suspeita, não defeito confirmado.

## P0 ainda em aberto
Staging Supabase Auth e Stripe, multiplayer autenticado 1×1/2×2, restauração externa testada, 90 minutos renderizados com replays e validação GPU física. Não aliviar gates de CodSpeed ou testes.
