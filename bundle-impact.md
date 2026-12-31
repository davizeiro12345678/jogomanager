# Bundle impact: baseline vs candidate

Comparação de builds com a mesma máquina e configurações. **Números de código transferido estimado**, não LCP, INP, FPS ou tempo real de carregamento. Total inclui chunks lazy e não representa o download inicial.

| Métrica | Antes | Depois | Redução (+) / aumento (−) |
|---|---:|---:|---:|
| JS emitido total raw (inclui lazy) | 7723.8 KiB | 7760.1 KiB | -0.47% |
| JS emitido total (gzip) | 2560.0 KiB | 2574.2 KiB | -0.55% |
| JS emitido total (Brotli Q6) | 2416.9 KiB | 2430.1 KiB | -0.55% |
| Página inicial startup (gzip) | 163.7 KiB | 163.7 KiB | -0.01% |
| Página inicial startup (Brotli Q6) | 155.2 KiB | 155.2 KiB | -0.01% |
| Nova carreira startup (gzip) | 421.0 KiB | 421.1 KiB | -0.01% |
| Nova carreira startup (Brotli Q6) | 398.7 KiB | 398.7 KiB | -0.01% |
| Partida rápida startup (gzip) | 177.8 KiB | 177.9 KiB | -0.05% |
| Partida rápida startup (Brotli Q6) | 168.5 KiB | 168.5 KiB | -0.04% |
| Lobby multiplayer startup raw | 1370.5 KiB | 1370.7 KiB | -0.02% |
| Lobby multiplayer startup (gzip) | 457.6 KiB | 457.8 KiB | -0.03% |
| Lobby multiplayer startup (Brotli Q6) | 432.6 KiB | 432.7 KiB | -0.03% |
| Match 3D startup (gzip) | 575.4 KiB | 577.4 KiB | -0.34% |
| Match 3D startup (Brotli Q6) | 545.2 KiB | 547.0 KiB | -0.33% |
| Palco cinematográfico startup (gzip) | 524.1 KiB | 524.1 KiB | -0.01% |
| Palco cinematográfico startup (Brotli Q6) | 492.5 KiB | 492.6 KiB | -0.02% |
| Simulação Worker startup (gzip) | 8.4 KiB | 8.4 KiB | -0.08% |
| Simulação Worker startup (Brotli Q6) | 8.1 KiB | 8.1 KiB | -0.07% |
| Editor startup (gzip) | 176.1 KiB | 176.1 KiB | -0.01% |
| Editor startup (Brotli Q6) | 166.8 KiB | 166.8 KiB | -0.01% |
| Editor conteúdo startup (gzip) | 175.7 KiB | 175.7 KiB | -0.01% |
| Editor conteúdo startup (Brotli Q6) | 166.4 KiB | 166.4 KiB | -0.01% |
| Editor rota startup (gzip) | 154.2 KiB | 154.2 KiB | -0.01% |
| Editor rota startup (Brotli Q6) | 146.2 KiB | 146.2 KiB | -0.01% |

Brotli Q6 é estimativa offline; o navegador só recebe essa compressão se o CDN responder com Content-Encoding: br.

Gate: JS total agregado pode crescer até 400.000 bytes em raw, gzip nível 9 e Brotli Q6; cada métrica gzip/Brotli de startup por rota pode crescer até 2.048 bytes. Medidas e rotas ausentes falham; orçamentos absolutos continuam verificados por bundle:check.

Gate: passed.
