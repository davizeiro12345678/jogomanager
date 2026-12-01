# Contribuindo com o Pro Football Manager 3D

Obrigado pelo interesse em contribuir com o projeto. Este guia descreve o fluxo de contribuição sem substituir a licença ou as políticas de segurança.

## Antes de começar

- Leia o [README](README.md), a [licença](LICENSE) e os [avisos de terceiros](THIRD_PARTY_NOTICES.md).
- Verifique issues e PRs existentes antes de iniciar mudanças grandes. Descreva o problema, escopo, alternativas e critérios de aceitação.
- Relatos de vulnerabilidades devem seguir [SECURITY.md](SECURITY.md), não issues públicas com detalhes exploráveis.
- Preserve dados de usuários, segredos e ambientes de produção. Não execute testes intrusivos contra serviços sem autorização.

## Ambiente local

Use a versão Node.js indicada em `.nvmrc`, Git e npm. Consulte o README para requisitos adicionais, incluindo Rust/Cargo e serviços de teste quando necessários.

```sh
git clone https://github.com/davizeiro12345678/jogomanager.git
cd jogomanager
npm ci
cp .env.example .env
npm run dev
```

Configure exclusivamente valores locais ou de homologação autorizados. Nunca envie arquivos .env, credenciais, cookies, dumps ou dados pessoais ao GitHub. Não misture gerenciadores de dependências durante testes de desempenho; mantenha os lockfiles coerentes quando realmente alterar dependências.

## Fluxo de desenvolvimento

1. Crie uma branch de trabalho a partir da base apropriada; não misture alterações independentes.
2. Para correções de comportamento, reproduza o problema e adicione um teste de regressão antes da correção quando viável.
3. Faça alterações pequenas, revisáveis e documentadas. Preserve funcionalidades, traduções, acessibilidade e compatibilidade.
4. Execute os testes relevantes e registre resultados, ambiente e limitações.
5. Abra um pull request com descrição, causa, impacto, solução, evidências e risco residual. Não declare como aprovado um teste não executado.
6. Respeite checks obrigatórios, revisão e controles de release. Não faça deploy de produção sem autorização.

## Verificações básicas

```sh
npm run lint
npm exec -- tsc --noEmit --pretty false
npm test
PFM_LOCAL_VERIFY=1 npm run build
```

Conforme o escopo, execute também `npm run test:stress`, `npm run test:performance-gates`, `npm run wasm:test` ou `npm run graphics:build`. Consulte o README e os workflows de CI para detalhes. Não reduza critérios de qualidade para conseguir aprovação artificial.

Mudanças de interface devem incluir evidências antes/depois em desktop e mobile, testes de teclado, foco, traduções, responsividade e fluxos interativos. Mudanças no motor de jogo devem cobrir determinismo, regras, física, regressões, tempo de frame e condições reproduzíveis. Para desempenho, informe hardware, navegador, revisão, configuração e metodologia comparável.

## Direitos e licenciamento

Contribua somente com materiais sobre os quais possui os direitos e permissões necessários. As contribuições originais destinadas ao código abrangido devem ser disponibilizadas sob a licença aplicável do projeto, AGPL-3.0-only, sem presumir transferência de titularidade. Preserve avisos, atribuições e licenças de terceiros; declare a origem e os termos de novos recursos, dados e dependências. Não inclua material de licença desconhecida ou incompatível.

Consulte [LICENSE](LICENSE) e [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Este guia não modifica os direitos conferidos pela AGPL nem constitui um acordo separado de cessão de direitos autorais.

## Comunicação

Use linguagem respeitosa, objetiva e baseada em evidências. Separe fatos observados, hipóteses e resultados ainda não validados. Discussões técnicas e contribuições devem respeitar a privacidade de participantes e usuários.
