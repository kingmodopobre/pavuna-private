# ☠ pavuna private

![Banner da Pavuna Private](./assets/images/pavuna-private-banner.jpg)

**Bot de moderação e utilidades para grupos de WhatsApp.** O prefixo é **`$`**. Use **`$menu`** para abrir o menu e **`$comandos`** para receber o [catálogo completo](./COMANDOS.md).

O banner e o avatar originais, com o balão vermelho, são o padrão. Os textos usam molduras, caveiras e negrito. `$menu`, suas categorias e `$comandos`, incluindo seus aliases, são comandos de administração do grupo; o dono ativado também tem acesso. Uma imagem sua definida por `$set-menu-image` continua tendo prioridade.

O menu segue o estilo `╔═━☠『 ᴍᴇɴᴜs 』`, com letras pequenas e assinatura **pavuna private** em minúsculas. As categorias são `$menuadm`, `$menudono`, `$menufig`, `$menudl`, `$menubn`, `$menuia`, `$menuutil` e `$noprefix`. Os comandos com letras estilizadas também podem ser copiados e enviados ao bot. O prefixo continua sendo `$`. O campo `grupo: on/off` reflete a ativação do bot naquele grupo.

A identidade também aparece nas respostas de comandos, avisos, boas-vindas, saídas e legendas. Links, menções e blocos de código são preservados; a decoração não altera os metadados das figurinhas nem o conteúdo copiado pelos botões.

## GitHub e instalação no Termux

O código fica no GitHub. A execução continua no celular, dentro do Termux.
Para instalar por Git, execute:

```bash
pkg update -y &&
pkg install -y git &&
git clone https://github.com/kingmodopobre/pavuna-private.git &&
cd pavuna-private &&
bash termux.sh
```

O assistente instala Node.js, npm, FFmpeg e tmux. O cadastro e pareamento são os mesmos descritos abaixo. Também há um [tutorial em texto](./INSTALAR-TERMUX.txt).

Se já instalou a versão ZIP em `~/pavuna-private`, ela precisa virar um clone Git para receber atualizações. Pare o bot, guarde a pasta antiga como backup e faça o clone. Copie apenas `database/`, `assets/auth/`, `.env` (se existir) e a imagem personalizada para a nova pasta antes de iniciar. Mantenha o backup até confirmar o funcionamento.

## Atualização automática

Enquanto a sessão está rodando, o bot verifica `origin/main` a cada 60 segundos. Quando uma nova versão é publicada, para o processo, aplica um avanço direto do Git, prepara as dependências e reinicia usando a sessão salva. Se a instalação da nova versão falhar, tenta restaurar a versão anterior. Uma falha de rede adia a busca.

`database/`, `.env`, `assets/auth/`, temporários e a imagem personalizada em `assets/local/` são locais e ficam fora do repositório. Alterações ou commits locais no código pausam a atualização automática até você resolver essas diferenças. Evite editar o código diretamente no celular; use `.env` para configurações e os comandos do bot para os dados dos grupos.

Para mudar as opções, copie `.env.example` para `.env`, edite e reinicie a sessão. `PAVUNA_AUTO_UPDATE=false` desliga as buscas; `PAVUNA_UPDATE_INTERVAL_SECONDS=300` muda o intervalo para cinco minutos.

