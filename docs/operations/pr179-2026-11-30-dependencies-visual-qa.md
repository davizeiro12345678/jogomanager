# PR #179: atualizações de dependências e auditoria visual (30/11/2026)

Estado: candidato isolado, sem deploy ou merge. Este documento é um registro de evidências, não uma homologação de produção.

## Identidade e preservação

- Repositório davizeiro12345678/jogomanager, PR #179 Draft, branch fix/audit-vps-ui-20261126.
- Base original conferida: 6c8ce7decc0a3680bfb75dfb9b13dc752df81db5.
- Trabalho consolidado num worktree limpo, sem sobrescrever o checkout de trabalho que continha alterações não commitadas.
- Os manifests package.json, package-lock.json e bun.lock são versionados juntos; Bun 1.4.4.
- Mantida a política de supply chain minimumReleaseAge = 604800 segundos em bunfig.toml. Não desabilitada.
- TypeScript 5.9.3 continua compilador de produção: typescript-eslint 8.74.0 tem peer de TypeScript >=4.8.4 e <6.1.0. O TypeScript 7.0.2 é verificado num subprojeto separado em tools/typescript-compiler, não declarado como substituto do parser.

## Seleção reproduzível da janela de sete dias

As tentativas com as versões mais novas publicadas entre 25 e 30 de novembro passaram no npm, mas foram rejeitadas pelo mecanismo de minimum-release-age do Bun. A versão elegível mais recente para cada dependência foi selecionada a partir de metadados de publicação do npm em 30/11, sem desativar essa política.

| Dependência | Última versão elegível |
|---|---|
| @hookform/resolvers | 7.0.8 |
| @supabase/supabase-js | 2.119.2 |
| @types/react | 19.3.0 |
| lucide-react | 1.78.0 |
| postgres | 4.1.1 |
| posthog-js | 1.454.0 |
| react-email | 6.11.16 |
| react-resizable-panels | 4.24.1 |
| recharts | 3.11.0 |
| sharp | 0.35.5 |

Incluem-se outras atualizações de versões no diff do manifesto. Timestamps e alternativas rejeitadas estão em docs/qa/pr179-2026-11-30/upgrade-*.json.

## Auditoria visual de produção e prévia local

- Campanha da produção: 69 rotas públicas em larguras 390 e 1440 px, com quatro folhas de contato ilustrativas; 12 URLs de ligas em 2 resoluções. Consulte os relatórios JSON de URLs e as capturas.
- Prévia local atualizada em 4 abas do Chrome headless e duas resoluções: 12 rotas x 2 = 24 verificações HTTP 200, 23 capturas, 0 exceções JS na amostra e 14 estados persistentes "Carregando página". Não classificar estes 14 como aprovados: a prévia não teve a infraestrutura completa de staging e não validou a hidratação final.
- Fluxos interativos na produção: autenticação pública, criador de carreira, botão JOGAR e navegação loja para login. Foi observado HTTP 503 no fluxo loja/login; falta reprodução assistida.
- Partida rápida em Chrome virtual: canvas WebGL 2 criado e relógio progrediu de 0' até 4', com placar alterado para 0–1. Isso não comprova física correta, arbitragem, modo multiplayer, partida 90 minutos, qualidade gráfica ou desempenho em GPU física.
- Algumas capturas de produção exibiam duas âncoras com texto "Pular para o conteúdo". Na prévia estabilizada foi observado um link; este fato isolado não prova uma correção completa de acessibilidade.
- HTTP 200, build aprovado e render de tela inicial não provam fluxo autenticado, ausência de overlay, i18n correto, nem botão funcional. Sem screenshots inventadas. O ambiente headless não atesta GPU dedicada.

## Portões de qualidade e pendências

- P0: Stripe Sandbox assinado + concessão idempotente real; Supabase/Auth/CAPTCHA/passkeys/MFA/RLS/persistência autenticada; multiplayer 1x1 e 2x2 real; backup criptografado externo com restauração testada.
- P1: investigar erro HTTP 503 no fluxo loja/login, carregamento persistente da prévia local, verificar overlays/foco/internacionalização, física/animações/árbitro e teleporte com replay e hardware físico.
- P1: CI completo do SHA efetivamente publicado, CodSpeed ABBA, Lighthouse móvel, QA interativo e rollback antes de qualquer release.
- P2: ampliar auditoria visual para rotas protegidas com identidades de staging, resoluções 360/390/768/1440/1920 e cinco navegadores diferentes. Nenhum segredo ou usuário real usado neste lote.

## VPS

Leitura não invasiva: 47 GiB RAM total, aproximadamente 31 GiB disponíveis (incluindo cache recuperável), 3,3 GiB swap usado, disco raiz 62%. Não foi constatada pressão aguda comprovada de memória. Não descartar page cache à força, matar scanners de segurança ou alterar kernel sem dados e janela de recuperação.

## Evidências e testes

- Relatórios de navegador, planilhas JSON dos pacotes e imagens estão em docs/qa/pr179-2026-11-30.
- Logs detalhados de QA reproduzíveis ficaram no VPS em /home/jmadmin/pr179-focus-deps.FzfbTf/modernize.Tro57I/nov30-age-eligible-qa.
- A bateria anterior com versões publicadas há menos de sete dias passou ESLint, TS5, TS7, 3.115 Vitest, build e audit npm, porém foi reprovada para publicação pela política do Bun. Não usar esses resultados para aprovar a árvore final.
- A nova bateria de regressão do candidato elegível é o critério de status do SHA publicado; se não tiver terminado, registrar explicitamente "pendente" no PR e não presumir aprovação.

## Segurança do processo

Este commit serve para revisão e homologação no PR #179. Não altera main, Cloudflare production, chaves, regras RLS reais, serviços de proteção do VPS ou contas reais.
