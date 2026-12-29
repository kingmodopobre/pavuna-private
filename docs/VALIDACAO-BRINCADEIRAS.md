# Validação do modo brincadeiras

Correção posterior: os rankings passaram a **top 3**, com porcentagens e menções
nativas `@número` ligadas ao mesmo JID informado em `mentions`. Isso corrige o
`@participante` que aparecia quando o WhatsApp não fornecia nomes nos metadados.
O telefone é usado quando disponível; dados somente com LID também são suportados.
Os 15 testes direcionados de brincadeiras/rankings passaram nesta correção.
O mesmo formato de menção nativa passou a ser usado nas interações e no placar.
Na verificação final conjunta, os **329 testes do projeto passaram**.

Implementação no projeto existente: `src/fun/` reúne armazenamento, sessões,
identidades, conteúdo, serviços externos, jogos, pontuação, rankings, pares,
interações e menus. Os bancos estão em `src/fun/content/` (13 JSON, **1.850 itens**).
Os geradores editoriais são `scripts/build-fun-content.mjs` e `scripts/fun-texts.mjs`.

Comandos novos: `src/commands/admin/brincadeiras.js`, `menus-brincadeiras.js`,
`src/commands/member/funny/jogos-e-resenha.js` e `participar.js`. Os arquivos de
abraçar, beijar, socar, tapa e dado mantêm os aliases antigos e usam o novo modo.
Jantar, lutar e matar mantêm seus handlers, agora sujeitos à ativação e cooldown.
`src/menu.js` ganhou as categorias. `onMesssagesUpsert.js` atende somente as escolhas
privadas de jokenpo de partidas aceitas, além dos comandos privados anteriores.

Não foi criado prefixo novo. `getPrefix` do projeto retorna `PREFIX`; a configuração
atual é `$` e não havia prefixos distintos por grupo. Os novos menus, exemplos e
ajudas usam esse mecanismo. As permissões passam pelo direcionador existente.
Não houve mudança em TikTok, figurinhas ou administração fora do modo nesta etapa.

O padrão é desligado por grupo. Jogos têm sessões limitadas, expiração e coletor
único sem manter sockets. Pontos e relacionamentos usam JSON com gravação atômica;
o identificador de partida evita recompensas duplicadas. Não há captura de mensagens
comuns como jogadas. O cooldown é de dois segundos por pessoa e grupo.

Os rankings incluem **todos os integrantes**, inclusive quem não usou `participar`.
Não há exclusão por cargo ou pela lista de voluntários. Até dez aparecem em cada
lista. Os resultados diários são fictícios. A lista de voluntários é usada apenas
para pares aleatórios e votações sociais, conforme a correção pedida durante o trabalho.

Testes executados:

- `npm run test:all`: **300 passaram**, 62 suítes, zero falhas e zero ignorados.
- `fun.test.js`: contagens/duplicidades de conteúdo, alternativas e contas do quiz,
  aliases sem conflitos, persistência, idempotência, expiração, isolamento de grupos,
  permissões administrativas, todos os jogos, memória, desafios, jokenpo privado,
  relacionamentos e cooldown. `funRuntime.js` cria cópias temporárias isoladas.
- `funApis.test.js`: limites de chamadas, tradução e cache entre instâncias, falhas
  e conteúdo recusado, alternativa local, enquetes, protocolo Baileys dos botões,
  FFmpeg com mocks, proporção/remoção de áudio, limpeza e menções por JID/LID.
- Ao vivo: as cinco rotas Truth or Dare responderam HTTP 200, tipo esperado e PG.
  MyMemory traduziu uma pergunta para português com HTTP 200. Nekos.best retornou
  metadados e um GIF real; FFmpeg completo converteu para MP4/H.264 **512×288**, sem
  trilha de áudio, **18 quadros**, **3,6 segundos**, **141.127 bytes**. FFprobe confirmou
  os dados. O temporário foi removido. O FFmpeg reduzido do CapCut não tinha libx264;
  a validação foi concluída usando outra instalação completa já existente no PC.
- Verificação de registro: 148 comandos do projeto, 541 aliases normalizados,
  nenhum conflito entre comandos diferentes.

Limites: não houve envio para WhatsApp real nem acesso à sessão do celular. Os
envios, grupos e fotos usam sockets simulados nos testes. Perguntas externas são
filtradas e traduzidas quando possível; erros, inglês restante ou conteúdo recusado
usam o banco local. Tradução automática e filtragem não garantem interpretação
perfeita. Fotos seguem a privacidade disponibilizada pelo WhatsApp e começam desligadas.
Sessões de jogos em andamento são encerradas ao reiniciar; os pontos e casais persistem.

Nenhuma dependência nova e nenhum serviço pago. Os comandos, regras e aliases
estão em [BRINCADEIRAS.md](./BRINCADEIRAS.md).

Referências verificadas: [Nekos.best](https://docs.nekos.best/getting-started/api-reference.html),
[Truth or Dare](https://docs.truthordarebot.xyz/api-docs) e
[MyMemory](https://mymemory.translated.net/doc/spec.php).
