# ☠ pavuna private ☠

## Guia de comandos

**Prefixo fixo** · `$`. Onde a tabela lista um alias, acrescente o mesmo prefixo. Nos exemplos, `<valor>` é obrigatório e `[valor]` é opcional. Os controles com `1/0` ligam com `1` e desligam com `0`.

### Atalhos no grupo

| Envie | O que faz |
| --- | --- |
| `a` | Abre o grupo para todos enviarem mensagens. |
| `f` | Fecha o grupo para que só administradores enviem mensagens. |
| `d` | Apaga a mensagem à qual você respondeu. |
| `l` | Envia o link do grupo com botão para copiar. |
| `t` | Menciona os participantes sem exibir a lista de nomes. Pode responder a um texto para usá-lo como aviso. |
| `tk` | Responda a uma figurinha para reutilizá-la com seu nome no pacote, sem prefixo. |

`a`, `f`, `d`, `l` e `t` são atalhos de **administração**. Use a letra exata, minúscula e sozinha. Para `d`, responda à mensagem e envie só a letra. Para `t`, responda a um texto para usá-lo como aviso, ou envie `t` sozinho. O atalho `tk` é de **membros**: responda à figurinha e mande só `tk`. Também aceita `TK` e espaços antes ou depois. `,tk`, `$tk` e `$roubo` continuam disponíveis.

### Ativação do dono

1. Informe o telefone internacional da conta de dono no cadastro de `bash termux.sh`. Também pode usar o identificador completo de WhatsApp (`@lid` ou `@s.whatsapp.net`).
2. Quando o bot estiver conectado, envie exatamente `king private` no privado dele, pela conta de dono. Aguarde **Acesso de dono ativado.**
3. Para alterar o cadastro com o bot ligado, abra outra sessão do Termux na pasta do bot e execute `bash termux.sh dono`. Depois envie `king private` pela conta recém-cadastrada.

Se a ativação ficar sem resposta, envie `$meu-lid` no privado do bot pela conta pessoal e cadastre o identificador completo que ele retornar. Veja o [guia do Termux](./README.md).

**Dono** é a conta vinculada por esse processo. **Administração** é o cargo no grupo ou a conta do dono do bot já ativada. **Membros** podem usar os comandos comuns, sujeitos à configuração `$only-admin` do grupo. O bot precisa ser administrador do grupo para abrir, fechar, gerenciar cargos, remover membros e apagar mensagens de outras pessoas.

