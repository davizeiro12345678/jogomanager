# PR #179 — checkpoint independente de rotas, fotografias e Física v4 (01/12/2026)

## Revisão comprovada
- SHA candidato verificado: `a2b3a134aaf8b040c878ee0ee9a2134d79f0a809`; PR #179 Draft/HOLD, não integrado à main e não publicado em produção.
- **12/12 workflows de GitHub Actions concluídos com success** neste SHA, incluindo Quality Gates, CodSpeed, CodeQL, benchmark, simulação, restauração, captura 3D e análise de regressões. Os gates não equivalem a homologação física e autenticada.
- Código atual já contém a revisão **`contactPhysicsRevision: 4`** para partidas rápidas novas, enquanto a revisão 3 continua selecionável para replays históricos. O novo CCD da bola versus defensor em movimento está condicionado à revisão 4. A tentativa anterior de trabalho isolado não foi incorporada por estar ultrapassada.
- Em `src/game/pitch-material.ts`: shader de fibras, material molhado e guarda para entrada wet não finita já estão implementados. Os testes estão presentes e os Quality Gates passaram.

## Auditoria independente do público, quatro contextos Chrome
- Executada em produção com Chrome 158, 2 contextos de viewport 390x844 e 2 de 1440x900. Estes são **quatro contextos do mesmo Chrome**, não quatro motores distintos.
- 24 rotas diferentes, duas navegações por rota; 48 verificações: **47 prints JPEG salvos, 1 falha do screenshot via CDP em /tactics mobile**.
- 46 respostas 200 e 2 respostas 401 em `/mcp`, esperadas para endpoint com autenticação. Nenhuma exceção JavaScript registrada na amostra, nem overflow horizontal nas dimensões testadas. Isso não comprova funcionamento de todos os botões.
- O inventário detectou ausência de `main` visível em várias páginas em ao menos uma largura, mas não existe prova suficiente de problema de SSR/hidratação: pode ser uma rota pública sem landmarks, proteção ou estado intermediário. Investigar sem classificar como quebra automática.
- Inspeção de click hit-testing revelou sobreposições candidatas no menu/título e navegação; necessitam reteste após settle e verificação manual. Não apontar 0px overflow como certificação integral de acessibilidade.
- Evidência arquivada como lote privado de QA, SHA256 **`3e29f078b66febefb14f6e40a670f960361aaf5b1d0e33584a72af6702f85993`**; não incluir IPs, contas ou credenciais na documentação. A entrega independente ao ChatGPT contém o HTML `auditoria-pr179-pfm3d-continuacao-visual-2026-12-01.html`; os 47 novos prints da VPS não foram embutidos nele porque a transferência local não foi confirmada.

## Evidência visual pareada da CI
- Workflow [Match 3D visual evidence](https://github.com/davizeiro12345678/jogomanager/actions/runs/46716113921), artifact **match3d-visual-evidence** 15524988650, 291 entradas do ZIP.
- `comparison.json`: baseline `7bfcfea60eef026208c6b2ab38400d0d4acf2c04`, candidato `a2b3a134aaf8b040c878ee0ee9a2134d79f0a809`, `violations: []`, `physicalDeviceCertification: false`.
- **Falha P1 ainda presente:** faixa cinza no primeiro plano do estádio visível em baseline **e candidato**, no `match-mobile-mid.png`. A câmera wide em `StadiumCameraFraming.ts` só altera a posição para aspect < 0.85, enquanto o cenário CI "mobile-mid" tem render 1280x720. Não alegar correção visual concluída; diagnosticar cobertura/oclusão de teto e revalidar panorama e retrato.
- Laboratório com ANGLE SwiftShader, CPU. `match-mobile-mid` aprox. 1.48 FPS baseline, 1.70 FPS candidato, p95 1100.0 / 1216.6 ms, 14 / 16 frames na janela. Valores não devem ser vendidos como ganho real ou regressão física por amostra curta e CPU compartilhada.
- Há um único console 404 na fixture de laboratório `match-baseline`; origem de recurso ainda não identificada, portanto P2 diagnóstico pendente.
- O artifact inclui MP4 verdadeiros de passe, chute e cabeceio. O HTML entregue no ChatGPT contém 43 fotos reais (31 históricas e 12 novas miniaturas) e 7 vídeos (3 históricos + 4 novos). A versão HTML é autossuficiente.

## Pendências / política
| Prioridade | Área | Estado / gate |
| --- | --- | --- |
| P0 | Multiplayer autenticado 1x1 e 2x2 | Pendente: E2E 2/4 assentos sintéticos e reconexão em staging no SHA exato |
| P0 | Auth, MFA/passkey, checkout Stripe sandbox/webhooks e persistência | Pendente: fluxo real isolado, não usar chaves de produção |
| P0 | Replays históricos e restore rev3 -> rev4 | Testes automáticos verdes, corpus de replays reais ainda pendente |
| P0 | Backup externo | Restauração isolada e RPO/RTO não demonstrados |
| P1 | Câmera TV: faixa cinza | Reproduzida na captura candidata, ainda pendente |
| P1 | Física v4 bola x defensor móvel | Implementada, cobertura visual/partida integral e GPU física pendentes |
| P1 | IA, cobertura, teleporte, chuteiras/IK, anatomia e expressões | Parcial: evidência vídeo com seeds e validação anatômica |
| P1 | Apito, arbitragem, cutscenes, recuperação da tela preta, partida visual 90min | Parcial: E2E no navegador + interrupções e restauração |
| P1 | Iluminação, shaders, texturas, FPS | Parcial: comparação controlada com GPU física e p50/p95/p99 |
| P2 | /tactics mobile screenshot e landmarks | Repetir em Chrome + outro motor sem confundir screenshot com defeito funcional |

Não alterar gates, segredos, proteção SSH, RLS, pagamentos, main ou produção para aumentar contagens. **Exigir teste visual comparável da cobertura cinza e homologação autenticada antes de liberação.**