No computador, a cópia de trabalho é `D:\Users\king\Documents\pavuna-private`. Depois de editar, publique com:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\publicar.ps1
```

Esse comando cria o commit das alterações e envia para o GitHub. O celular recebe a versão publicada na próxima busca. Para atualizar manualmente com o bot parado, use `bash termux.sh atualizar`.

## Instalação alternativa por ZIP

1. Coloque `pavuna-private-termux.zip` na pasta **Downloads** do Android.
2. No Termux, rode `termux-setup-storage` e permita o acesso aos arquivos quando o Android pedir. [Manual do Termux](https://github.com/termux/termux-tools/blob/master/doc/termux.1.md.in)
3. Execute este bloco no Termux para extrair no diretório privado e iniciar.

```bash
pkg install -y unzip &&
unzip -o "$HOME/storage/downloads/pavuna-private-termux.zip" -d "$HOME" &&
cd "$HOME/pavuna-private" &&
bash termux.sh
```

No primeiro uso, o script instala as dependências e abre a sessão do bot no tmux. No cadastro de **dono**, informe seu número pessoal com DDI e DDD ou o identificador com `@lid`. No pareamento, informe o número da conta de WhatsApp que será usada pelo **bot**, também com DDI e DDD. Use contas distintas para poder mandar a mensagem de ativação no privado.

Quando o código aparecer no Termux, abra o WhatsApp da conta do bot e toque em **⋮ → Dispositivos conectados → Conectar dispositivo → Conectar com número de telefone**. Digite o código que o terminal mostrou. [Central de Ajuda do WhatsApp](https://faq.whatsapp.com/1324084875126592/?cms_platform=web&locale=pt_BR)

Quando o terminal confirmar a conexão, envie **`king private`** sozinho no privado do bot, pela sua conta de dono, e aguarde **Acesso de dono ativado.** Adicione a conta do bot ao grupo como administradora para usar a moderação.

## Deixar ligado e voltar ao terminal

Dentro da sessão do bot, pressione **Ctrl+B**, solte as teclas e pressione **d** minúsculo para voltar ao terminal com o bot rodando. No celular, segure o botão de baixar o volume e toque **b** para enviar **Ctrl+B**. [Guia do tmux](https://github.com/tmux/tmux/wiki/Getting-Started#attaching-and-detaching) [Manual do Termux](https://github.com/termux/termux-tools/blob/master/doc/termux.1.md.in)

O script solicita o wake lock enquanto o bot roda. Nas configurações de bateria do Android, permita uso sem restrições para o Termux, se disponível. [Limites de processos no Android](https://github.com/termux/termux-app#readme)

Para voltar à sessão ou iniciar o bot novamente, execute o mesmo bloco abaixo. Mantenha `assets/auth/baileys` para reaproveitar o pareamento enquanto ele estiver válido.

```bash
cd "$HOME/pavuna-private" &&
bash termux.sh
```

Na pasta do bot, use **`bash termux.sh status`** para consultar se a sessão está rodando e **`bash termux.sh parar`** para encerrá-la.

## Trocar o dono com o bot ligado

Abra outra sessão do Termux e execute este bloco.

```bash
cd "$HOME/pavuna-private" &&
bash termux.sh dono
```

Cadastre a nova conta e envie **`king private`** no privado do bot a partir dela. A troca vale com o bot em execução. Você também pode passar o telefone internacional ou o JID diretamente como argumento de **`bash termux.sh dono`**. Se a ativação ficar sem resposta, envie **`$meu-lid`** no privado do bot pela sua conta pessoal, copie o identificador e rode **`bash termux.sh dono`** outra vez para cadastrá-lo.

## Atalhos no grupo

- **`a`** abre o grupo, **`f`** fecha e **`d`** apaga a mensagem à qual responde. Envie uma letra minúscula sozinha.
- **`l`**, sozinho, envia o convite do grupo com botão **Copiar link**. É de administração e o bot também precisa ser administrador para consultar o convite. O endereço acompanha a mensagem; se o envio interativo falhar, ele é enviado em texto. A exibição do botão depende do aplicativo do WhatsApp.
- **`t`**, sozinho, menciona todos em uma mensagem sem imprimir a lista de nomes. É de administração. Se responder a um texto com `t`, esse texto vira o aviso; também pode usar `$totag seu aviso`.
- **`$antinuke 1`** ativa a proteção de cargos do grupo. Consulte [as regras de moderação e os aliases](./COMANDOS.md).
- **`$mute`** apaga novas mensagens recebidas da pessoa enquanto durar o mute. **`$unmute`** libera o envio.
- **`tk`**, sem prefixo, reutiliza a figurinha respondida com seu nome de exibição no WhatsApp no pacote. Responda à figurinha no grupo e mande só `tk`. Os aliases `,tk`, `$tk` e `$roubo` continuam disponíveis.
- **`$fig`**, `$sticker`, `$s` e `$f` criam figurinhas com o nome de quem pediu no pacote e **🎈 Pavuna Private** como autor. No `tk`, o autor continua vazio. O comando `$rename` continua permitindo pacote e autor definidos manualmente.

O [avatar original da Pavuna Private](./assets/images/pavuna-private-avatar.jpg) acompanha o projeto. Para usá-lo no perfil público, selecione-o nas configurações da conta do bot no WhatsApp. As variantes com estrelas continuam em `assets/images` como alternativas.

## Modo brincadeiras

Um administrador ou dono ativado pode usar `$brincadeiras on` no grupo. O padrão é desligado e a configuração é independente por grupo. `$brincadeiras off` encerra partidas e pedidos pendentes; pontos e relacionamentos continuam salvos. Veja `$menubrincadeiras` e os [comandos, regras, aliases e conteúdo local](./docs/BRINCADEIRAS.md).

**Os rankings aleatórios incluem todos os integrantes do grupo**, sem exigir inscrição. Cada lista sorteia até 3 diferentes, com resultado fictício estável durante o dia. `$participar on/off` só controla pares sorteados e votações sociais.

São 16 comandos de jogos, interações animadas, relacionamentos fictícios, enquetes e placar por grupo. As partidas usam comandos explícitos; conversas comuns não viram jogadas. No jokenpo entre duas pessoas, o bot recebe as escolhas no privado e só as revela juntas. As perguntas têm tradução gratuita, cache e alternativa local em português. Há 1.850 registros locais em 13 bancos e nenhuma nova dependência.

As respostas mostram o resultado sem rodapés explicativos sobre sorteios, participação ou avaliações. As molduras e menus usam `☠`, mantendo o banner original e as menções nativas.

## Pesquisa de músicas

`$play busca`, `$musica busca` e `$buscar musica busca` pesquisam faixas e artistas no catálogo Jamendo. O melhor resultado aparece com capa, artista, álbum, duração, lançamento, créditos, licença e página oficial. Quando a faixa permite download e tem licença reconhecida, o bot oferece o link oficial. Até cinco resultados ficam disponíveis para escolha durante 60 segundos, somente para quem pesquisou e naquela conversa. `$playinfo busca`, `$playinfo ID` ou `$playinfo` consultam informações.

O dono pode enviar o Client ID do [painel Jamendo](https://devportal.jamendo.com/) ao aparelho pelo atualizador, sem abrir o Termux. Envie `$chavebot` no privado do bot e siga as [instruções de entrega criptografada](./docs/MUSICA-JAMENDO.md#entrega-pelo-atualizador). Para configurar diretamente no aparelho, execute o comando abaixo.

```bash
node scripts/configure-jamendo.mjs
```

Cole somente o **Client ID** quando solicitado. O script valida o acesso e salva `JAMENDO_CLIENT_ID` no `.env` privado, preservando as outras configurações. O Client Secret não é necessário. Reinicie o bot depois da configuração manual. O valor no `.env` tem prioridade sobre o pacote criptografado. Há cache de metadados por 60 segundos, deduplicação, duas consultas simultâneas e contador mensal local de até `JAMENDO_MONTHLY_LIMIT` (30.000 por padrão). `PAVUNA_MUSIC_PRIVATE=false` desliga esses comandos no PV. Uma restrição `PAVUNA_ONLY_GROUP_ID` exige `PAVUNA_MUSIC_PRIVATE=true` explícito para liberar o privado.

Para enviar um áudio próprio ou de sua biblioteca local autorizada, importe o arquivo no aparelho:

```bash
node scripts/music-library.mjs add "$HOME/storage/downloads/minha-faixa.mp3" --name "Minha faixa" --artist "Meu nome" --authorized
```

Depois use `$play local Minha faixa`. O áudio local é enviado como música, sem mensagem de voz e sem recompressão. Os arquivos e o catálogo ficam em `assets/local/music/`, fora do Git. O limite é de 16 MiB por áudio. Os resultados remotos oferecem os links oficiais; o bot não baixa áudio externo da Jamendo.

`$play` passou a ser o comando da nova pesquisa. Os comandos antigos `$play-audio` e `$pa` continuam disponíveis com o funcionamento anterior. A integração não exige novas dependências. Veja [configuração, arquivos, testes e limitações](./docs/MUSICA-JAMENDO.md).

## Vídeos e figurinhas

`$tik-tok`, `$ttk`, `$tik` e `$tiktok` usam a DrummerDuck como principal e a TikWM como reserva automática. Aceitam links completos, móveis e curtos, inclusive no texto compartilhado ou na mensagem respondida, em grupos e no privado. O vídeo é enviado como mídia, citando o pedido. `$tik-tok-audio` e seus aliases usam o mesmo fluxo e extraem o áudio com o FFmpeg já instalado no Termux. Os outros downloads continuam com suas integrações anteriores. Não há download automático de links sem comando.

A chave é opcional. Para criar uma chave gratuita no aparelho e salvá-la no `.env` sem apagar outras variáveis, execute uma vez:

```bash
node scripts/configure-drummerduck.mjs --create-key
```

O script não cria outra chave se já houver uma configurada. Reinicie o bot após criar a chave. Nunca publique `.env`. A chave gerada no computador fica apenas nessa cópia local e não é transferida pelo Git. Sem chave, o download usa o acesso anônimo. Os limites efetivos são acompanhados pelos cabeçalhos da API. O limite local conservador é 64 MiB por vídeo; `DRUMMERDUCK_MAX_VIDEO_MB` aceita de 1 a 100 MiB. MP4/H.264 com áudio AAC passa por validação do FFprobe; só codecs incompatíveis precisam de conversão. Os arquivos são descartados após o envio, inclusive em caso de erro.

O download tem prazo total de 90 segundos, incluindo fila. Após três falhas de infraestrutura, a principal fica em pausa por 120 segundos e a reserva é usada diretamente; depois uma consulta testa a recuperação. `PAVUNA_TIKTOK_TIMEOUT_SECONDS` e `PAVUNA_TIKTOK_PRIMARY_RETRY_SECONDS` ajustam esses tempos. `PAVUNA_TIKTOK_PRIVATE=false` desliga os comandos de TikTok no privado. Se `PAVUNA_ONLY_GROUP_ID` estiver configurado, o privado só é liberado com `PAVUNA_TIKTOK_PRIVATE=true` explícito. Os demais comandos privados mantêm suas regras. Veja o [diagnóstico e os testes do fallback](./docs/TIKTOK-FALLBACK.md).

`$brat sua frase` cria uma figurinha estática e `$bratvid sua frase` cria uma animada; `$abrat` continua disponível. Sem frase, o comando usa o texto respondido. A Zone API não exige chave nem cadastro. Os quadros WebP são mantidos e os metadados continuam com seu nome no pacote e **🎈 Pavuna Private** no autor. O limite de espera é de 15 segundos para consulta e download juntos. As permissões e o comportamento privado desses comandos são preservados.

Na ativação do dono, `king private` aceita diferenças de maiúsculas e espaços. O vínculo entre telefone e LID é confirmado pelo Baileys e salvo com a revisão do cadastro. Uma troca de dono invalida os vínculos anteriores. Se a conta não corresponder, o bot responde no privado com instruções para conferir o cadastro. A ativação depende de o bot estar conectado ao WhatsApp.

## Créditos da base

Pavuna Private é uma adaptação da base [Takeshi Bot](https://github.com/guiireal/takeshi-bot) de Guilherme França (Dev Gui). Consulte a [licença](./LICENSE) para os termos da base.
