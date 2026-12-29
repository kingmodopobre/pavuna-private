# ✰ brincadeiras · pavuna private

O prefixo continua sendo o definido pelo projeto (`$` nesta instalação). Nos exemplos abaixo, `{prefix}` representa esse prefixo. Nenhum sistema novo de prefixos foi criado. Menus continuam restritos a administradores e ao dono ativado.

## Ligar no grupo

Somente administrador ou dono ativado: `{prefix}brincadeiras on`, `off` ou `status` (também aceita `1/0`). O padrão é desligado para cada grupo. Desligar cancela as partidas e pedidos pendentes; preserva pontos e casais salvos. Os demais comandos do bot continuam com suas regras anteriores.

Os menus são `{prefix}menubrincadeiras`, `menujogos`, `menuinteracoes`, `menurank`, `menurelacoes`, `menusocial` e `menuresenha`. Use o prefixo em cada nome.

**Rankings sorteiam entre todos os integrantes, inclusive contas sem inscrição, sem excluir membros por cargo ou cadastro.** Cada lista exibe até 10 diferentes. O sorteio muda a cada dia no fuso de São Paulo; é fictício e não avalia atributos reais. O bot também pode ser sorteado, conforme o pedido de incluir todos.

`{prefix}participar on/off` (alias `brincar`) controla somente pares aleatórios e votações sociais. Não exclui ninguém dos rankings. Ship também aceita duas menções ou uma menção junto do autor.

## Como jogar

- Velha e duelo: mencione outra pessoa; ela usa o nome do jogo seguido de `aceitar` ou `recusar`. Na velha, jogue de 1 a 9. No duelo, responda à conta de matemática. `desistir` encerra a partida.
- Pedra, papel e tesoura: `{prefix}jokenpo pedra` enfrenta o bot. Mencione outra pessoa para desafiar; após aceitar, cada participante recebe instruções no privado. As escolhas ficam escondidas até ambos jogarem. Só esse protocolo de partida é atendido no PV; os demais comandos privados mantêm o comportamento anterior.
- Forca: `{prefix}forca` ou `{prefix}forca animais`; depois `{prefix}forca a` ou a palavra inteira. São seis erros, letras repetidas não consomem tentativa e acentos são reconhecidos.
- Anagrama e palavra secreta: inicie, responda usando o mesmo comando; `dica` oferece até duas pistas.
- Quiz: `{prefix}quiz` ou `{prefix}quiz tecnologia`; responda com A–D ou a alternativa completa. Cada pessoa tem uma tentativa por pergunta. Primeira resposta certa vence. Há dez categorias, incluindo Free Fire, futebol, animes, filmes, geografia, história, matemática, tecnologia, cultura e conhecimentos gerais.
- Charada, adivinhe, matemática, emojis, capital e bandeira: o comando abre uma pergunta; repita o comando com sua resposta para tentar. A primeira correta vence.
- Número: `{prefix}adivinhenumero`; quem iniciou tem sete chances de achar o número de 1 a 100 com pistas de maior/menor.
- Memória: `{prefix}memoria`; tente duas posições, como `{prefix}memoria 1 7`. São seis pares. Erros revelam as duas cartas para lembrar; acertos ficam abertos. Ao terminar, os pares encontrados determinam a pontuação.

Cada tipo tem uma sessão por grupo. Forca e memória têm até três minutos de inatividade; outras perguntas duram um minuto; partidas aceitas entre duas pessoas têm dois minutos de inatividade. Convites expiram em 60 segundos. Um único coletor remove sessões vencidas, sem guardar sockets. Mensagens comuns não são tratadas como jogadas. O cooldown das brincadeiras é de dois segundos por pessoa e grupo.

## Casais e pontos

`casar` ou `namorar` com uma menção abre um pedido por 60 segundos. Só o destinatário usa `aceitar` ou `recusar`. `meucasal`, `divorciar` e `terminar` consultam ou encerram o vínculo. Se também houver convite de jogo, use `{prefix}aceitar jogo` ou o nome do jogo seguido de `aceitar`. Os relacionamentos são fictícios e separados por grupo.

O placar salva pontos, vitórias, derrotas, empates, partidas, acertos e sequência. Vitórias comuns dão 10 pontos; empate, 3. Jokenpo contra o bot dá 5 por vitória e 1 por empate. Memória dá 2 por par. Interações, sorteios, ships e rankings de resenha não pontuam. O encerramento tem identificador para não premiar a mesma partida duas vezes.

Fotos de ship começam desligadas. Um administrador pode usar `{prefix}brincadeiras fotos on/off`. Mesmo ligadas, só aparecem se o WhatsApp permitir consultar a foto; indisponibilidade de foto não bloqueia a brincadeira.

## Conteúdo e serviços

| Banco local | Itens |
|---|---:|
| Verdade |150|
| Desafios textuais |150|
| Eu nunca |150|
| Você prefere |100|
| Quem é mais provável |100|
| Piadas |100|
| Cantadas |100|
| Elogios |100|
| Conselhos |100|
| Charadas com respostas |100|
| Palavras |300|
| Quiz com quatro alternativas |300|
| Emojis com respostas |100|

Total: **1.850 registros**, em 13 JSON. Os bancos podem ser editados diretamente; `scripts/build-fun-content.mjs` e `scripts/fun-texts.mjs` reproduzem a versão inicial. As perguntas com situações e os desafios têm modelos de tarefas distintos; conselhos, elogios, cantadas e piadas são textos individuais.

