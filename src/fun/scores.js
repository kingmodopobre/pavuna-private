import { funStore } from "./store.js";
import { participants, author, targets, label, resolveParticipant, mentionIds } from "./identity.js";

export const scoreCommands = ["pontos", "meuspontos", "rankjogos", "topjogadores", "estatisticas"];
export async function handleScore(context) {
  const list = await participants(context); const from = author(context, list);
  const state = funStore.group(context.remoteJid);
  if (["rankjogos", "topjogadores"].includes(context.commandName)) {
    const top = Object.entries(state.scores).map(([jid, score]) => ({ user: resolveParticipant(list, jid), score }))
      .filter(({ user }) => user).sort((a, b) => b.score.points - a.score.points || b.score.wins - a.score.wins).slice(0, 10);
    if (!top.length) return context.sendReply("🎈 O placar ainda está zerado. Que tal abrir uma rodada?");
    return context.sendReply(`🏆 *placar dos jogos*\n\n${top.map(({ user, score }, index) => `${["🥇", "🥈", "🥉"][index] || `${index + 1}.`} ${label(user, list)} · *${score.points} pontos* · ${score.wins} vitórias`).join("\n")}\n\n✰ Só partidas pontuam. Interações e rankings de resenha não dão pontos.`, mentionIds(top.map(({ user }) => user)));
  }
  const target = context.commandName === "meuspontos" ? from : targets(context, list)[0] || from;
  const score = state.scores[target.jid] || { points: 0, wins: 0, losses: 0, draws: 0, played: 0, correct: 0, streak: 0 };
  return context.sendReply(`🏆 *placar de ${label(target, list)}*\n✰ Pontos: *${score.points}*\n✰ Vitórias: ${score.wins}\n✰ Derrotas: ${score.losses}\n✰ Empates: ${score.draws}\n✰ Partidas: ${score.played}\n✰ Acertos: ${score.correct}\n✰ Sequência de vitórias: ${score.streak}`, mentionIds(target));
}