## ╍━ Dono

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$antinuke [1/0]` | `antnuke`, `anti-nuke` | Liga ou desliga o monitoramento de alterações de membros do grupo. Sem argumento, consulta o estado. |
| `$promover @pessoa` | `promove`, `promote`, `add-adm` | Promove a pessoa marcada a administradora. |
| `$ban @pessoa` | `banir`, `kick` | Remove a pessoa marcada. Também aceita resposta à mensagem dela. |
| `$on` | | Ativa o bot no grupo. |
| `$off` | `bangp` | Desativa os comandos do bot no grupo. |
| `$get-group-id` | `id-get`, `id-group` | Mostra o identificador do grupo atual. |
| `$set-menu-image` | `set-image`, `set-imagem-menu`, `set-img-menu`, `set-menu-imagem`, `set-menu-img` | Troca o banner do menu ao responder a uma imagem. |
| `$set-prefix` | `altera-prefix`, `altera-prefixo`, `alterar-prefix`, `alterar-prefixo`, `muda-prefix`, `muda-prefixo`, `mudar-prefix`, `mudar-prefixo`, `set-prefixo` | Informa que o prefixo do Pavuna é fixo em `$`. |
| `$set-spider-api-token <token>` | `altera-spider-api-token`, `alterar-spider-api-token`, `muda-spider-api-token`, `mudar-spider-api-token`, `spider-api-token` | Atualiza o token usado pelas integrações com a Spider X. Use no privado do bot. |
| `$exec <comando>` | | Executa uma operação de terminal no servidor do bot. |
| `$testing` | `teste` | Registra o estado da conta do bot no console. |

**Proteção do grupo.** O bot bloqueia `$promover` e `$ban` para qualquer conta sem acesso de dono. Uma tentativa de promoção silencia o autor e tira o cargo dele se for administrador. Uma tentativa de banimento tira o cargo de administrador do autor. O bot, a conta configurada e a conta criadora do grupo ficam protegidos. Com o anti-nuke ligado, o bot monitora promoção, rebaixamento e remoção nativos quando o WhatsApp identifica o administrador responsável. A medida depende do cargo do bot e do evento recebido. Alterações nativas já efetivadas pelo WhatsApp podem permanecer.

## ╍━ Administração

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$abrir` | `abri`, `abre`, `abrir-grupo`, `abri-grupo`, `abre-grupo`, `open`, `open-group` | Abre o grupo para todos enviarem mensagens. Atalho `a`. |
| `$fechar` | `fecha`, `fechar-grupo`, `fecha-grupo`, `close`, `close-group` | Restringe o envio de mensagens aos administradores. Atalho `f`. |
| `$delete` | `d`, `apagar`, `apaga`, `del`, `deletar` | Apaga a mensagem à qual você respondeu. Atalho `d`. |
| `$mute @pessoa` | `mutar` | Silencia a pessoa marcada. Também aceita resposta à mensagem dela. O bot tenta apagar as novas mensagens que recebe dela no grupo, inclusive mídia e tentativas de comando, até o desmute. |
| `$unmute @pessoa` | `desmutar` | Retira o silêncio da pessoa marcada. |
| `$rebaixar @pessoa` | `rebaixa`, `demote` | Retira o cargo de administrador da pessoa marcada. |
| `$warn @pessoa [/ motivo]` | `advertir`, `adverter`, `advt` | Aplica uma advertência à pessoa marcada. Também funciona ao responder à mensagem dela. Ao atingir o limite, a remoção por esse comando exige execução pelo dono. |
| `$unwarn @pessoa [/ list ou número]` | `perdoaradvertência`, `perdoaradvt`, `removeradvertencia`, `advtremove` | Retira a última advertência válida ou a numerada. Use `list` para ver as válidas. |
| `$warn-reactivate @pessoa [/ list ou número]` | `reativarwarn`, `reativaradvertencia`, `reativaradvt` | Reativa a última advertência revogada ou a numerada. Use `list` para ver as revogadas. |
| `$only-admin <1/0>` | `only-adm`, `only-administrator`, `only-administrators`, `only-admins`, `so-adm`, `so-admin`, `so-administrador`, `so-administradores`, `so-admins` | Limita a execução de comandos a administradores. |
| `$hide-tag [texto]` ou `t` sozinho | `to-tag`, `totag`, `t`, `marcar`, `marca`, `tag-all`, `tagall` | Envia um aviso com menções ocultas, sem listar nomes. Sem texto próprio, usa o texto respondido ou um aviso padrão. |
| `$set-name <nome>` | `set-group-name`, `mudar-nome-grupo`, `nome-grupo` | Altera o nome do grupo. |
| `$link-grupo` ou `l` sozinho | `link-gp` | Envia o convite com botão **Copiar link** e o endereço visível. Se o envio do botão falhar, envia o convite em texto. |
| `$limpar-chat` | `clean-chat`, `clean`, `clear-chat`, `clear`, `lc`, `limpa-chat`, `limpa`, `limpar` | Envia um separador no chat. As mensagens anteriores continuam no histórico. |
| `$agendar-mensagem <mensagem> / <tempo>` | `agendar` | Agenda uma mensagem na conversa, com atraso como `10s`, `5m` ou `2h`. |
| `$afk [motivo]` | `ausente` | Registra sua ausência no grupo e o motivo. |
| `$welcome <1/0>` | `bemvindo`, `boasvinda`, `boasvindas`, `boavinda`, `boavindas`, `welkom`, `welkon` | Liga ou desliga a mensagem de boas-vindas. |
| `$exit <1/0>` | `saida` | Liga ou desliga a mensagem de despedida. |
| `$auto-sticker <1/0>` | `auto-figu`, `auto-fig`, `auto-stick` | Liga ou desliga a conversão automática de mídia em figurinha. |
| `$auto-responder <1/0>` | | Liga ou desliga respostas automáticas no grupo. |
| `$add-auto-responder <termo> / <resposta>` | `add-auto`, `add-responder` | Cadastra um termo e sua resposta automática. |
| `$list-auto-responder` | `list-auto`, `list-responder` | Lista os termos, as respostas e os respectivos IDs. |
| `$delete-auto-responder <ID>` | `delete-auto`, `delete-responder`, `del-auto`, `del-responder`, `remove-auto-responder`, `remove-auto`, `remove-responder` | Remove uma resposta automática pelo ID. |
| `$block-wpp <telefone>` | `blok-wpp`, `bloquear-wpp` | Bloqueia esse número na conta de WhatsApp do bot. |
| `$saldo` | `balance` | Consulta as requisições restantes na Spider X API. |
| `$revelar` | `rv`, `reveal` | Reenvia mídia de visualização única quando o bot ainda consegue acessar seu conteúdo. |

