# PR #179 — Gateway / ClamAV / VPS / QA: retomada de 30/11/2026

**Estado:** investigação e remediação parcial; PR permanece Draft, sem merge e sem deploy. Referência de código no início da análise: `ab418e14ca0a029aec1dffbd07824d96142780e8`.

## Diagnóstico e correção da segurança (P1)

- VPS `jm-fra-01`, Ubuntu 24.04.5 LTS, kernel `6.8.0-151-generic`. Monitor da VPS reportou três serviços de saúde em falha.
- O `freshclam` confirmava periodicamente a assinatura oficial `daily.cld` 28197, mas `/var/log/clamav/freshclam.log` permanecia vazio enquanto `freshclam.log.1` crescia. Causa: descritor antigo após rotação com `SIGHUP`; não houve evidência de infecção por esses alertas.
- **RED:** a condição `grep -Fq 'systemctl restart clamav-freshclam' /etc/logrotate.d/clamav-freshclam` inicialmente falhou.
- Reinício restrito de `clamav-freshclam.service`, job `job_01M8PDZRCM00KK69MDZ0C10BS3`, sucesso; o banco instalado foi reconfirmado pelo verificador de versão assinada (`ok:true`, versão 28197, exit 0). `clamd` não foi interrompido.
- Teste EICAR no healthcheck `PASS_CLAMD_EICAR_AND_SIGNATURE_FRESHNESS`; coordenador AV `healthy`/sem blockers; postura defensiva `passed=56 failed=0`. O Gateway inicialmente retornou não-convergência ao reiniciar as unidades `oneshot`, mas os logs e `Result=success` confirmaram execução normal. Monitor após a correção: `failedServices:[]` e host `ok`.
- **Correção durável no host:** substituído `systemctl kill --signal=SIGHUP clamav-freshclam` por `systemctl restart clamav-freshclam` no `postrotate` de `/etc/logrotate.d/clamav-freshclam`. Alteração atômica com SHA-256 do arquivo anterior, preservando dono, modo e backup local. Gateway job `job_01M8PEGGAC00Y2PK4CKSDF5TMP` validado.
- **GREEN:** `grep` retornou exit 0; `logrotate -d /etc/logrotate.d/clamav-freshclam` exit 0; serviço `clamav-freshclam` permanece ativo. A rotação semanal efetiva ainda não foi exercitada novamente, portanto acompanhamento necessário.
- Backup de rollback do arquivo: `/etc/logrotate.d/.gptssh-backup.2a8ec1d273d4318f22820c011ed3e1d5`. Hash anterior `61b19c3e6ee3cf4e362f2a408b2c2224e2e3142793d7f9686043e2189fda7a97`; posterior `5be629065ff92d0a0628114c179311477ce083c037c66473ae262acb6ea5e876`.

## Memória e disco (P0/P1)

- Raiz de 697 GB, 253 GB livres, uso 61,8%. Gateway estimou crescimento de ~35 GB/dia; projeção condicional de esgotamento ~7 dias. RAM ~47 GiB, ~32 GiB disponíveis e 83% de swap ocupada: **não prova pressão aguda**; não realizar swapoff/drop_caches sem profiling.
- `/var/lib/docker` ~99,6 GB, `/var/lib/containerd` ~69,4 GB, snapshots Elastic ~23,1 GB, benchmark PRX ~13,4 GB, scans de segurança ~8,3 GB. Volumes ativos: Elastic ~76,8 GB, fila Wazuh ~14,4 GB, índices Wazuh ~5 GB. **Nenhum arquivo, volume, snapshot ou cache removido.** Ganho de espaço medido nesta intervenção: **0 GB**.
- **P0 backup remoto bloqueado:** repositório R2 não foi criado; serviço de backup externo desabilitado e nenhuma restauração validada. Não executar limpeza irreversível ou upgrades de risco até comprovar restauração.

## Código/QA visual: estado comprovado do SHA inicial

- PR #132 já mesclado; #179 continua Draft. No SHA `ab418e14` as CI Quality gates, CodeQL, CodSpeed, nine-axis QA, inventário independente, 43 suites e recuperação 3D mostraram sucesso; `Match 3D visual evidence` ainda estava em progresso no momento da coleta. A qualidade desses resultados não deve ser atribuída automaticamente ao commit deste relatório.
- CodSpeed [80 medições no run](https://app.codspeed.io/davizeiro12345678/jogomanager/runs/6b0d84df38c34545548b62ab) com advertência para benchmarks WallTime fora de Macro Runners. Não extrapolar FPS GPU física.
- [Auditoria de rotas e dependências já existente](../operations/pr179-2026-11-30-dependencies-visual-qa.md): 69 rotas públicas em 390 e 1440px, 12 URLs de ligas, execução 4 abas em Chrome headless do VPS; na prévia 24 verificações com 14 telas ainda `Carregando página`. As falhas são pendências reais de hidratação/infra.
- Evidências visuais existentes: [mobile 390, mosaico 1](../qa/pr179-2026-11-30/public-collage-390-1.jpg), [mobile 390, mosaico 2](../qa/pr179-2026-11-30/public-collage-390-2.jpg), [desktop 1440, mosaico 1](../qa/pr179-2026-11-30/public-collage-1440-1.jpg), [desktop 1440, mosaico 2](../qa/pr179-2026-11-30/public-collage-1440-2.jpg), [prévia de partida rápida](../qa/pr179-2026-11-30/preview-quick-1440.jpg), [rotas públicas JSON](../qa/pr179-2026-11-30/public-routes-2widths.json), [prévia JSON](../qa/pr179-2026-11-30/preview-12-routes-2widths.json). São **capturas da campanha anterior**, não novas imagens inventadas.
- Browser hospedado Gateway nesta retomada ficou bloqueado por desafio Cloudflare legítimo na Home; sem contorno de proteção ou desativação do WAF. Foi encerrado. BCD/controle do Chrome do VPS sem computador autorizado ativo; **nova campanha de 4 abas não executada**.
- P0 restantes: staging isolado Supabase (CAPTCHA, OAuth, passkeys, MFA, saves, RLS), Stripe Sandbox (webhook assinado/fulfillment idempotente), multiplayer 1x1 e 2x2 autenticados, backup criptografado offsite com restauração.
- P1 restantes: auditoria física de IA/árbitro/teleporte/replay 90 minutos, benchmark FPS em GPU, 503 loja/login, hidratação do preview, análise de CVEs, retenção Elastic/Wazuh/containerd.
- Não promover PR, não desativar security gates, não publicar produção sem revisão humana, CI no HEAD exato, Lighthouse, CodSpeed, QA visual autenticada e rollback.
