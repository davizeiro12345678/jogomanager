# Auditoria completa de erros — plano ampliado

## Objetivo
Encontrar e corrigir, com prova, todo erro real do site e do jogo: segurança, hidratação, CSS/sobreposição, botões quebrados, tradução, acessibilidade e qualidade de código. Cada correção vem com evidência (print, teste ou log) antes/depois.

## Situação atual (verificada hoje)
- Varreduras de segurança: nenhuma falha aberta, porém a varredura profunda (15/11), o pentest (03/11) e a cadeia de dependências (26/11) estão desatualizados.
- Visualização: sem erros de execução nem no console agora.
- Construção: só um aviso de opção ignorada numa função antiga de dados esportivos.
- ~60 páginas e textos em 25 idiomas divididos em vários arquivos de mensagens.

## Ordem de execução (por prioridade)

### Fase 1 — Segurança (P0/P1)
1. Varredura rápida do banco + varredura profunda nova + checagem de dependências (CVE) e da lista de vulnerabilidades exploradas ativamente.
2. Revisão manual dirigida dos pontos de maior risco: rotas públicas de API e webhooks (verificação de quem chama), funções de servidor sem autenticação, regras de acesso das tabelas de chat/carteira/saves/assinaturas push, uploads e redirecionamentos.
3. Firebase: remover o fallback que ainda aponta para o projeto antigo `sscxz-2ee8d`, evitando misturar identidades.
4. Cabeçalhos da borda (CSP, cookies) via leitura da Cloudflare, sem alterar nada lá.
- Aceite: zero achado crítico/alto aberto; cada achado corrigido é re-verificado com nova varredura rápida.

### Fase 2 — Erros de hidratação e execução (P1)
1. Script que percorre todas as páginas (deslogado e logado) em desktop 1280 e celular 428, registrando avisos de hidratação, erros de console, recursos 404 e requisições falhas.
2. Corrigir as causas na origem: leitura de armazenamento/janela durante a renderização, datas/números formatados diferente no servidor e no navegador, aleatoriedade no render.
- Aceite: zero aviso de hidratação e zero erro de console nas páginas percorridas.


### Fase 2.5 — Auditoria visual e interativa mega profunda (P1/P2)
Matriz completa: cada página × 6 tamanhos (320, 375, 428 retrato; 844 paisagem; 768 tablet; 1280 e 1920 desktop) × 2 estados (deslogado/logado) × 2 temas de movimento (normal/reduzido).

**Visual (automático + revisão humana dos prints)**
- Prints de cada combinação, organizados num painel de contato por página para comparação lado a lado.
- Detecção automática: transbordo horizontal, texto cortado ou com reticências indevidas, elementos sobrepostos (caixas que se cruzam), elementos fora da tela, imagens quebradas/distorcidas, fontes não carregadas, saltos de layout ao carregar (CLS por página), contraste abaixo do mínimo.
- Camadas: menu, modais, toasts, placar e HUD do jogo — nada escondido atrás de outro; áreas seguras de celular com entalhe.
- Consistência do design: cores fora do tema, tamanhos de fonte e espaçamentos fora da escala, botões com estilos diferentes para a mesma ação.
- Comparação antes/depois pixel a pixel das páginas corrigidas para provar que nada piorou.

**Interativo (robô clicando como um usuário)**
- Clicar em TODO botão, link, aba, menu e alternador visível de cada página, registrando: navegou, abriu algo, mudou estado, ou não fez nada (botão morto) e se gerou erro.
- Teclado: navegar só com Tab/Enter/Esc/setas por cada página; foco sempre visível, ordem lógica, modais prendendo e devolvendo foco.
- Toque: alvos ≥44px, gestos de arrastar no jogo sem rolar a página, toque duplo sem zoom acidental.
- Formulários: enviar vazio, com dados inválidos, com textos enormes e emojis; mensagens de erro claras; sem envio duplo.
- Estados de borda: rede lenta (3G simulado), servidor falhando, lista vazia, sessão expirada no meio do fluxo, voltar/avançar do navegador, recarregar no meio de uma ação.
- Jogo 3D: carregar partida, pausar, trocar câmera, pular cutscene, sair e voltar 3x; medir quadros por segundo e contagem de desenho no celular simulado.
- Idiomas: repetir a varredura visual em português, inglês, alemão (textos longos), japonês e árabe para detectar estouro.

