# Incidente operacional P1: Elastic Fleet Server e healthcheck da VPS

**Data da investigação:** 7 de dezembro de 2026 (UTC)  
**Host autorizado:** `jm-fra-01.jogomanager.com`  
**Aplicação:** Pro Football Manager 3D / PR #179  
**Estado:** diagnosticado, **não corrigido em produção**  
**Métodos:** Gateway (systemd journal, Docker inspection e logs), Termalin e SentinelX (somente leitura)

## 1. Evidência confirmada

- `jm-security-stack-healthcheck.service` está em estado `failed`; a execução investigada retornou código de saída **2**.
- Os registros oficiais do journal apontam precisamente **duas falhas**: `FAIL_CONTAINER=jm-elastic-fleet-server` e `FAIL_FLEET_SERVER_TLS_HTTP=000`; o próprio script registrou `CHECK_ERRORS=2 WARNINGS=0`.
- O contêiner Docker `jm-elastic-fleet-server` apresenta `status=exited`, `running=false`, `exitCode=255`, `oomKilled=false` e `finishedAt=2026-12-06T23:03:06.180920178Z`.
- A imagem declarada no inspect é `docker.elastic.co/elastic-agent/elastic-agent:9.5.7`. Isso é uma imagem do contêiner, **não** uma certificação da versão de todos os componentes da VPS.
- Nos logs disponíveis de 06/12 às 22:57 UTC, o Fleet Server ainda reportava estado **HEALTHY**. Não há, nas linhas examinadas, evidência conclusiva da causa do encerramento posterior.
- O healthcheck também registrou `PASS_ELASTIC_AGENT_ENDPOINT_COMPONENT` e `PASS_ELASTIC_DEFEND_ENDPOINT_RUNNING`. Portanto, **não** há evidência suficiente para declarar todos os controles Elastic indisponíveis ou a VPS comprometida.
- O serviço é do tipo systemd `oneshot`, executado por `/usr/local/sbin/jm-security-stack-healthcheck` e agendado por timer. Não é um daemon de longa execução.
- SentinelX respondeu `service_not_allowed` ao tentar consultar esse serviço por seu nome: a política atual só permite operações selecionadas sobre `docker`, `nginx` e `sentinelx-cloud-core`. A política foi respeitada.

## 2. Interpretação e impacto

**Causa imediata do alerta:** o Fleet Server está parado e não responde ao teste HTTPS/TLS do healthcheck. **Causa primária do exit code 255:** ainda não identificada. Um `oomKilled=false` não autoriza concluir que não houve qualquer problema de memória fora do mecanismo OOM do Docker.

**Risco:** administração e distribuição de políticas de agentes podem ficar degradadas; efeitos nos agentes, integridade dos índices e capacidade de ingestão precisam ser verificados. Os componentes marcados `PASS_...` continuam distintos do Fleet Server.

## 3. Roteiro de diagnóstico, sem mudanças automáticas

1. Conferir `docker inspect` do Fleet Server (estado, política de reinício, volumes, eventos de daemon e redes) e o histórico de logs ao redor de **2026-12-06 23:03 UTC**, sem imprimir credenciais ou tokens de enrollment.
2. Comparar o Compose efetivamente implantado, dependências Elasticsearch/Kibana e status dos demais contêineres.
3. Verificar validade dos certificados TLS de Fleet e a configuração de URL/porta esperada pelo healthcheck, sem contornar a verificação TLS.
4. Verificar se o contêiner saiu voluntariamente, por parada externa, falha de inicialização, perda de armazenamento ou reinício do daemon. Não atribuir causa sem logs ou eventos.
5. Preparar snapshot e plano de rollback da configuração; obter aprovação operacional antes de reiniciar contêineres ou mexer em políticas.
6. Somente depois de corrigir a causa, executar teste de Fleet, comunicação dos agentes e healthcheck completo. Exigir **`CHECK_ERRORS=0`**, serviço systemd sem falha e endpoint TLS validado.
7. Monitorar por múltiplos ciclos do timer e confirmar que não há regressão na ingestão nem nos agentes registrados.

## 4. Critérios objetivos de encerramento

