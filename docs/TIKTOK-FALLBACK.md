# TikTok: diagnóstico e reserva automática

No link curto informado pelo usuário, a chamada real à DrummerDuck
retornou **HTTP 502**, `EXTRACTION_FAILED`, com a mensagem do servidor
`Could not extract media from this post.` em cerca de 5,2 segundos. A falha ocorreu
na extração, antes de haver um arquivo para baixar ou enviar pelo WhatsApp.
A integração anterior traduzia essa falha em `UPSTREAM_ERROR`, cuja mensagem
amigável era “O serviço de download está indisponível agora”. Não havia outra API
de reserva, conforme a restrição da primeira implementação.

Uma chamada real à TikWM para o mesmo link retornou **HTTP 200**, `code: 0`, com
HD e normal disponíveis. Os metadados informaram 31 segundos e 1.667.501 bytes.
Isso confirma a falha da extração principal para esse post e a disponibilidade de
uma extração alternativa naquele momento; não comprova entrega no aparelho.

## Funcionamento atual

1. DrummerDuck seleciona a melhor variante MP4 por dimensões, bitrate e tamanho.
2. Tenta variantes inferiores válidas e o `/download` da própria DrummerDuck.
3. Se as alternativas aplicáveis falharem, consulta TikWM, primeiro HD e depois normal.
4. Cada arquivo passa por limite de bytes durante o recebimento, estrutura MP4,
   FFprobe com leitura de quadros e codecs. HTML, arquivo truncado e mídia inválida
   não são enviados. URLs sem extensão são aceitas quando os metadados indicam MP4.
5. H.264/AAC é enviado sem recompressão. Quando o codec exige conversão, FFmpeg
   prepara H.264/AAC preservando a resolução/proporção; vídeo H.264 pode ser copiado
   quando apenas o áudio precisa mudar. Saídas grandes ou demoradas são interrompidas.
6. O arquivo é enviado como vídeo reproduzível, com a mensagem original citada.
   A falha de envio é tratada separadamente e não chama as APIs novamente.
7. Os temporários são removidos depois do último consumidor, também em caso de erro.

Vídeos marcados como privados/protegidos não passam para outro provedor. Links
inválidos ou removidos não contam como falhas de infraestrutura. Há no máximo
dois downloads ativos, fila limitada e compartilhamento de solicitações simultâneas
do mesmo link. Variações de parâmetros de compartilhamento são deduplicadas.
Entregas duplicadas do mesmo comando também são suprimidas.

A principal é pausada após três falhas de infraestrutura; HTTP 429 também respeita
o tempo de espera informado. Durante a pausa, a reserva atende diretamente. Depois
do intervalo, uma consulta testa a principal; sucesso restaura sua prioridade.
O prazo total inclui a espera na fila, as consultas, o download e a validação.
As chamadas da TikWM têm espaçamento conservador de 1,1 segundo e respeitam os
cabeçalhos de espera/limite recebidos. Não há consulta paralela aos dois provedores.

O console registra `[TIKTOK]` com provedor, etapa, HTTP, tempo, código, qualidade,
tamanho e resultado do fallback. O logger usa campos permitidos e não imprime
tokens, URLs assinadas, mensagens brutas de exceção nem conteúdo do vídeo.

## Configuração

| Variável | Padrão | Uso |
|---|---|---|
| `DRUMMERDUCK_API_KEY` | vazia | Opcional; enviada somente à API DrummerDuck. Valores vazios, `undefined` e `null` não geram Bearer. |
| `DRUMMERDUCK_MAX_VIDEO_MB` | 64 | Limite de 1 a 100 MiB por vídeo. |
| `PAVUNA_TIKTOK_TIMEOUT_SECONDS` | 90 | Prazo total, limitado entre 15 e 180 segundos. |
| `PAVUNA_TIKTOK_PRIMARY_RETRY_SECONDS` | 120 | Intervalo para voltar a testar a principal; mínimo de 10 segundos. |
| `PAVUNA_TIKTOK_PRIVATE` | ligado | `false` desliga TikTok no PV. Com restrição `PAVUNA_ONLY_GROUP_ID`, exige `true` explícito para liberar PV. |

TikWM não exige chave. A chave DrummerDuck criada no PC continua no `.env` local,
ignorado pelo Git. No aparelho, o comando abaixo cria uma chave própria, preserva
as demais variáveis e não cria outra se uma já estiver configurada:

```bash
node scripts/configure-drummerduck.mjs --create-key
```

Aliases, prefixo, estilo, reações e permissões existentes continuam em uso. No PV,
somente os comandos de TikTok foram acrescentados, com cooldown de três segundos;
os demais comandos privados mantêm suas regras. Não existe download automático
de links sem comando no projeto. Nenhuma dependência foi adicionada ou removida.

## Arquivos

- Alterados: `src/services/drummerduck.js` (coordenação e streaming),
  `tiktokCommand.js` (envio separado, deduplicação e logs),
  `src/middlewares/onMesssagesUpsert.js` (rota privada só do TikTok), `.env.example`,
  `README.md` e registros de validação.
- Criados: `src/services/tikwm.js`, `tiktokCircuit.js`, `tiktokErrors.js`,
  `tiktokTranscode.js`, `privateTikTok.js`, `src/test/tiktokFallback.test.js` e
  um MP4 sintético próprio em `src/test/fixtures/tiktok-silent-original.mp4`.
- Na correção de marcações solicitada junto desta etapa, `src/fun/identity.js`,
  `social.js` e o teste correspondente passaram a distinguir nomes de opções de
  enquete de menções nativas. Ranks já haviam sido corrigidos para top 3.

## Validação real e simulada

Verificação final executada: `npm run test:all` — **329 testes passaram**, 62 suítes,
zero falhas, zero cancelados e zero ignorados. Os testes incluem também as
funcionalidades anteriores, os jogos, a ativação de dono, as figurinhas e o top 3.

DrummerDuck e TikWM foram consultadas ao vivo para o link fornecido, com os
resultados acima. A chave gratuita e as respostas anônimas já tinham sido validadas
na primeira etapa. O download e a validação de mídia foram exercitados com vídeos
originais sintéticos, sem áudio, em formatos vertical e horizontal: **360×640** e
**640×360**, um segundo, ambos terminando em H.264. O segundo começou em MPEG-4 e
foi convertido de verdade pelo FFmpeg. O FFprobe real confirmou o resultado;
a rede dessas duas provas de pipeline foi simulada. Os temporários foram apagados.

`tiktokFallback.test.js` cobre principal funcionando, falhas HTTP 429/500/502/503/504,
timeout, DNS, JSON inválido/vazio, falta de mídia, links expirados, HTML, corrupção,
reserva HD/normal, tamanho, recuperação do circuito, autenticação opcional, ausência
de credenciais nos CDNs/reserva, concorrência, duplicidade, limpeza, limite total,
TikWM em 429, vídeo privado, conversão, logs e comandos privados.

O envio pelo WhatsApp é validado com sockets simulados. A confirmação de entrega
e da apresentação das menções depende da instância conectada no celular.

Referências: [DrummerDuck](https://download-tktk-video.drummerduck.com/developers)
e [endpoint público TikWM](https://www.tikwm.com/api/).
