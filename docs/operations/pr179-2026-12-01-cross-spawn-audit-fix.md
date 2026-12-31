# PR #179 — Correção pontual de dependência crítica em 01/12/2026

## Identidade
Base ac8756be51c720b48d941be2a09d5c02d0768ac4, sem alterações em produção, sem merge na main, sem cobrança, sem alteração de segredos. Vulnerabilidade detectada pelo próprio GitHub Actions / Quality Gates no merge SHA 493071db3719d6875d3bb2c19bb48ceab697dd01 em `npm audit --omit=dev --audit-level=high`.

## Vulnerabilidade identificada
- GHSA-ghv9-86vm-4v8m, cross-spawn versão 7.0.6, vulnerabilidade crítica de injeção de comandos envolvendo batch files no Windows.
- Instalação transitiva proveniente de @modelcontextprotocol/client, @modelcontextprotocol/sdk, cross-env e eslint.
- O projeto não utiliza cross-spawn como dependência raiz.
- Faixa vulnerável observada no audit: >=7.0.0 <7.1.0. Corrigido para 7.1.2 (versão consultada no npm em 01/12/2026).

## Alterações
Apenas `package-lock.json` e `bun.lock` têm a entrada de `cross-spawn` corrigida de 7.0.6 para 7.1.2, inclusive integridade SHA-512 disponibilizada pelo npm registry. O `bun.lock` foi alinhado sem alterar `bunfig.toml`, sem reduzir `minimumReleaseAge=604800` e sem modificar a lista de exceções. Verificação de Bun 1.4.5 `install --frozen-lockfile --lockfile-only --ignore-scripts` passou. Nenhum teste ou quality gate foi enfraquecido.

## Verificações locais (worktree isolado)
- `npm ci --ignore-scripts --no-audit --no-fund` instala cross-spawn 7.1.2.
- `npm audit --omit=dev --audit-level=high`: found 0 vulnerabilities.
- Vitest focado: 6/6 em 3 suítes (apito, inicialização lazy do Worker e acessibilidade QuickLive).
- ESLint focado zero warnings, TypeScript `tsc --noEmit` e `git diff --check` aprovados.
- Testes RED/GREEN da acessibilidade foram concluídos no commit anterior ac8756be51c720b48d941be2a09d5c02d0768ac4, não repetidos como nova correção de dependência.

## Release gates e riscos residuais
- CodSpeed ABBA same-runner inicialmente falhou em Rust/WASM 16 radial +4.37%; rerun da job falha foi solicitado e a execução posterior concluiu success. Não atribuir ganhos a comparações CodSpeed com CPUs distintas.
- Full Quality Gates do SHA ac8756be51c720b48d941be2a09d5c02d0768ac4 falhou **por este npm audit crítico**; CI desta nova revisão e homologação autenticada ainda precisam comprovar status próprio antes de release.
- Esta atualização de lockfiles não certifica produção, GPU física, multiplayer autenticado, 90 minutos renderizados, restauração externa ou segurança da totalidade de dependências futuras.