- [ ] Causa do exit 255 determinada e documentada com evidência.
- [ ] Fleet Server funcionando e mantendo estado de saúde estável.
- [ ] TLS validado com certificado e hostname corretos.
- [ ] Agentes conseguem se conectar e aplicar políticas de teste.
- [ ] `jm-security-stack-healthcheck.service` finaliza com código zero e nenhum `FAIL_` em três ciclos consecutivos.
- [ ] Não houve perda ou interrupção de ingestão ou de outras ferramentas de segurança.
- [ ] Reversão e recuperação testadas.

## 5. Outras observações ainda abertas

- O serviço de backup offsite `jm-backup-offsite-drive.service` continua com `ConditionResult=no`; não foram encontrados `/root/.config/rclone/rclone.conf` nem `/etc/jm-backup-offsite/crypt-remote-verified`. Não criar marcador fictício.
- O Gateway registrou disco raiz em **71%**, aproximadamente **192 GB** livres, e alerta de saúde do serviço.
- O CodSpeed reprovou no SHA anterior `4944a4ef` em `new MatchSim` (+7,58%) e `snapshotMatch` (+4,06%). **Este resultado é histórico, não o status atual:** no SHA `c69c546`, a comparação pareada de **16/16 benchmarks foi aprovada** em [GitHub Actions](https://github.com/davizeiro12345678/jogomanager/actions/runs/47881335667). A CI desse SHA segue bloqueada pelo Lighthouse mobile, não pelo CodSpeed.

**Resultado:** investigação read-only concluída para a causa imediata; reparação **pendente**, sem reinício de contêiner, alteração de política, merge ou deploy.


## 6. Reavaliação privilegiada de somente leitura (07/12/2026, 18h UTC)

- Via Gateway com privilégio autorizado **somente para leitura**, `docker inspect` confirmou `RestartPolicy=no`, `RestartCount=0`, `State.ExitCode=255`, `State.OOMKilled=false` e `State.FinishedAt=2026-12-06T23:03:06.180920178Z` no contêiner Fleet.
- `journalctl --list-boots` confirmou mudanças de boot: 06/12 23:02:15 UTC, 07/12 00:25:26 UTC e 07/12 00:44:11 UTC. Há três boots após o encerramento da sessão iniciada em 02/12; as razões dessas reinicializações **ainda precisam ser identificadas**.
- O Docker iniciou às 23:02:57 UTC do dia 06/12. Durante o restabelecimento dos contêineres houve mensagens de erro de desmontagem e restauração. O Fleet encerrou às 23:03:06 UTC, durante essa sequência, e **não dispunha de política de reinício automático**. **Hipótese forte:** o incidente de reinicialização da máquina contribuiu para o Fleet não voltar automaticamente. A causalidade completa do código 255 ainda não foi estabelecida.
- Elasticsearch, Kibana e Wazuh Manager estavam ativos no momento da observação. Isso não significa que a ingestão ou as conexões Fleet estejam homologadas.
- O Gateway verificou por presença de arquivo, sem ler credenciais, que **ambos** os pré-requisitos declarados do backup externo não existem: `/root/.config/rclone/rclone.conf` e `/etc/jm-backup-offsite/crypt-remote-verified`. O serviço é ignorado por `ConditionPathExists`. Não se deve criar marcador fictício nem desativar a condição para produzir falso verde.
- Não houve reinício do Fleet, mudança de `restart policy`, configuração de backup, acesso a segredos, mudança do firewall nem alteração de produção.

### Próximas ações que dependem de evidências

1. Investigar eventos de reboot, comportamento do Docker na restauração e configuração declarativa do contêiner, inclusive se a ausência de política de reinício foi intencional; corrigir sem divergir da orquestração/Compose.
2. Identificar estado de certificados e componentes Fleet e conferir plano de rollback antes de iniciar o serviço. Após intervenção aprovada, testar TLS correto, healthcheck e políticas de agentes.
3. Para backup offsite, configurar destino criptografado legitimamente, validar credenciais de modo secreto e **testar uma restauração** antes de declarar recuperação concluída. Usar canal seguro de autorização, sem materializar credenciais em logs ou commits.
4. Manter esse incidente **P1 aberto** até provas de estabilidade e de restauração. O histórico de múltiplos reboots merece investigação independente.
