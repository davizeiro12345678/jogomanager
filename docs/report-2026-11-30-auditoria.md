# Auditoria completa — 30/11/2026 (lote 1)

## Segurança
| Verificação | Resultado |
|---|---|
| Varredura profunda (código, auth, dados, segredos) | Concluída 30/11 20:47 — 0 achados |
| Dependências de produção (92) | 0 vulnerabilidades conhecidas |
| Linter do banco | 0 avisos |
| Varredura rápida do banco | Não concluiu (sem achados, mas não é resultado limpo) |
| Pentest Aikido / cadeia de suprimentos | Sem achados, mas datados de 03/11 e 26/11 |

## Varredura automática de páginas
71 páginas × 1280 px e 375 px, depois todas em 320 px, registrando erros de console, falhas de rede, transbordo horizontal, controles sem nome e região `main`.

| # | Sev. | Problema | Onde | Correção | Evidência |
|---|---|---|---|---|---|
| 1 | P2 | Erro "use() chamado condicionalmente" no console na 1ª visita de toda página do jogo (~40 páginas) | carregador de páginas do roteador | Novo `src/lib/lazy-page.ts` (React.lazy + recarga única em chunk antigo) em 42 rotas | 0 ocorrências após correção em todas as páginas (320 px) |
| 2 | P2 | 8 páginas sem região principal (`main`) para leitores de tela | cadastro, contato, jogo-de-manager, loja, privacidade, produtos, sobre, termos | Contêiner externo virou `<main>` | `main`=1 em todas |
| 3 | — | Transbordo horizontal | todas | nenhum encontrado a 320/375/1280 px | scrollWidth ≤ largura |
| 4 | — | Botões/links/campos sem nome | todas | nenhum real (os sinalizados têm rótulo implícito) | checagem com textContent/label |
| 5 | Info | Catálogo de clubes e imagens falharam só sob carga paralela do robô (404/503 sem CORS) | API pública | Não reproduz em requisição normal (200); o jogo já cai para o catálogo embutido | curl 200 nas mesmas URLs |

## Tradução
Testes dos idiomas: 37/37 passando (chaves, placeholders, fallback ≤20 termos por idioma).

## Pendente (próximos lotes)
- Perfil e replays deslogados não têm `main` (tela de redirecionamento).
- Matriz visual completa (6 tamanhos, logado, movimento reduzido, 5 idiomas) e cliques automáticos em todos os botões.
- Jogo 3D: entrar/sair 3x, áudio/canvas duplicado.
- Quality gates completos (stress 200, Lighthouse, bundle) não executados.
