# PR #179 — vigas próximas à câmera de transmissão

Base desta continuação: `02a118731117440304c5afaf1f5329c2458fbdb7`. O PR permanece em Draft/HOLD, sem merge ou publicação.

## Problema e alteração

A cobertura opaca já havia sido removida do enquadramento da câmera TV elevada, mas parte das vigas próximas ainda cruzava a imagem. A estrutura foi dividida entre a parte permanente e o lado +Z controlado pela câmera. O grupo controlado foi identificado como dinâmico para não ser incorporado pelo agrupamento estático ancestral, evitando geometria obsoleta e reconstrução do lote ao mudar de câmera.

## Evidências desta continuação

- Antes da correção, dois testes da partição e do raio da câmera falharam. Um teste adicional também reproduziu a incorporação incorreta ao lote estático.
- Depois da correção: 28 testes focados aprovados em cinco arquivos, incluindo estrutura, visibilidade, câmera e agrupamento dinâmico. Lint focado, Prettier, TypeScript e `git diff --check` passaram.
- Em comparação independente com a base, buffers de posições, normais, UVs e índices da malha completa foram idênticos para 3, 4, 5, 6, 7, 8, 12 e 14 anéis.
- Fixture de navegador com o componente real e lote ancestral: câmera baixa → elevada → baixa; grupo visível → oculto → visível, sem incluir suas três malhas nas fontes estáticas e sem trocar o lote observado.
- Capturas antes/depois: Chrome com SwiftShader, três câmeras (TV, lateral e torcida), desktop 1440×1000 e mobile 390×844; 12 capturas, sem exceções de página ou respostas HTTP de erro nas amostras. A fixture usa a mesma seed e qualidade média; não é um benchmark de desempenho.
- Build gráfico aprovado. O Vite ainda emitiu avisos sobre imports sem extensão na configuração e chunks maiores que 500 kB; não houve ajuste de limites.

## Limites e próximos gates

Ainda há estruturas e espectadores no primeiro plano. Validar outras cenas, enquadramentos, navegadores e dispositivos, além de draw calls e frame time em GPU física. Os testes locais não certificam o CI do novo commit. Permanecem pendentes homologação de autenticação/passkeys/MFA, checkout Stripe sandbox e webhooks, multiplayer real, restauração externa e partida completa com replay. Não modificar limiares de performance nem usar credenciais de produção para contornar staging.
