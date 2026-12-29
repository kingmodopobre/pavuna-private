import { WarningError } from "../errors/index.js";
import { choose, digest, nonRepeating } from "./content.js";
import { socialAPI } from "./apis.js";
import { funStore } from "./store.js";
import { participants, displayName } from "./identity.js";

export const socialCommands = ["verdade", "desafio", "verdadeoudesafio", "eununca", "voceprefere", "vcprefere", "quememaisprovavel", "paranoia"];
export async function sendPollOrText(context, question, choices) {
  try {
    await context.socket.sendMessage(context.remoteJid, {
      poll: { name: `✰ ${question}`, values: choices, selectableCount: 1 },
    }, { quoted: context.webMessage });
  } catch {
    await context.sendReply(`✰ *${question}*\n\n${choices.map((choice, index) => `${index + 1} ▸ ${choice}`).join("\n")}\n\n🎈 Responda a esta mensagem com sua opção.`);
  }
}
export async function handleSocial(context, api = socialAPI) {
  if (context.commandName === "verdadeoudesafio") {
    if (/^(verdade|desafio)$/i.test(context.fullArgs?.trim() || "")) return handleSocial({ ...context, commandName: context.fullArgs.trim().toLowerCase() }, api);
    const buttons = ["verdade", "desafio"].map((name) => ({ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: `✰ ${name}`, id: `${context.prefix}${name}` }) }));
    try { return await context.socket.sendMessage(context.remoteJid, { text: "🎈 *verdade ou desafio?*\nEscolha sua próxima rodada.", interactiveButtons: buttons, viewOnce: true }, { quoted: context.webMessage }); }
    catch { return context.sendReply(`🎈 *verdade ou desafio?*\n✰ ${context.prefix}verdade\n✰ ${context.prefix}desafio`); }
  }
  const type = { verdade: "truth", desafio: "dare", eununca: "nhie", voceprefere: "wyr", vcprefere: "wyr", quememaisprovavel: "paranoia", paranoia: "paranoia" }[context.commandName];
  if (!type) throw new WarningError("Essa rodada não foi encontrada.");
  await context.sendWaitReact();
  let question = await api.question(type);
  if (question) {
    question = funStore.change(context.remoteJid, (state) => {
      const history = state.history[`remote-${type}`] ||= [];
      const key = digest(question);
      if (history.includes(key)) return null;
      state.history[`remote-${type}`] = [...history, key].slice(-150); return question;
    });
  }
  question ||= nonRepeating(context.remoteJid, type);
  if (type === "nhie") return sendPollOrText(context, question, ["Já fiz", "Nunca fiz"]);
  if (type === "wyr") return sendPollOrText(context, question.question, question.options);
  if (type === "paranoia") {
    const volunteers = funStore.group(context.remoteJid).volunteers;
    const list = (await participants(context)).filter((user) => volunteers.includes(user.jid));
    if (list.length >= 2) return sendPollOrText(context, question, list.slice(0, 10).map((user) => displayName(user, list)));
    return context.sendReply(`✰ *${question}*\n\n🎈 Para votar, os participantes podem usar ${context.prefix}participar on. Com duas pessoas inscritas, a rodada abre uma enquete.`);
  }
  return context.sendReply(`✰ *${type === "truth" ? "verdade" : "desafio"}*\n\n${question}\n\n🎈 ${choose(["Sua vez de entrar na resenha!", "Vale responder com sinceridade e bom humor.", "O balão lançou, agora é com você.", "Sem pressão: participe se quiser.", "Essa rodada é só para dar risada junto."])}`);
}
