import { BOT_EMOJI, BOT_NAME } from "../config.js";
import { PAVUNA_HEADER } from "../branding.js";
import { toSmallCaps } from "../utils/styledText.js";
import { interactions } from "./interactions.js";
import { rankingCommands } from "./rankings.js";
import { relationshipCommands } from "./relationships.js";
import { randomCommands } from "./random.js";
import { socialCommands } from "./social.js";
import { gameCommands } from "./games.js";

export const funMenuCategories = {
  menujogos: ["jogos", gameCommands, "Use o comando do jogo para abrir a rodada; repita com a resposta para jogar. Desafios aceitam aceitar, recusar e desistir após o nome do jogo."],
  menuinteracoes: ["interacoes", interactions.map((entry) => entry[1].split(" ")[0]), "Interações usam menção ou mensagem respondida. Reações individuais dispensam alvo."],
  menurank: ["rankings da resenha", rankingCommands, "Todos os integrantes participam do sorteio. Até 10 por lista, sem repetição. Resultado fictício, estável durante o dia."],
  menurelacoes: ["pares e relacionamentos", relationshipCommands, "Pedidos duram 60 segundos. Só quem recebe pode aceitar. É tudo fictício e separado por grupo."],
  menusocial: ["jogos sociais", socialCommands, "Perguntas em português e desafios pelo WhatsApp. Votações sociais usam participantes voluntários."],
  menuresenha: ["resenha", randomCommands, "Sorteios e medidores são brincadeiras. Não envolvem dinheiro nem avaliação real de ninguém."],
};
export function funMenu(name, prefix) {
  const [title, commands, note] = funMenuCategories[name];
  return [PAVUNA_HEADER, `╠═✰『 *${toSmallCaps(title)}* 』✰`, "║╭━━━━──────━━━━╮",
    ...commands.map((command) => `║╎⊹ ࣪ ˖ ${BOT_EMOJI} ▸ ${prefix}${toSmallCaps(command)}`),
    "║╰━━━━──────━━━━╯", `✰ ${note}`, `╚═━═━═━ *${BOT_NAME.toLowerCase()}* ━═━═━✰`].join("\n");
}
