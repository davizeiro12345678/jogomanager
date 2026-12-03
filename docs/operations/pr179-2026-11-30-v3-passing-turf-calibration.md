# Match Engine v3 — calibração de passes e shader do gramado (30/11/2026)

## Escopo
PR #179 permanece Draft/HOLD em fb808268b66f77e1eba5dc535912aed51cb9562f. Branch experimental independente, base 929d92010358584126f285566e4b24f98d5ab463, código baf2a300dbd3405dbe54846a4f2f6849396c1ac6.

## Correções e evidência
- Seleção de receptor em posição legal no instante do passe, exceto reposições isentas; prioridade a cobertura e risco da linha; direção do passe calculada pela posição da bola.
- Receptor pretendido passa a integrar a perseguição, passador excluído durante janela de 2,7 segundos no relógio da simulação (0,45 s no clockScale 6). Não altera comportamento de v1/v2.
- TDD: dois testes RED e GREEN; 38/38 testes de engine/regras/recovery.
- Comparação de 18 partidas, três seeds, física compat e Rapier, seis partidas por revisão; todas concluídas. Resultados históricos v1/v2 idênticos aos anteriores. V3 anterior -> atual: passes 210/2118 (9,92%) -> 1020/2160 (47,22%); impedimentos 376 -> 16; faltas 31 -> 24; chutes 74 -> 75; gols 3 -> 5; deslocamentos suspeitos fora de eventos/reposições 0 -> 0; deslocamentos associados a eventos/reposições 637 -> 114. Heurística, não certificação quadro a quadro. Métrica de passes contabiliza recepção pelo destinatário original.
- Gramado: shader WebGL faz fade de microdetalhe por derivada de UV, evitando contraste de fibras subpixel. Uma amostra de textura, sem novo passe gráfico. RED 1; GREEN 39/39 (materiais, iluminação, solo, poses, KTX2, transportes de dois clientes e política cooperativa).
- Total 77 aprovações; TypeScript, ESLint focado, Prettier e diff check aprovados.
- Chrome: fixture sintética Three.js com material real antes/depois, distâncias 20 e 85, quatro capturas JPEG, uma draw call em cada cenário, zero erros shader/GL/JS e falhas de rede capturadas. SwiftShader software. Não representa melhoria visual comprovada no estádio completo ou desempenho em GPU física.
- JSON: docs/qa/pr179-2026-11-30/v3-passing-turf-calibration.json. Arquivo VPS /home/jmadmin/pr179-v3-calibration-UFp1GB/v3-calibration-evidence.tar.gz, SHA256 b7b234a948046c17023122195766b22081fd1f88ff0976ed0eb15e159edca73e, 18815 bytes.

## HOLD
Calibrar gols/faltas/passes em amostra ampliada com clubes diferentes e clima; rever velocidade/arrasto dos passes e transições de reposição; medir replay v3 em ambos backends; testar partida completa v3 renderizada e apito, anatomia/IK/contato, cutscenes, WebGPU/WebGL em GPU física; homologar multiplayer 1x1/2x2 autenticado em staging com contrato de revisão explícito. Sem ativar v3 na autoridade multiplayer sem migração de protocolo e revisão de compatibilidade; sem merge/deploy. Manter histórico e thresholds. Sem alegar melhoria gráfica massiva com base em fixture sintética.
