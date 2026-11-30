# Auditoria completa de erros — plano

## Situação atual (verificada)
- Varreduras de segurança: nenhuma falha aberta, mas a varredura profunda e o pentest são de 03–15/11 (desatualizados).
- Visualização: sem erros de execução nem no console no momento.
- Construção: só um aviso de uma função antiga de dados esportivos (opção ignorada), sem quebra.

## Etapas
1. **Segurança** — rodar varredura rápida + profunda novamente; checar dependências (CVE); corrigir cada achado real (permissões do banco, rotas públicas, segredos). Revisar o fallback do Firebase que ainda aponta para o projeto antigo.
2. **Hidratação** — abrir as 5 rotas principais + carreira, jogo, loja, chat em desktop (1280) e celular (428) e capturar avisos de hidratação; corrigir leituras de navegador feitas durante a renderização.
3. **CSS, sobreposição e botões** — prints por rota/viewport; caçar transbordo horizontal, elementos sobrepostos, botões sem nome ou que não fazem nada, alvos de toque pequenos (44px).
4. **Tradução** — script que compara as chaves dos 25 idiomas com o português: chaves faltando, textos sobrando em inglês/português, placeholders quebrados; completar o que faltar.
5. **Acessibilidade** — imagens sem alt, botões só ícone, rótulos de formulários, títulos fora de ordem, um único `main`.
6. **Qualidade de código** — lint zero aviso, testes existentes, remover código morto encontrado no caminho.
7. **Evidências** — relatório em `docs/` com prints antes/depois, lista de cada erro e correção, e o que ficou pendente.

## Fora do escopo (sem pedido explícito)
- Vídeo publicitário, Gmail/Resend/n8n/PostHog/Analytics/Bing: não são necessários para corrigir erros; usarei Cloudflare/Brave só para consultar, sem alterar nada.
- Publicar o site e mudar limites de performance.

## Detalhes técnicos
- Playwright autenticado (sessão própria) para carreira/chat; espera por estado pronto, não por tempo fixo.
- Testes pequenos para regras alteradas; quality gates não serão afrouxados.