**Saída**: tabela por página com nota (0–10) visual, interação, acessibilidade e desempenho; cada defeito com print, passos para reproduzir e severidade.

### Fase 3 — Botões, links e fluxos quebrados (P1/P2)
1. Varredura automática de todos os links internos (nenhum 404) e de botões sem ação, desativados sem motivo ou cobertos por outro elemento.
2. Fluxos principais testados de ponta a ponta com conta real: entrar, criar carreira, avançar rodada, partida 3D, loja/checkout até o pagamento, chat, conquistas.
- Aceite: cada fluxo concluído com print do resultado.

### Fase 4 — CSS, sobreposição e responsividade (P2)
1. Prints em 4 tamanhos (celular 375/428, tablet 768, desktop 1280) das páginas principais.
2. Detecção automática de transbordo horizontal, texto cortado, elementos sobrepostos, camadas erradas (menu atrás do jogo, modal atrás do placar), áreas seguras do celular.
3. Cores fixas fora do tema substituídas pelos tokens do design.
- Aceite: zero transbordo horizontal; prints antes/depois das correções.

### Fase 5 — Tradução (P2)
1. Script comparando as chaves dos 25 idiomas com o português: chaves faltando, textos idênticos ao português/inglês (não traduzidos), marcadores `{nome}` quebrados, textos fixos no código fora do sistema de tradução.
2. Completar o que faltar e checar se textos longos (alemão, russo) não estouram botões; árabe/direita-para-esquerda se suportado.
3. Teste automático permanente que falha se um idioma ficar sem chave.
- Aceite: relatório com zero chaves faltando e prints em 3 idiomas.

### Fase 6 — Acessibilidade (P2)
- Imagens sem descrição, botões só de ícone sem nome, campos sem rótulo, títulos fora de ordem, um único `main`, foco visível, alvos de toque de 44px, contraste, ESC fechando modais, movimento reduzido nas cutscenes.
- Aceite: auditoria automática sem falhas críticas nas páginas principais.

### Fase 7 — Jogo 3D, cutscenes e áudio (P2)
- Entrar/sair da partida 3 vezes procurando canvas duplicado, áudio duplicado e vazamento de memória; pular cutscene deve dar o mesmo resultado que assistir; sem flashes brancos/pretos.

### Fase 8 — Qualidade de código (P3)
- Lint zero aviso, todos os testes passando, remoção de código morto e duplicado encontrado no caminho; erros engolidos passam a mostrar mensagem útil.

### Fase 9 — Relatório final
- `docs/report-2026-11-30-auditoria.md`: tabela com cada erro (severidade, página, causa, correção, evidência), prints antes/depois e lista honesta do que ficou pendente.
- Roadmap atualizado.

## Critérios globais de "pronto"
- Zero achado crítico/alto de segurança aberto.
- Zero aviso de hidratação, zero erro de console e zero 404 nas páginas percorridas.
- Zero botão morto e zero transbordo horizontal nos 6 tamanhos.
- Zero chave de tradução faltando nos 25 idiomas.
- Lint, testes e quality gates verdes, sem afrouxar limites.
- Tudo com evidência; o que não puder ser verificado fica listado como pendente, nunca declarado "corrigido".

## Fora do escopo
- Vídeo publicitário, Gmail, Resend, n8n, PostHog, Analytics, Bing: não corrigem erros; posso usá-los depois se pedir.
- Publicar o site, alterar domínios/DNS ou afrouxar limites de performance.
- Push real do Firebase segue dependendo de você atualizar a conexão com o projeto `sjsjs-ed490`.

## Detalhes técnicos
- Playwright com sessão autenticada; espera por estado pronto, sem pausas fixas.
- Correções pequenas e na causa; testes novos só para regras alteradas.
- Quality gates (lint, stress 200, bundle, Lighthouse) preservados sem relaxamento.
- Trabalho grande: será entregue em lotes por fase, com commit e relatório a cada lote.
