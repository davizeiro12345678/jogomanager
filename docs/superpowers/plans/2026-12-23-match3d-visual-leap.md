# Match 3D: salto gráfico em quatro frentes

Coordenação: sessão "Três sessões e atualização gráfica Match 3D" (`local_b10f90da-38d5-4031-b628-54d1aa5329d6`), ramo `claude/match3d-graficos-coord-20261223`, cortado de `a171442e` (ponta do PR 179 em 23/12/2026).

O dono é brasileiro e não programa: fale com ele em português simples.

## O que a imagem mostra hoje

Linha de base na RTX 4060, `scripts/match3d-scenes.mjs`, 1280×720, qualidade Alta. Fotos em `C:\Users\user\security-tools\reports\2026-12-23-match3d\antes`.

1. **Dia e noite são quase iguais.** O gramado recebe a mesma luz chapada e a torcida tem o mesmo brilho nos três horários.
2. **Os atletas não projetam sombra.** O jogo desenha uma mancha redonda sob cada um (`soft-shadow.ts` e o lote `shadow` de `LowPlayers.tsx`). O mapa de sombras é assado uma vez, só com o estádio.
3. **A torcida parece confete.** Cores saturadas e uniformes, sem escurecer sob a cobertura nem sob o anel de cima, sem profundidade entre fileiras.
4. **O gramado parece plástico.** Faixas de corte com borda dura e um só tom; de perto, pontos escuros soltos; molhado, o reflexo vira manchas claras sem relação com os refletores.
5. **A chuva quase não aparece** na câmera de TV, e poucos riscos grossos cruzam a lente de perto. A neve é um ruído borrado.
6. **Os atletas parecem bonecos.** Pele e tecido lisos, muitos carecas, pouca leitura de rosto, cabelo e dobra de uniforme.

Medidas da base (média por quadro):

| Cena           | FPS | Desenhos |    Triângulos |
| -------------- | --: | -------: | ------------: |
| tv-dia         |  83 |      112 |     1.698.532 |
| tv-noite       | 107 |      133 |     1.689.646 |
| tv-chuva-noite |  86 |      116 |     1.675.006 |
| tv-por-do-sol  |  86 |      125 |     1.663.304 |
| tv-neve        |  94 |      131 |     1.689.260 |
| jogador-dia    |  76 |      152 |     1.510.930 |
| jogador-chuva  |  68 |      159 |     1.506.842 |
| lateral-tarde  |  69 |      167 |     1.880.606 |
| **gol-noite**  |  64 |      168 | **2.507.674** |
| torcida-dia    |  92 |      140 |     2.030.798 |
| cinema-noite   |  54 |      158 |     1.598.423 |
| diretor        |  69 |      128 |     1.491.562 |
| trilho-molhado |  74 |      174 |     1.844.768 |
| skycam         | 129 |       99 |     1.072.273 |
| media-dia      | 121 |      105 |       133.489 |
| media-noite    | 129 |      114 |       135.341 |
| baixa-dia      | 136 |       61 |        51.120 |

`gol-noite` já passa do teto de 2.200.000 triângulos. É defeito existente e precisa ser corrigido pela frente Estádio.

## Duas causas que achatavam a imagem

Corrigidas no commit `5c3a47e5`. Todo ajuste de cor e reflexo anterior a ele foi feito em cima do defeito e precisa ser conferido de novo.

1. **Alta e Média desenhavam sem curva de filme.** O compositor desliga o `toneMapping` do renderizador, então a exposição de cada horário não fazia nada. `post/FilmCurve.tsx` aplica o mesmo ACES depois do bloom.
2. **`envMapIntensity` era ignorado.** O three.js 0.187 usa `scene.environmentIntensity` em material sem `envMap` próprio, e tudo refletia o estádio com força 1. `graphics/material-environment.ts` entrega a cada material a força que ele declara, sem mexer em `envMap` e sem quebrar lote.

## Direção de imagem

Transmissão de futebol de verdade, não desenho animado: contraste entre campo iluminado e arquibancada escura, sombras com forma de gente, cor contida e material que reage à luz. O salto vem de **luz, sombra, material e movimento**. Os triângulos já estão no teto, então nenhuma frente aumenta geometria visível.

## Frentes e donos dos arquivos

Um arquivo tem um só dono. Precisa mudar o arquivo de outro? Mande o pedido exato à sessão dona e siga com outra coisa. Arquivo sem dono nesta lista: pergunte à coordenação antes.

### 1. Gramado e clima (`match3d-gramado`)