### Menus e catálogo · administração

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$menu` | `help` | Mostra o banner original e o menu principal. |
| `$menuadm` | `menuadmin` | Abre o menu de administração. |
| `$menudono` | `menuowner` | Mostra os comandos do dono. A execução deles continua exigindo o dono ativado. |
| `$menufig` | `menufigurinhas` | Abre o menu de figurinhas. |
| `$menudl` | `menudownloads` | Abre a categoria de downloads. |
| `$menubn` | `menubrincadeiras` | Abre a categoria de brincadeiras. |
| `$menuia` | | Abre a categoria de inteligência artificial. |
| `$menuutil` | `menuutils` | Abre a categoria de informações e utilidades. |
| `$noprefix` | | Mostra os atalhos que funcionam sem prefixo. |
| `$comandos` | `catalogo` | Envia este guia como documento. |

Os menus e o catálogo exigem cargo de administrador no grupo ou acesso de dono ativado. `tk` e `$fig` continuam sendo comandos de membros.

Os menus usam letras estilizadas. É possível copiar `$ᴍᴇɴᴜᴀᴅᴍ` e outros comandos desse menu e enviá-los normalmente. Os atalhos sem prefixo continuam sendo letras comuns: `a`, `f`, `d`, `l`, `t` e `tk`.

### Filtros do grupo

Os filtros podem remover automaticamente membros que violem uma regra ativa.

| Comando | Aliases | Conteúdo filtrado |
| --- | --- | --- |
| `$anti-link <1/0>` | | Links enviados por membros comuns. |
| `$anti-audio <1/0>` | `anti-audios` | Áudios e mensagens de voz. |
| `$anti-call <1/0>` | `anti-ligacao` | Chamadas iniciadas no grupo. |
| `$anti-document <1/0>` | `anti-doc`, `anti-documento`, `anti-documentos` | Documentos e anexos enviados como arquivo. |
| `$anti-event <1/0>` | `anti-evento`, `anti-eventos` | Eventos do WhatsApp. |
| `$anti-image <1/0>` | `anti-img`, `anti-imagem`, `anti-imagens` | Imagens. |
| `$anti-lottie-sticker <1/0>` | `anti-lottie-figu`, `anti-lottie-figurinha`, `anti-lottie-figurinhas` | Figurinhas no formato Lottie. |
| `$anti-payment <1/0>` | `anti-pagamento` | Mensagens de pagamento que o bot conseguiu ler e confirmar. |
| `$anti-product <1/0>` | `anti-produto`, `anti-produtos` | Mensagens de produtos. |
| `$anti-status-grupo <1/0>` | `anti-marcacao-status-grupo`, `anti-marcação-status-grupo` | Menções ao grupo em status. |
| `$anti-sticker <1/0>` | `anti-figu`, `anti-figurinha`, `anti-figurinhas` | Figurinhas. |
| `$anti-video <1/0>` | `anti-videos` | Vídeos. |

## ╍━ Membros

### Menu, perfil e mídia

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$info <comando>` | `info-cmd`, `info-comando`, `info-command` | Consulta uma ficha de comando pelo nome do arquivo, como `$info menu`. |
| `$meu-lid` | `my-lid`, `lid` | Mostra o identificador da sua conta no WhatsApp ou da conta autora da mensagem à qual você respondeu. |
| `$ping` | `pong` | Mostra o tempo de resposta e informações do bot. |
| `$perfil [@pessoa]` | `profile` | Mostra o perfil da pessoa marcada ou o seu perfil no grupo. |
| `$suporte <pergunta>` | `ajuda` | Responde perguntas sobre o bot e a instalação. |
| `$sticker` | `f`, `s`, `fig` | Cria figurinha da imagem, GIF ou vídeo de até 10 segundos enviado ou respondido. Pacote: nome de quem pediu; autor: **🎈 Pavuna Private**. |
| `tk` sem prefixo | `$tk`, `$roubo`, `,tk` | Responda a uma figurinha no grupo. Grava apenas seu nome de exibição no WhatsApp no campo de pacote, com autor vazio. Preserva a imagem e a animação. |
| `$rename <pacote> / <autor>` | `renomear`, `rn` | Regrava manualmente pacote e autor da figurinha respondida. |
| `$attp <texto>` | | Cria figurinha animada de texto. |
| `$ttp <texto>` | | Cria figurinha estática de texto. |
| `$brat <texto>` | | Cria figurinha estática gratuita pela Zone API; também aceita uma mensagem de texto respondida. |
| `$bratvid <texto>` | `abrat` | Cria figurinha animada gratuita pela Zone API; também aceita uma mensagem de texto respondida. |
| `$removebg` | `rmbg`, `remove-bg` | Remove o fundo da imagem ou figurinha enviada ou respondida. |
| `$toimage` | `toimg` | Converte uma figurinha estática em imagem. |
| `$togif` | `gif` | Converte uma figurinha animada em GIF. |
| `$to-mp3` | `video2mp3` | Extrai o áudio do vídeo enviado ou respondido. |
| `$transcrever` | `transcribe` | Transcreve a mensagem de voz ou o áudio enviado ou respondido. |
| `$gerar-link` | `to-link`, `up`, `upload`, `gera-link` | Envia a imagem fornecida para o serviço de upload e retorna o link. |
| `$fake-chat @pessoa / <citação> / <resposta>` | `fq`, `fake-quote`, `f-quote`, `fk` | Monta uma citação fictícia e envia o texto de resposta. |