[Nekos.best](https://docs.nekos.best/getting-started/api-reference.html) fornece GIFs de interações. O bot se identifica com User-Agent do projeto, converte em MP4/H.264 sem áudio, preserva proporção e usa gifPlayback. Limites de download, concorrência e temporários são controlados.

[Truth or Dare](https://docs.truthordarebot.xyz/api-docs) fornece perguntas PG. Há fila global de até 5 chamadas a cada 5 segundos. O [MyMemory](https://mymemory.translated.net/doc/spec.php) traduz sem chave, com cache de até 1.000 traduções por 30 dias e orçamento conservador de 4.500 caracteres por dia. Só a pergunta pública da API vai para tradução, sem dados do grupo. Texto em inglês, impróprio ou inválido é substituído pelo banco local; desafios externos só passam se forem ações textuais. Não existe filtro automático infalível. As enquetes têm alternativa em texto se o cliente não aceitar o envio nativo.

Os dados ficam em `database/brincadeiras.json` e `database/brincadeiras-traducoes.json`, ignorados pelo Git. Nenhuma dependência nova ou serviço pago. FFmpeg já é instalado pelo assistente Termux.

## Interações e reações

- `{prefix}beijar`, `{prefix}beijo`, `{prefix}beija`, `{prefix}kiss`
- `{prefix}abracar`, `{prefix}abraco`, `{prefix}abraca`, `{prefix}abracos`
- `{prefix}tapa`
- `{prefix}soco`, `{prefix}socar`, `{prefix}soca`, `{prefix}socao`
- `{prefix}chutar`
- `{prefix}morder`
- `{prefix}carinho`, `{prefix}cafune`
- `{prefix}cosquinha`
- `{prefix}cutucar`, `{prefix}beliscar`
- `{prefix}agarrar`
- `{prefix}maosdadas`
- `{prefix}carregar`
- `{prefix}selinho`
- `{prefix}mandarbeijo`
- `{prefix}cumprimentar`
- `{prefix}tocaqui`
- `{prefix}alimentar`
- `{prefix}encarar`
- `{prefix}bonk`
- `{prefix}dancar`
- `{prefix}chorar`
- `{prefix}rir`
- `{prefix}sorrir`
- `{prefix}dormir`
- `{prefix}correr`
- `{prefix}comer`
- `{prefix}pensar`
- `{prefix}piscar`
- `{prefix}vergonha`
- `{prefix}bravo`
- `{prefix}feliz`
- `{prefix}confuso`
- `{prefix}chocado`
- `{prefix}entediado`
- `{prefix}aplaudir`
- `{prefix}bocejar`
- `{prefix}facepalm`
- `{prefix}acenar`
- `{prefix}revirarmesa`

## Jogos

- `{prefix}jogodavelha`
- `{prefix}forca`
- `{prefix}anagrama`
- `{prefix}quiz`
- `{prefix}duelo`
- `{prefix}pedrapapeltesoura`
- `{prefix}adivinhe`
- `{prefix}matematica`
- `{prefix}charada`
- `{prefix}adivinheemoji`
- `{prefix}capital`
- `{prefix}bandeira`
- `{prefix}palavrasecreta`
- `{prefix}adivinhenumero`
- `{prefix}memoria`
- `{prefix}jokenpo`

## Relacionamentos

- `{prefix}ship`
- `{prefix}casal`
- `{prefix}casardodia`
- `{prefix}casar`
- `{prefix}aceitar`
- `{prefix}recusar`
- `{prefix}divorciar`
- `{prefix}meucasal`
- `{prefix}pegaria`
- `{prefix}compatibilidade`
- `{prefix}amor`
- `{prefix}crush`
- `{prefix}almagemea`
- `{prefix}namorar`
- `{prefix}terminar`

## Rankings fictícios

- `{prefix}rankbonitos`
- `{prefix}rankfofoqueiros`
- `{prefix}rankgado`
- `{prefix}rankcorno`
- `{prefix}rankengracados`
- `{prefix}rankricos`
- `{prefix}rankpobres`
- `{prefix}rankdorminhocos`
- `{prefix}rankatrasados`
- `{prefix}rankdramaticos`
- `{prefix}rankinteligentes`
- `{prefix}rankesquecidos`
- `{prefix}rankromanticos`
- `{prefix}rankpreguicosos`
- `{prefix}rankbagunceiros`
- `{prefix}rankfamosos`
- `{prefix}rankviciados`
- `{prefix}rankestilosos`

## Resenha

- `{prefix}sorteio`
- `{prefix}roleta`
- `{prefix}porcentagem`
- `{prefix}faltouquanto`
- `{prefix}chance`
- `{prefix}dado`
- `{prefix}dice`
- `{prefix}moeda`
- `{prefix}caracoroa`
- `{prefix}escolher`
- `{prefix}bolamagica`
- `{prefix}previsao`
- `{prefix}conselho`
- `{prefix}frase`
- `{prefix}cantada`
- `{prefix}piada`
- `{prefix}elogio`
- `{prefix}apelido`
- `{prefix}desculpa`
- `{prefix}motivacao`
- `{prefix}sortedia`
- `{prefix}sorte`
- `{prefix}detector`
- `{prefix}medidor`

## Perguntas e enquetes

- `{prefix}verdade`
- `{prefix}desafio`
- `{prefix}verdadeoudesafio`
- `{prefix}eununca`
- `{prefix}voceprefere`
- `{prefix}vcprefere`
- `{prefix}quememaisprovavel`
- `{prefix}paranoia`

## Pontuação

- `{prefix}pontos`
- `{prefix}meuspontos`
- `{prefix}rankjogos`
- `{prefix}topjogadores`
- `{prefix}estatisticas`

