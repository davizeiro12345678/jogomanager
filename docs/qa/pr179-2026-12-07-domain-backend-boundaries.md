# PR #179 | Auditoria de limites entre Lovable, Cloudflare, Supabase e Gateway

**Data:** 7 de dezembro de 2026. **Escopo:** verificações somente leitura em serviços autorizados, navegador conectado e VPS `jm-fra-01`. **Código:** PR [#179](https://github.com/davizeiro12345678/jogomanager/pull/179), branch `fix/audit-vps-ui-20261126`.

**Política de preservação:** não houve alteração de DNS, Worker, Load Balancer, banco, firewall ou dados de produção; nenhuma migração foi aplicada; nenhum merge ou deploy foi realizado por esta auditoria. O relatório descreve o estado observado, não certifica todo o produto.

## 1. Fronteira HTTP: site principal, www e origem Lovable

| Host/recurso | Evidência verificada | Conclusão |
|---|---|---|
| `https://jogomanager.com/` | HTTP 200, zero redirecionamentos da VPS; DNS público passa pelo proxy Cloudflare | Site principal preservado |
| `https://www.jogomanager.com/` | HTTP 301 para `https://football-manager.app/`; destino final HTTP 200 com TLS válido | Redirecionamento existente e funcional |
| DNS `www` na zona Cloudflare | A `185.158.133.1`, `proxied=true`, comentário `Lovable hosting - www` | Origem declarada da Lovable |
| Load Balancer `www` | Ativo, um único pool e uma única origem habilitada, `185.158.133.1` | Sem redundância real de origem |
| Worker route `www.jogomanager.com/*` | Rota associada a `jogomanager-web` | Requisições também podem ser processadas pelo Worker |
| Redirect Rules da zona | Três regras de redirect habilitadas; nenhuma direcionada especificamente a `www` | Não atribuir este 301 àquelas regras |
| Requisição diretamente a `185.158.133.1` com SNI/Host `www.jogomanager.com` | HTTP 301 para `https://football-manager.app/`; validação TLS aprovada | A origem já reproduz o redirecionamento sem depender da resolução DNS pública do `www` |

**Decisão:** preservar o `www` na Lovable. Não criar regra concorrente nem migrar o LB para um segundo servidor não homologado; a VPS não foi comprovada como réplica funcional da aplicação Lovable. Um HTTP 200 na página não é prova de compatibilidade de sessão, persistência, loja ou multiplayer.

## 2. Fronteira dos dois bancos Supabase

Comparações **somente leitura**. Consultas ao histórico de migração e aos catálogos `pg_class`/`information_schema` não consultaram conteúdo de usuários, senhas nem tokens.

| Evidência | Banco do projeto Lovable | Supabase de produção separado |
|---|---:|---:|
| Migrações registradas | **15** | **115** |
| Última migração registrada | `20260912183709` | `20261124221219` |
| Tabelas públicas | **58** | **77** |
| Tabelas públicas com sinalizador RLS habilitado | **58/58** | **77/77** |

O conjunto de tabelas públicas possui **57 nomes em comum**, **20 tabelas só no catálogo do Supabase de produção** e **uma tabela só no catálogo Lovable**, `career_save_chain`. As 20 exclusivas de produção incluem `user_entitlements`, `entitlement_ledger`, `support_tickets` e tabelas de integração SportsDB. Esses números demonstram **esquemas/históricos diferentes**, não qual ambiente deve receber DDL.

**Nota de risco:** a Lovable exibe um aviso de compilação e afirma que faltam **33 migrações numeradas de 57 a 89**, mas tal numeração não equivale, por si só, a versões do histórico Supabase consultado. O histórico da Lovable usa versões de agosto/setembro, ao passo que o projeto Supabase consultado começa em outubro; existem também 73 SQL no diretório `supabase/migrations` da revisão inspecionada do repositório, mais SQL arquivados em `supabase/migration-archive`. **Não executar uma sequência de migrações baseada apenas na contagem de arquivos ou na mensagem de erro.**

O sinalizador RLS ativo é apenas o primeiro controle: ainda é necessário verificar `GRANT`, políticas por papel, `security_invoker` em views, RPCs `SECURITY DEFINER`, integridade referencial e teste de isolamento real por usuário.

**Gate antes de qualquer migração:** atribuir origem/tenant e ambiente; exportar versão dos esquemas e estado das migrações; classificar cada SQL (DDL, backfill, grants, índices e ações irreversíveis); ordenar dependências; provar backup externo e restauração de homologação; executar replay em clone isolado; rodar testes de carreira, compras e multiplayer; revisar RLS e rollback; só então solicitar aprovação específica para produção.

## 3. DNSSEC e segurança da borda

- Zona Cloudflare de `jogomanager.com`: ativa; DNSSEC **`pending`**, algoritmo 13, digest_type 2, key tag 2371. Consulta `dig DS jogomanager.com @a.gtld-servers.net` sem registro DS retornado no momento da medição.
- A Cloudflare documenta que a etapa de registro DS deve ser concluída no registrador, quando o domínio não utiliza o Cloudflare Registrar. [Guia oficial](https://developers.cloudflare.com/dns/dnssec/). Não modificar NS nem desativar DNSSEC como solução improvisada.
- O Load Balancer do `www` tem uma origem; o do apex estava desativado. Uma origem secundária só pode ser configurada após prova de réplica funcional, atualização consistente e health check independente.
- A CSP de produção previamente observada é mais permissiva que a candidata `Report-Only`; não ativar `CSP_ENFORCE_CONNECT_ALLOWLIST` sem E2E de OAuth, passkeys, Stripe e WebSockets.

## 4. Gateway e VPS

- Gateway: `Computer` (Windows 11) em estado `ready`; `jm-fra-01` (Ubuntu 24.04) em `ready`. Há outro cadastro `computer` em `awaiting_host_trust`, sem razão para interferir no cadastro funcional.
- **Backup Gateway:** `setupStatus=failed`, `settings.enabled=false`, nenhum snapshot/restore validado no relatório; configuração de destino R2 presente, porém a criação do repositório falhou. Isso **não comprova ausência de todos os outros backups**, apenas que este caminho de recuperação não está operacional.
- `jm-security-stack-healthcheck.service`: `ActiveState=failed`, `Result=exit-code`, `ExecMainStatus=2` na consulta. Logs acessíveis não permitiram atribuir causa, portanto não reiniciar cegamente.
- Indicador anterior do Gateway: raiz com 71% de uso e cerca de 190 GB livres; projeção de enchimento é estimada, não uma medida de prazo de falha.
- Uma contagem anterior de CVEs do Gateway é histórica, não deve ser declarada como número atual de vulnerabilidades corrigidas ou exploráveis sem revarredura com sucesso.

## 5. Gates da branch no checkpoint da consulta

**HEAD observado:** `7235ac57c0b93eebe8772deea377194a45aa0b27`. PR aberto em draft, não integrado à produção.

- `Quality gates`: **14/14 jobs aprovados** incluindo teste, TypeScript, Lighthouse móvel, auditoria de dependências, migrações Supabase em teste e estresse determinístico.
- `CodSpeed`: **aprovado**, inclusive job de comparação dos 16 benchmarks. O resultado é da execução desse HEAD, não prova de performance física em todos os dispositivos.
- `CodeQL`, contratos de multiplayer e demais workflows especializados listados: aprovados na consulta.
- `Match 3D visual evidence`: **em execução**, não certificado nesta coleta.

## 6. Matriz de decisão e próximos gates

| Prioridade | Item | Evidência / risco | Ação segura |
|---|---|---|---|
| P1 | Backup/restore externo | Gateway backup desativado e setup falho | Revisar credenciais/permissões R2 sem expor segredo, criar backup e provar restauração em ambiente isolado antes de mudanças irreversíveis |
| P1 | Bancos divergentes e falha de build Lovable | 15 vs 115 migrações; 58 vs 77 tabelas | Mapear conexões e dependências, reproduzir falha no build isolado, planejar migrações em homologação |
| P1 | Serviço de integridade na VPS falho | `ExecMainStatus=2`; causa não obtida | Investigar logs e pré-requisitos com menor privilégio; aplicar correção só com evidências e reversão |
| P1 | Homologação de loja/auth/multiplayer | Não coberta por HTTP 200 isolado | E2E autenticado/sandbox, 1×1 e 2×2 reais, integração com Worker e banco |
| P2 | DNSSEC incompleto | `pending` e DS ausente na zona-pai | Publicar o DS correspondente no registrador autorizado e conferir cadeia de confiança |
| P2 | LB `www` sem redundância | Pool com uma única origem Lovable | Criar apenas depois de provisionar segunda origem equivalente e provar failover/rollback |
| P2 | Evidência visual Match 3D | Workflow em andamento no checkpoint | Esperar resultado verificável; reprovar se não houver captura e métricas físicas suficientes |
| P3 | Cadastro duplicado do Windows | Uma entrada em host-trust e outra pronta | Evitar mexer no cadastro pronto; revisar duplicidade futuramente |

**Sem alterações destrutivas.** Não há autorização inferida para aplicar DDL em produção, alterar DNS canônico ou ativar um segundo backend que retorne 503.