`src/components/game/stadium/`: `StadiumTurf`, `GrassChunks`, `GrassTufts`, `Puddles`, `PitchResponse`, `StadiumWeather`, `StadiumGoals`, `GoalNet`, `pitch-contact.ts`, `textures/{grass,lines,turf-detail,turf-tile,wear}.ts`.
`src/game/`: `pitch-material`, `turf-*`, `grass-*`, `pitch-wear-layout`, `pitch-markings-layout`, `puddle-*`, `weather-*`, `goal-net-surface`, `broadcast-surface`, e só a função `turfOptics` de `stadium-visual-calibration`.

### 2. Estádio e torcida (`match3d-estadio`)

`src/components/game/stadium/`: `CrowdLod`, `CrowdReaction`, `StadiumCrowdDecor`, `StadiumStructure`, `BowlStands`, `ArenaArchitecture`, `arena-architecture-builder`, `StadiumRoof`, `StadiumExterior`, `Props`, `StadiumAds`, `StadiumScoreboard`, `ClubIdentity`, `AmbientLife`, `SidelineLife`, `StaticBatch`, `static-batch-context`, `RigidActorBatch`, `crowd-*`, `textures/{ads,concrete,metal,roof-soffit,tifo}.ts`.
`src/game/`: `crowd-*`, `bowl-crowd-material`, `bowl-attendance`, `stadium-*` (menos `turfOptics`), `venue-profile`, `static-stadium-batch`, `rigid-actor-batch`.

### 3. Atletas, bola e sombras (`match3d-atletas`)

`src/components/game/players/`: `PlayerRig`, `MatchPlayers`, `LowPlayers`, `OfficialRig`, `player-rig-meshes`, `player-rig-face`, `soft-shadow`, `PlayerStudio*`, `player-studio-setup`, `AthleteHero3D`.
`src/components/game/stadium/`: `StadiumOfficials`, `BenchLife`, `StadiumBall`, `stadium-ball`, `textures/ball.ts`.
`src/game/`: `player-materials`, `player-lod-*`, `player-sculpt`, `player-hands`, `player-shorts`, `player-morphology`, `player-physique`, `player-model`, `match-face`, `match-rig-*`, `rig-*`, `official-rig`, `athlete-cloth`, `surface-finish`, `instanced-shirt-print`, `kits`, `graphics/{kit-atlas,player-surface}`, `textures/fabric`.

### 4. Luz, céu, imagem e orçamento (coordenação)

`Stadium3D`, `stadium/{StadiumScene,StadiumEnvironment,StadiumSky,Atmosphere,StadiumFloodlights,floodlight-*,StadiumGoalFx,StadiumCameraRig,StadiumCameraFraming}`, `textures/{sky,cloud-field,light-glow}`, `post/**`, `postfx/**`.
`src/game/`: `match-lighting`, `graphics/grade`, `graphics/shadow-map-budget`, `graphics-warmup`, `runtime-scene-budget`, `contracts/graphics-profile`, `quality-governor`, `graphics-presets`, `visual-settings`.
`scripts/compact-shader-source.ts`, `scripts/match3d-scenes.mjs`, este documento, `docs/critical-performance.md`, `AGENTS.md`, `package.json`.

### Ninguém destas quatro frentes edita

- **Sessão do Match 3D** (`local_3be85cf5-8572-468f-bf8c-50dd4f1a258e`), que cuida da física dos jogadores: `sim*.ts`, `match-physics*`, `match-*` da simulação, `player-rig-frame`, `player-rig-animation`, `player-athletic-mechanics`, `athlete-{dynamics,posture,pose-blender,secondary-motion}`, `animation*`, `gait-*`, `ground-contact`, `football-action`, `src/features/match/**`, `QuickLive`, `match.tsx`, `replays.tsx`, `cinematic/**`.
- **Sessões de interface** (PR 192 e filhas): páginas, `src/components/ui/**` e estilos.
- Revisões 2 a 9 da física, formato `ReplayFrame`, jogos salvos, `supabase/`, `.github/**`, lockfiles.

## Costuras entre as frentes

