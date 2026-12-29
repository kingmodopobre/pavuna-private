# Atualização de mídia e dono

Este documento registra a primeira etapa (280 testes). Depois, por novo pedido,
a TikWM foi acrescentada como reserva. O estado atual está em
[TIKTOK-FALLBACK.md](./TIKTOK-FALLBACK.md).

TikTok passou a usar somente DrummerDuck. `src/services/drummerduck.js` seleciona MP4,
controla limites e tentativas, compartilha downloads simultâneos e remove os arquivos.
`src/services/httpMedia.js` valida HTTPS, DNS, endereços e redirects, limita os corpos
e impede encaminhar credenciais aos CDNs. `src/services/tiktokCommand.js` faz o envio
reproduzível com a mensagem citada; o comando de áudio extrai a faixa com FFmpeg.
Os comandos em `src/commands/member/downloads/tik-tok*.js` mantêm seus aliases;
`tiktok` foi acrescentado. Os outros downloads não foram substituídos.

`src/services/zoneBrat.js`, `src/services/bratCommand.js` e os comandos `brat.js` /
`bratvid.js` usam Zone sem chave. O texto explícito prevalece sobre o respondido.
`src/services/sticker.js` ganhou remux em memória para manter a animação e a assinatura.
As funções Brat antigas foram retiradas de `spider-x-api.js`; os demais serviços
Spider permanecem. Menu existente já contém ambos os comandos.

`src/utils/ownerAccess.js` e `ownerConfiguration.js` passam a verificar o vínculo
telefone/LID do Baileys, aceitar variações de caixa/espaços na frase de ativação,
responder a falhas de cadastro e invalidar aliases quando o dono é trocado.
Ninguém ganha privilégios apenas por enviar a frase.

Configuração: `.env.example`, `scripts/configure-drummerduck.mjs`, `README.md` e
`COMANDOS.md` foram atualizados. A chave gratuita foi criada no serviço e guardada
somente no `.env` ignorado do computador. Não vai no GitHub. No telefone, pode-se
usar o acesso anônimo ou rodar explicitamente o script para obter uma chave própria.
Nenhuma dependência foi adicionada ou removida. FFmpeg/FFprobe já acompanham a
instalação Termux existente. Sessões, dono e demais configurações locais são preservados.

Validação executada nesta etapa:

- `npm run test:all`: **280 testes passaram**, 62 suítes, zero falhas.
- Novos testes: `brat.test.js`, `drummerduck.test.js`, `httpMedia.test.js` e
  `ownerActivation.test.js`, com fixtures WebP próprios em `src/test/fixtures`.
- Zone ao vivo: estático de 5.420 bytes e animado de 19.488 bytes, 512×512,
  frase com acento e emoji. Os testes comparam quadros e tempos após os metadados.
- DrummerDuck ao vivo: chave gratuita criada; `/extract` rejeitou URL não TikTok
  com `INVALID_URL`, tanto com quanto sem chave. Headers reconheceram a chave.
- Links completos/curtos, escolha de qualidade, fallbacks, falhas HTTP, limites,
  arquivos e codecs inválidos, duplicidade, limpeza e envio foram testados com mocks.
- Telefone/LID, troca de dono e recusa de contas indevidas foram testados em pastas
  temporárias isoladas, sem tocar no cadastro ou na sessão de um WhatsApp real.

Limites da validação: nenhum vídeo público autorizado foi fornecido para teste real
de download. Não houve pareamento nem envio para grupos reais nesta etapa. O teste
de MP4/FFprobe e o envio WhatsApp usam mocks; a confirmação final de entrega e de
ativação da conta depende da instância conectada no celular. O projeto continua
aceitando comandos comuns no grupo, conforme a configuração anterior do privado.

Documentação consultada: [DrummerDuck](https://download-tktk-video.drummerduck.com/developers)
e [Zone Brat](https://zone.api.br/docs/brat).