### Downloads e buscas

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$facebook <URL>` | `face`, `fb` | Baixa vídeo ou Reel do Facebook. |
| `$instagram <URL>` | `ig`, `inst`, `insta` | Baixa vídeo ou Reel do Instagram. |
| `$tik-tok <URL>` | `ttk`, `tik`, `tiktok` | Baixa vídeo do TikTok com reserva automática; também aceita um link em uma mensagem respondida e funciona no privado. |
| `$tik-tok-audio <URL>` | `tik-tok-mp3`, `tik-audio`, `tik-mp3`, `ttk-audio`, `ttk-mp3` | Baixa o áudio de um vídeo do TikTok. |
| `$xtwitter <URL>` | `twitter`, `x` | Baixa vídeos ou imagens de uma publicação do X. |
| `$yt-mp3 <URL>` | `youtube-mp3`, `yt-audio`, `youtube-audio`, `mp3` | Baixa o áudio de um vídeo do YouTube. |
| `$yt-mp4 <URL>` | `youtube-mp4`, `yt-video`, `youtube-video`, `mp4` | Baixa vídeo do YouTube. |
| `$play <busca>` | `musica` | Pesquisa catálogo, capa, créditos e link oficial; envia áudio da biblioteca local autorizada. |
| `$buscar musica <busca>` | | Pesquisa músicas ou artistas no catálogo. |
| `$playinfo [busca ou ID]` | | Consulta informações; sem argumento, mostra o último resultado da pessoa nesta conversa. |
| `$play-audio <busca>` | `pa` | Mantém a busca e o envio de áudio da integração anterior. |
| `$play-video <busca>` | `pv` | Busca pelo título e envia o vídeo. |
| `$pinterest <busca>` | `pin` | Busca imagens no Pinterest e as envia separadamente. |
| `$yt-search <busca>` | `youtube-search` | Mostra os resultados da busca de vídeos no YouTube. |
| `$cep <CEP>` | | Consulta endereço a partir do CEP. |

### Inteligência artificial

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$gemini <pergunta>` | `pavuna` | Consulta o Gemini. |
| `$deepseek <pergunta>` | `deep-seek` | Consulta o DeepSeek. |
| `$gpt-5-mini <pergunta>` | `gpt-5`, `gpt` | Consulta o GPT-5 Mini. |
| `$flux <descrição>` | | Gera uma imagem com Flux. |
| `$ia-sticker <descrição>` | `ia-fig` | Gera uma figurinha a partir de uma descrição. |
| `$tts <texto> [/ voz]` | `falar`, `text-to-speech` | Converte texto em áudio falado. Vozes `ana`, `joao` e `pedro`. A voz padrão é `joao`. |

