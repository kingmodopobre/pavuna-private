import { randomUUID } from "node:crypto";
import { funStore } from "./store.js";
import { digest, today, choose } from "./content.js";
import { participants } from "./identity.js";
import { getParticipantJids } from "../utils/participantIdentity.js";

export const rankingCommands = "rankbonitos rankfofoqueiros rankgado rankcorno rankengracados rankricos rankpobres rankdorminhocos rankatrasados rankdramaticos rankinteligentes rankesquecidos rankromanticos rankpreguicosos rankbagunceiros rankfamosos rankviciados rankestilosos".split(" ");
const titles = ["beleza de desenho", "notícias do grupo", "romance de novela", "drama de novela", "bom humor", "milionários de figurinhas", "carteira de vento", "soneca", "relógio atrasado", "cena dramática", "ideias de outro planeta", "memória de peixinho", "cupido", "modo descanso", "bagunça criativa", "tapete vermelho", "maratona de jogos", "estilo"];
export function dailyRanking(list, seed, group, day, command) {
  return [...list].sort((a, b) => digest(seed, group, day, command, a.jid).localeCompare(digest(seed, group, day, command, b.jid))).slice(0, 3)
    .map((user, index) => ({ user, percentage: 100 - index * 7 - parseInt(digest(seed, command, user.jid).slice(0, 2), 16) % 6 }));
}
export async function handleRanking(context) {
  // Pedido do dono do projeto: TODOS entram no sorteio, sem lista de inscrição.
  const list = await participants(context, { includeBot: true });
  if (!list.length) return context.sendReply("Não consegui consultar os integrantes deste grupo agora. 🎈");
  const seed = funStore.change(context.remoteJid, (state) => {
    if (state.day !== today() || !state.daySeed) { state.day = today(); state.daySeed = randomUUID(); }
    return state.daySeed;
  });
  const result = dailyRanking(list, seed, context.remoteJid, today(), context.commandName);
  const title = titles[rankingCommands.indexOf(context.commandName)];
  const mentions = result.map(({ user }) => getParticipantJids(user).find((jid) => jid.endsWith("@s.whatsapp.net")) || user.jid);
  // A marcação precisa conter @ + a parte numérica do MESMO JID da lista de
  // mentions. @nome e @participante não viram menções nativas no WhatsApp.
  const rows = result.map(({ percentage }, index) => `${["🥇", "🥈", "🥉"][index]} ▸ @${mentions[index].split("@")[0]} — *${percentage}%*`);
  return context.sendReply(`✰ *top 3 · ranking de ${title}*\n\n${rows.join("\n")}\n\n🎈 ${choose(["Sorteio do dia: zero laudo, muita resenha.", "O balão sorteou. Ninguém está sendo avaliado de verdade.", "Amanhã tem outro roteiro para essa novela.", "Esse troféu só vale no universo da brincadeira.", "A ciência não assinou esse ranking; o balão assinou."])}\nTodos os integrantes entram no sorteio.`, [...new Set(mentions)]);
}
