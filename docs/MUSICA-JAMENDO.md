# Pesquisa de música e biblioteca local

Comandos: `{prefix}play busca`, `{prefix}musica busca`, `{prefix}buscar musica busca`
e `{prefix}playinfo [busca ou ID]`. O prefixo vem de `getPrefix`, que atualmente
retorna `$` neste projeto. O reconhecimento de comandos não foi modificado.
O alias `play` foi transferido da integração antiga para a pesquisa Jamendo;
`play-audio` e `pa` mantêm o handler anterior. Não há aliases duplicados.

## Configurar a aplicação

1. Obtenha o Client ID da sua aplicação no [portal Jamendo](https://devportal.jamendo.com/).
   A aplicação padrão criada no cadastro também pode ser usada.
2. Execute `node scripts/configure-jamendo.mjs` na pasta do bot em cada aparelho.
3. Cole somente o Client ID. O script valida o acesso antes de salvar e atualiza
   `JAMENDO_CLIENT_ID` no `.env` privado sem apagar outras variáveis. Reinicie o bot.

O Client ID fornecido pelo proprietário foi configurado e validado nesta cópia
local do computador. O Client Secret não é necessário para estas consultas e não
foi usado nem salvo. O `.env` fica fora do Git. A configuração local tem
prioridade sobre a entrega pelo atualizador descrita abaixo.

As opções também estão no `.env.example`:

| Variável | Uso |
|---|---|
| `JAMENDO_CLIENT_ID` | Credencial da aplicação de leitura. |
| `JAMENDO_MONTHLY_LIMIT` | Orçamento local mensal, padrão 30.000 e máximo 35.000 consultas. A franquia efetiva é a do plano contratado no portal. |
| `PAVUNA_MUSIC_PRIVATE` | `false` desliga o módulo no privado. Com `PAVUNA_ONLY_GROUP_ID`, o privado exige `true` explícito. |

O contador fica em `database/jamendo-usage.json`, ignorado pelo Git. As reservas
são síncronas e a gravação é atômica. Reiniciar não zera a contagem do mês. Hits de
cache e consultas simultâneas deduplicadas não consomem novas chamadas.

## Entrega pelo atualizador

1. Com o bot atualizado e conectado, envie `$chavebot` como dono ativado no
   privado. O comando respeita o prefixo do bot e devolve a chave pública do
   aparelho em três linhas. A chave privada fica em `database/jamendo-device.pk8`.
2. No computador onde o Client ID já está configurado, execute
   `node scripts/send-jamendo.mjs LINHA1 LINHA2 LINHA3`, substituindo os três
   campos pelas linhas recebidas. O script verifica a digitação e prepara
   `src/music/jamendo-device.json` com o Client ID criptografado.
3. Publique o JSON pelo fluxo normal do projeto. Ao reiniciar após a atualização,
   a instalação que gerou a chave lê o pacote diretamente em memória. Teste
   com `$play lofi`. Nenhum comando do Termux é necessário para essa entrega.

O pacote atende a uma instalação por vez e precisa ficar disponível no projeto.
Em uma reinstalação que perca a chave privada, repita o procedimento. Outros
clones continuam usando suas próprias configurações. Só o Client ID da Jamendo
é transferido. O pacote usa X25519, HKDF-SHA256 e AES-256-GCM do Node.js.

## Pesquisa e escolha

A API é consultada por HTTPS, com `include=licenses`, MP3 de boa qualidade indicado
nos metadados, `limit=10`, `order=relevance` e inclusão de singles e faixas de álbum.
Nome, artista e álbum são considerados no ajuste de relevância, com normalização
de acentos, caixa, espaços e pequenas diferenças nas palavras. O melhor resultado
é apresentado automaticamente. Até quatro alternativas, somadas ao resultado
principal, completam as cinco opções. Se botões não forem aceitos pelo cliente,
as opções são enviadas em texto com o comando de seleção e o prefixo real.

As escolhas têm token, autor e conversa vinculados e expiram em 60 segundos.
Uma seleção de outra pessoa ou de outro grupo é recusada. Eventos duplicados
e cliques repetidos na mesma opção não repetem o envio. Há cooldown de três
segundos por pessoa/conversa, duas consultas simultâneas e fila máxima de 20.
As consultas têm prazo de 15 segundos incluindo fila, validação e resposta.

O cache só mantém metadados em memória durante 60 segundos, até 200 pesquisas.
Seleções são limitadas a 500 e a consulta do último resultado dura cinco minutos.
Um coletor único remove sessões vencidas. Não são gravadas cópias de áudios externos.
Os dados da consulta vão à Jamendo; identificadores do WhatsApp não vão à API.

A mensagem apresenta capa quando disponível, título, artista, álbum, duração,
data quando informada, licença e página oficial. Os créditos ao artista e à Jamendo
são mantidos. O link de download só é mostrado com `audiodownload_allowed === true`,
URL HTTPS oficial e licença Creative Commons identificável. Sem autorização, a
página oficial continua disponível. Capas são limitadas a 2 MiB; capa indisponível
não impede o envio das informações. O módulo não solicita o conteúdo dos campos
de áudio remoto; o usuário pode abrir o download oficial oferecido pelo catálogo.

URLs são analisadas por parser. O cliente restringe a consulta à origem da API,
usa DNS público validado e impede redirects com credenciais para outro domínio.
Chaves não aparecem em legendas, botões ou logs. As falhas são apresentadas em
português e sem respostas técnicas da API; códigos de diagnóstico ficam no console.

## Áudio local autorizado

No Termux, importe um arquivo seu ou autorizado por você:

```bash
node scripts/music-library.mjs add "$HOME/storage/downloads/faixa.mp3" --name "Minha faixa" --artist "Meu nome" --album "Meu álbum" --authorized
node scripts/music-library.mjs list
```

Use `{prefix}play local Minha faixa` para buscar somente na biblioteca. A busca normal
também considera os arquivos cadastrados. Se a API estiver sem chave ou indisponível,
um resultado local correspondente continua funcionando.

O importador copia o arquivo, preserva os bytes e grava o catálogo atomicamente em
`assets/local/music/catalog.json`. Esse diretório já é ignorado pelo Git. A marca
`authorized: true` é obrigatória. Existem até 500 faixas; cada arquivo pode ter até
16 MiB. MP3, AAC, M4A, Ogg/Opus e WAV compatíveis são aceitos após validar cabeçalho,
tamanho, caminho e FFprobe. O instalador Termux já inclui FFmpeg/FFprobe.

O envio usa arquivo local em streaming, `ptt: false`, formato original e citação do
pedido. `playinfo` mostra dados sem enviar o áudio, inclusive quando se escolhe uma
alternativa. Caminhos fora da biblioteca e atalhos que saiam dela são recusados.
A autorização é conferida novamente antes do envio. Uma capa local opcional pode
ser indicada no campo `cover` do catálogo com caminho relativo à mesma pasta.

## Arquivos e dependências

Criados:

- `src/services/jamendo.js`: consulta, timeout, fila, cache, deduplicação e erros.
- `src/music/metadata.js`, `errors.js` e `usage.js`: validação, relevância, licenças,
  mensagens, logs e cota mensal.
- `src/music/library.js`: catálogo autorizado e validação de áudio local.
- `src/music/command.js` e `private.js`: apresentação, escolhas, cooldown e rota privada.
- `src/commands/member/downloads/musica.js`: registro dos comandos.
- `scripts/music-library.mjs`: importação e listagem da biblioteca local.
- `scripts/configure-jamendo.mjs`: validação e configuração privada do Client ID.
- `scripts/configure-jamendo.test.mjs`: preservação da configuração existente.
- `src/test/jamendo.test.js`, `musicCommand.test.js` e `musicLibrary.test.js`.

Alterados: `.env.example`, `src/menu.js` apenas na categoria de downloads,
`src/commands/member/downloads/play-audio.js` apenas para realocar o alias `play`,
`src/middlewares/onMesssagesUpsert.js` para acrescentar a rota privada específica,
`src/services/httpMedia.js` com uma restrição opcional de origem, seu teste e a
documentação. O comportamento padrão do helper HTTP continua igual para os outros
serviços. Banners, figurinhas, brincadeiras, regras administrativas e integrações
de vídeo não foram substituídos. **Nenhuma dependência instalada ou removida.**

## Testes executados

`npm run test:all` teve **362 testes aprovados** em 62 suítes, sem falhas, cancelados ou
ignorados. A verificação inclui os testes anteriores do projeto.

Os novos testes cobrem nome/artista/álbum, acentos, resultado ausente, campo opcional,
licença e flag de download, URL inválida, chave ausente/inválida, HTTP 429/503,
timeout, JSON inválido, cache e deduplicação, orçamento mensal entre reinicializações,
prefixo real e alternativo nos exemplos gerados, escolha privada por usuário e
conversa, expiração, botões Baileys, capa e alternativa em texto, permissões de grupo,
privado, cooldown, eventos repetidos, envio local, bytes, formato e bloqueio de
arquivos que saiam da biblioteca. A restrição de redirects foi testada no helper.
O configurador também foi testado: preserva as demais variáveis, substitui uma
configuração anterior e mantém o arquivo intacto quando a validação falha.
Os testes de entrega cobrem a autorização do dono no privado, a persistência da
chave do aparelho, a leitura após reinício, a prioridade do valor local e a
rejeição de um pacote de outro dispositivo ou modificado.

Provas adicionais reais:

- O comando `node scripts/configure-jamendo.mjs` foi executado com o Client ID
  fornecido: validou a API, preservou as outras variáveis do `.env` e não exibiu
  a credencial na saída.
- A API Jamendo foi consultada com um ID propositalmente inválido e respondeu com
  o código documentado **5**. O módulo identificou a configuração inválida.
- Com o Client ID válido, as buscas por `instrumental`, `lofi` e `eletrônica`
  retornaram dez faixas cada, incluindo licença, opção oficial de download e capa.
- A busca pelo artista `Shenoz` retornou dez faixas e incluiu o artista procurado.
  Uma sequência alfabética sem correspondência retornou zero resultados. A consulta
  por ID de uma faixa existente também funcionou. O campo de busca livre da API
  pode interpretar pontuação e sugerir resultados mais amplos; a ordem final leva
  em conta os metadados e a relevância fornecida pelo catálogo.
- A capa real de uma busca `instrumental` foi recebida: **19.841 bytes**. O
  controlador montou a mensagem com a identidade visual e cinco botões, entregue
  a um socket simulado. Nenhum conteúdo de áudio externo foi solicitado.
- O áudio de exemplo já presente no projeto passou por cabeçalho e FFprobe real:
  MP3, **69.696 bytes**, **5 segundos**.
- O importador foi executado numa cópia temporária isolada com esse arquivo local:
  uma faixa foi cadastrada, `authorized: true`, e os bytes copiados eram idênticos.
  A cópia temporária foi removida; a biblioteca real do usuário não foi alterada.

Limites da validação: não foi feita conexão com uma conta WhatsApp real. A entrega
e as interações do WhatsApp foram testadas com sockets simulados; as consultas e a
capa acima vieram da API real. Não foi baixado áudio externo. A licença e a
disponibilidade efetiva continuam sujeitas ao catálogo e ao download oficial da
plataforma.

Referências: [tracks](https://developer.jamendo.com/v3.0/tracks),
[códigos de resposta](https://developer.jamendo.com/v3.0/response-codes),
[portal](https://devportal.jamendo.com/) e
[termos de uso](https://devportal.jamendo.com/api_terms_of_use).
