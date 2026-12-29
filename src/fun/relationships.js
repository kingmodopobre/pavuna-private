import { randomUUID } from "node:crypto";
import { WarningError } from "../errors/index.js";
import { funStore } from "./store.js";
import { digest, today } from "./content.js";
import { participants, author, targets, label, resolveParticipant, mentionIds } from "./identity.js";

export const relationshipCommands = ["ship", "casal", "casardodia", "casar", "aceitar", "recusar", "divorciar", "meucasal", "pegaria", "compatibilidade", "amor", "crush", "almagemea", "namorar", "terminar"];
const ranges = [
  [10, "Nem em outra vida."],
  [30, "Melhor continuar na amizade."],
  [50, "Tem alguma coisa aí."],
  [70, "Já pode marcar o encontro."],
  [90, "Casal quase perfeito."],
  [99, "Nasceram um para o outro."],
  [100, "Pode marcar o casamento."],
];
export function compatibility(group, day, first, second) {
  return parseInt(digest(group, day, [first, second].sort()).slice(0, 10), 16) % 101;
}
export async function handleRelationship(context) {
  const list = await participants(context); const from = author(context, list);
  const selected = targets(context, list); const command = context.commandName;
  if (["casar", "namorar"].includes(command)) {
    const target = selected[0];
    if (!target || target.jid === from.jid) throw new WarningError("Marque outra pessoa do grupo para fazer o pedido. O bot e o espelho não aceitam alianças! 🎈");
    funStore.change(context.remoteJid, (state) => {
      if (state.couples.some((pair) => pair.members.some((jid) => [from.jid, target.jid].includes(jid)))) throw new WarningError("Uma dessas contas já tem um relacionamento por aqui. Consulte meucasal ou termine o anterior.");
      if (Object.values(state.proposals).some((proposal) => [proposal.from, proposal.to].some((jid) => [from.jid, target.jid].includes(jid)))) throw new WarningError("Já existe um pedido pendente envolvendo esse par. Espere 60 segundos ou responda ao pedido atual.");
      state.proposals[target.jid] = { from: from.jid, to: target.jid, type: command === "casar" ? "casamento" : "namoro", expires: Date.now() + 60_000 };
    });
    return context.sendReply(`💍 ${label(from, list)} fez um pedido para ${label(target, list)}!\n*${context.prefix}aceitar* ou *${context.prefix}recusar*\n⏳ 60 segundos.`, mentionIds(from, target));
  }
  if (["aceitar", "recusar"].includes(command)) {
    const result = funStore.change(context.remoteJid, (state) => {
      const proposal = state.proposals[from.jid];
      if (!proposal || proposal.expires <= Date.now()) throw new WarningError("Você não tem um pedido válido para responder. Ele pode ter expirado.");
      delete state.proposals[from.jid];
      if (command === "aceitar") {
        if (state.couples.some((pair) => pair.members.some((jid) => [proposal.from, proposal.to].includes(jid)))) throw new WarningError("Esse pedido não pode mais ser aceito porque uma conta já está em outro relacionamento.");
        state.couples.push({ id: randomUUID(), members: [proposal.from, proposal.to], type: proposal.type, since: new Date().toISOString() });
      }
      return proposal;
    });
    const proposer = resolveParticipant(list, result.from) || { jid: result.from };
    return context.sendReply(command === "aceitar"
      ? `💍 ${label(proposer, list)} e ${label(from, list)}: *${result.type} confirmado!*`
      : `💔 ${label(from, list)} recusou o pedido de ${label(proposer, list)}.`, mentionIds(from, proposer));
  }
  if (["divorciar", "terminar", "meucasal"].includes(command)) {
    const pair = funStore.group(context.remoteJid).couples.find((pair) => pair.members.includes(from.jid));
    if (!pair) throw new WarningError("Seu cadastro está solteirinho por aqui. O cupido ainda está procurando o endereço! 🎈");
    const partner = resolveParticipant(list, pair.members.find((jid) => jid !== from.jid));
    if (command === "meucasal") return context.sendReply(`💍 Seu par: ${label(partner, list)}\n☠ ${pair.type} desde ${new Date(pair.since).toLocaleDateString("pt-BR")}.`, mentionIds(from, partner));
    funStore.change(context.remoteJid, (state) => { state.couples = state.couples.filter((item) => item.id !== pair.id); });
    return context.sendReply(`💔 ${label(from, list)} encerrou o relacionamento com ${label(partner, list)}.`, mentionIds(from, partner));
  }
  let pair = selected.slice(0, 2);
  if (pair.length === 1) pair.unshift(from);
  if (!pair.length) {
    const volunteers = funStore.group(context.remoteJid).volunteers;
    const eligible = list.filter((user) => volunteers.includes(user.jid));
    if (eligible.length < 2) throw new WarningError(`Preciso de duas pessoas para sortear um par. Use ${context.prefix}participar on ou marque o par diretamente.`);
    pair = [...eligible].sort((a, b) => digest(context.remoteJid, today(), command, a.jid).localeCompare(digest(context.remoteJid, today(), command, b.jid))).slice(0, 2);
  }
  if (pair[0].jid === pair[1].jid) return context.sendReply("🎈 *amor-próprio: 100%*", mentionIds(from));
  const percentage = compatibility(context.remoteJid, today(), pair[0].jid, pair[1].jid);
  const [, classification] = ranges.find(([maximum]) => percentage <= maximum);
  const bar = "♥".repeat(Math.round(percentage / 10)) + "♡".repeat(10 - Math.round(percentage / 10));
  await context.sendReply(`💞 ${label(pair[0], list)} + ${label(pair[1], list)}\n*${percentage}%*  ${bar}\n☠ *${classification}*`, mentionIds(pair));
  if (funStore.group(context.remoteJid).photos && typeof context.socket.profilePictureUrl === "function") {
    for (const user of pair) {
      try {
        const image = await context.socket.profilePictureUrl(user.jid, "image");
        if (image) await context.sendImageFromURL(image, `💞 ${label(user, list)}`, [user.jid]);
      } catch { /* O bloqueio de privacidade é respeitado; a brincadeira segue sem foto. */ }
    }
  }
}