### Montagens e efeitos

Envie a imagem com o comando na legenda ou responda à imagem.

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$blur` | `embaça`, `embaçar` | Desfoca a imagem. |
| `$bolsonaro` | | Insere a imagem na montagem de Bolsonaro. |
| `$cadeia` | `jail` | Aplica a montagem de cadeia. |
| `$contraste` | `contrast`, `melhora`, `melhorar`, `hd`, `to-hd` | Aumenta o contraste da imagem. |
| `$espelhar` | `muda-direcao`, `mudar-direcao`, `mirror` | Espelha a imagem. |
| `$gray` | `preto-e-branco`, `pb` | Converte a imagem em tons de cinza. |
| `$inverter` | `invert` | Inverte as cores da imagem. |
| `$pixel` | `pixel-art`, `px` | Aplica um efeito pixelado. |
| `$rip` | | Aplica a montagem de lápide. |

### Brincadeiras

| Comando | Aliases | O que faz |
| --- | --- | --- |
| `$abracar @pessoa` | `abraca`, `abraco`, `abracos` | Menciona a pessoa e envia uma reação de abraço. |
| `$beijar @pessoa` | `beija`, `beijo`, `kiss` | Menciona a pessoa e envia uma reação de beijo. |
| `$jantar @pessoa` | `janta` | Envia um convite de brincadeira para jantar. |
| `$lutar @pessoa` | `luta` | Envia uma reação de luta. |
| `$matar @pessoa` | `mata` | Envia uma reação fictícia de derrota. |
| `$socar @pessoa` | `soca`, `soco`, `socao` | Envia uma reação fictícia de soco. |
| `$tapa @pessoa` | | Envia uma reação fictícia de tapa. |
| `$dado <1–6>` | `dice` | Rola um dado e compara com o seu palpite. |

### Demonstrações

Esses comandos enviam amostras para mostrar como o WhatsApp apresenta cada tipo de conteúdo.

| Comando | Aliases | O que demonstra |
| --- | --- | --- |
| `$exemplos-de-mensagens` | `exemplos`, `help-exemplos`, `exemplo-de-mensagem`, `exemplo-de-mensagens`, `enviar-exemplos`, `enviar-exemplo` | Índice das demonstrações. |
| `$enviar-texto` | | Mensagem de texto e variações de formatação. |
| `$enviar-texto-colorido [texto]` | `texto-colorido`, `rich-texto` | Destaque de texto em uma mensagem rica. |
| `$enviar-codigo` | `codigo` | Formatação de código. |
| `$enviar-latex` | `latex`, `formula` | Renderização de fórmulas LaTeX. |
| `$enviar-tabela` | `tabela` | Tabela em uma mensagem rica. |
| `$enviar-resposta` | | Respostas e mensagens com citação. |
| `$enviar-mensagem-editada` | | Edição de uma mensagem enviada. |
| `$enviar-reacoes` | | Diferentes reações de mensagem. |
| `$enviar-botoes` | `enviar-botao`, `botoes-exemplo` | Botões em mensagens interativas. |
| `$enviar-carrossel` | | Carrossel de cartões. |
| `$enviar-lista` | `lista-exemplo`, `enviar-list` | Lista interativa de opções. |
| `$enviar-enquete` | `poll-example`, `exemplo-poll` | Enquete no grupo. |
| `$exemplo-gatilho [parâmetro]` | `gatilho-exemplo` | Mostra a origem de um acionamento por texto, botão ou item de lista. |
| `$enviar-contato` | | Envia o cartão de contato do bot quando a sessão disponibiliza seu telefone. |
| `$enviar-localizacao` | | Localização em mensagem. |
| `$enviar-reels` | `reels`, `rich-reels` | Reels em mensagem rica. |
| `$enviar-audio-de-arquivo` | | Áudio a partir de arquivo local. |
| `$enviar-audio-de-buffer` | | Áudio a partir de dados em memória. |
| `$enviar-audio-de-url` | | Áudio a partir de um endereço remoto. |
| `$enviar-documento-de-arquivo` | | Documento a partir de arquivo local. |
| `$enviar-documento-de-buffer` | | Documento a partir de dados em memória. |
| `$enviar-documento-de-url` | | Documento a partir de um endereço remoto. |
| `$enviar-gif-de-arquivo` | | GIF a partir de arquivo local. |
| `$enviar-gif-de-buffer` | | GIF a partir de dados em memória. |
| `$enviar-gif-de-url` | | GIF a partir de um endereço remoto. |
| `$enviar-imagem-de-arquivo` | | Imagem a partir de arquivo local. |
| `$enviar-imagem-de-buffer` | | Imagem a partir de dados em memória. |
| `$enviar-imagem-de-url` | | Imagem a partir de um endereço remoto. |
| `$enviar-sticker-de-arquivo` | | Figurinha a partir de arquivo local. |
| `$enviar-sticker-de-buffer` | | Figurinha a partir de dados em memória. |
| `$enviar-sticker-de-url` | | Figurinha a partir de um endereço remoto. |
| `$enviar-video-de-arquivo` | | Vídeo a partir de arquivo local. |
| `$enviar-video-de-buffer` | | Vídeo a partir de dados em memória. |
| `$enviar-video-de-url` | | Vídeo a partir de um endereço remoto. |
| `$funcoes-grupo` | | Mostra nome, dono, quantidade de membros, administradores e outros dados do grupo. |
| `$obter-dados-grupo` | | Mostra informações detalhadas do grupo. |
| `$obter-metadados-mensagem` | `metadados`, `info-msg` | Mostra metadados da mensagem atual ou da mensagem respondida. |
| `$raw-message` | `raw` | Exibe os dados brutos da mensagem recebida. |

## ☠ Modo brincadeiras

Administrador ou dono ativado: `$brincadeiras on/off/status`. O modo começa desligado em cada grupo. `$menubrincadeiras` abre as categorias; `$menujogos`, `$menuinteracoes`, `$menurank`, `$menurelacoes`, `$menusocial` e `$menuresenha` mostram os detalhes para administradores.

Os rankings sorteiam entre todos os integrantes. Pares aleatórios e enquetes sociais permitem inscrição com `$participar on/off`, também disponível como `$brincar`.

Consulte a [lista completa de comandos, aliases, regras dos jogos e pontuação](./docs/BRINCADEIRAS.md). Os comandos antigos de abraçar, beijar, socar, tapa, dado e seus aliases continuam disponíveis dentro do modo.
