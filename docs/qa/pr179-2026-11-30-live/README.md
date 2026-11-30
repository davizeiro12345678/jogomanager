# PR #179 — auditoria real em 4 abas Chrome (30/11/2026)

## Identidade e isolamento
- VPS `jm-fra-01`, Chrome 158.0.8127.88 em modo headless, perfil isolado e CDP restrito a loopback.
- Quatro abas paralelas, site público `https://jogomanager.com`, 69 rotas x larguras 390/1440px.
- Nenhum bypass Cloudflare/WAF, sessão real de usuário, alteração de pagamentos, merge ou deploy.
- Base da observação pública: PR #179 HEAD inicial `60eee7dd52781f92632959db46965eb96dec1b5b`. **O site publicado não é validado automaticamente pelo commit do PR.**

## Campanha 1 (2,1 segundos após navegação)
- 138 avaliações e 138 capturas JPEG genuínas no VPS.
- 0 falhas HTTP 4xx/5xx na navegação principal, 0 erros de protocolo JS, 0 overflow horizontal >2px, 0 desafio Cloudflare.
- 30 avaliações no estado transitório `Carregando página`; 48 com `main != 1`; 55 pares candidatos a sobreposição (principalmente banner fixo de consentimento). Não tratar isso como 133 bugs confirmados.

## Campanha 2 (8,2 segundos após navegação)
- 23 rotas suspeitas, 46 verificações e 46 capturas extras, novamente em quatro abas.
- **0 carregamentos persistentes**, 0 falhas de navegação HTTP e 0 overflow. `/loja` e `/perfil` permaneceram sem landmark `main` em ambas as larguras.
- O navegador informou `navigator.language=en-US` mesmo com `--lang=pt-BR`. Mensagens em inglês são esperadas conforme preferência, mas a mistura com textos hardcoded em português exige revisão independente.

## Correções realizadas no PR
- [f9914afc](https://github.com/davizeiro12345678/jogomanager/commit/f9914afc1bf7143dcf9b1864a1d8b4df96bc58d6): marco `main` nas páginas Cadastro e Contato, testes estruturais de regressão.
- [6ee4e4a](https://github.com/davizeiro12345678/jogomanager/commit/6ee4e4a939b5af017bc37955b2861a7dbb6d9ce5): marco `main` no perfil vazio, mais um teste estrutural.
- A fonte atual de `src/pages/loja.tsx` **já tem** `<main>`; o problema no site publicado requer checar SHA do deploy/SSR/hidratação antes de editar esse componente.
- Sem certificação dos dois commits no ambiente de homologação; aguardam CI completo e QA autenticada.

## Evidência original
- Host: `/home/jmadmin/pr179-qa-20261130-continuation/`.
- Arquivos: `audit.json` (138), `summary.json`, `screens/*.jpg` (138), `audit_4tabs.py`, `retest/audit.json` (46), `retest/summary.json`, `retest/screens/*.jpg` (46), `audit_4tabs_retest.py`.
- Arquivo de evidências compactado: `qa-4abas-20261130.tar.gz`, **5.528.221 bytes**, SHA-256 `e069db7af767938b2badda41b9aa4c709f0bbad3ad52a26d2e0dd58b82a6dfe8`.
- Transferência Gateway: arquivo `fil_01M8PHJ7JG00A8TJNVX1WKEKFS`, job `job_01M8PHHXQN00W3YGXWZS3KDGXS`, disponibilidade temporária na conta do proprietário. O link assinado não é incluído neste repositório público.

## Bloqueios P0
- R2 bucket `jogomanager-recovery-backups` existe, mas a configuração de backup remoto falhou em `restic init` (Gateway exit 51). Sem snapshot/restauração validada. Não remover dados.
- Auth/Stripe em Sandbox, multiplayer 1x1/2x2, partida física 90 minutos e FPS GPU física ainda sem homologação completa.
- Preservar o PR #179 como Draft/HOLD até CI exata, Lighthouse/CodSpeed, revisão humana, backup externo testado e rollback.