- **Direção da luz:** `matchLighting(...).keyPosition` e, à noite, os quatro `FLOODLIGHTS` de `floodlight-layout.ts`. Todos leem daí; ninguém inventa outra direção.
- **Sombra dos atletas:** a frente Atletas desenha a silhueta como camada própria sobre o gramado, sem editar `pitch-material.ts`. A frente Gramado garante que tufos e poças convivam com ela.
- **Sombra do estádio no campo:** só `roofPitchShade`, com a força de `matchLighting(...).standShade` e borda de ±0,6 m, igual em Alta e Média. Nenhuma parte da arquibancada usa `castShadow`: o mapa assado guarda apenas bancos e traves. Quem está dentro dessa sombra perde a luz principal pelo mesmo cálculo.
- **Novas propriedades em `StadiumScene.tsx`:** peça à coordenação com o nome, o tipo e o valor. A ligação entra no ramo da coordenação.
- **Exposição e cor final:** prontas em `5c3a47e5`. Calibre os materiais em luz linear, com valores físicos plausíveis, sem compensar a correção de cor.
- **Força da sombra:** `matchLighting(...).shadowStrength` vale 1 com sol ou refletor e 0,3 com céu fechado de dia. Toda sombra desenhada à parte usa o mesmo número.

## Limites desta entrega

- **Triângulos:** nenhuma cena acima da base. `gol-noite` tem de cair para 2.200.000 ou menos.
- **Desenhos em Alta:** no máximo +4 por frente em cada cena. Média: +1. Baixa e celular: zero.
- **Tempo de quadro:** no máximo 5% pior que a base, medido com a trava do PC, as duas versões na mesma sessão de medição.
- **JavaScript bruto** contra a base de `a171442e` (8.182.295 bytes em 565 arquivos): Gramado +5.000, Estádio +5.000, Atletas +7.000. O PR 179 tinha só 7.925 bytes livres; o compactador de shaders (`e561d703`) abriu mais 27.624. Ficam 4.000 reservados para a física. Prefira trocar código a somar.
- **Abertura das rotas:** nada disto pode entrar no carregamento inicial.
- `bundle:check`, lint sem avisos, tipos e testes verdes. Nunca afrouxe limite, pule teste nem transforme erro em aviso.

## Regras técnicas

- GLSL por `onBeforeCompile` só no caminho WebGL2; o caminho WebGPU mantém o material padrão.
- Troque a `customProgramCacheKey` ao mudar um shader. Nada pode compilar no meio da partida: confira `graphics-warmup.ts`.
- Nenhum pixel pode sair infinito ou NaN (`max(0.0, …)`, sem `pow` de base negativa): o bloom espalha e a tela pisca.
- O visual nunca sorteia com `Math.random` nem avança a simulação. Use `createStadiumCosmeticRng`.
- Sem pacote novo, sem textura baixada, sem segundo motor.
- Alocação zero por quadro em `useFrame`.
- Aparência nova de atleta passa primeiro no estúdio isolado (`player-studio.html`) e só depois entra nos 22 da partida.
- Descarte textura, geometria e material criados; o estádio monta e desmonta várias vezes.

## Ambiente

- `node_modules` não vem na pasta nova. Copie, sem instalar: `robocopy C:\Users\user\.gemini\antigravity\scratch\jogomanager-pr179-claude\node_modules node_modules /E /MT:16 /NFL /NDL /NJH /NJS /NP` (saída de 0 a 7 é sucesso). Não rode `npm install`.
- Portas: Gramado 4281, Estádio 4282, Atletas 4283, coordenação 4271.
- Banco gráfico: `node node_modules/vite/bin/vite.js --config scripts/graphics-vite.config.ts --host 127.0.0.1 --port <porta> --strictPort`.
- Fotos: `PLAYWRIGHT_MODULE=C:/Users/user/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright-core PLAYWRIGHT_CHROMIUM_EXECUTABLE="C:/Program Files/Google/Chrome/Application/chrome.exe" node scripts/match3d-scenes.mjs <pasta> <porta> [cenas]`.
- **Trava do PC**, também usada pelas sessões de interface e do Match 3D: antes de build, suíte completa ou medição de quadro, `mkdir /c/Users/user/AppData/Local/Temp/jm-pc.lock` (falhou = espere) e `rmdir` no fim. Trava com mais de 40 minutos está abandonada. Fotos não precisam da trava.
- Pare só os programas que você abriu. Nunca `git stash` sem nome, nunca `git push --force`.

## Entrega de cada frente

1. Uma melhoria por vez: causa, mudança, foto antes e depois na mesma cena, commit próprio no ramo da sessão.
2. Antes de cada commit, a varredura que a trava do Opsera exige, com os passos de `C:\Users\user\security-tools\COMO-TRABALHAR-UI.md`, seção "Antes de cada commit".
3. **Não enviar ao GitHub e não abrir PR.** A coordenação junta os ramos depois do "sim" do dono.
4. Ao terminar: tabela de antes e depois por cena (FPS, desenhos, triângulos), saldo de JavaScript, fotos em `C:\Users\user\security-tools\reports\2026-12-23-match3d\<frente>`, uma revisão independente do diff por subagente com os achados corrigidos, e a lista do que não foi testado.
