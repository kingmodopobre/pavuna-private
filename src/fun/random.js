import { WarningError } from "../errors/index.js";
import { bank, choose, digest, nonRepeating, today } from "./content.js";
import { participants, author, label, mentionIds } from "./identity.js";

export const randomCommands = "sorteio roleta porcentagem faltouquanto chance dado dice moeda caracoroa escolher bolamagica previsao conselho frase cantada piada elogio apelido desculpa motivacao sortedia sorte detector medidor".split(" ");
const answers = ["Pode ser que sim!", "Hoje o balão aposta no sim.", "Melhor pensar mais um pouquinho.", "A pergunta merece um café antes da resposta.", "Tem boas chances de render história.", "O roteiro ainda não revelou esse capítulo.", "Vai com calma e confere os detalhes.", "O universo da resenha disse: talvez.", "Hoje não parece o melhor momento.", "Minha bola de cristal virou bola de meia.", "Se depende de você, começa pelo primeiro passo.", "Pergunta de novo depois de uma boa noite de sono."];
export async function handleRandom(context) {
  const command = context.commandName; const text = context.fullArgs?.trim() || "";
  const contentTypes = { conselho: "advice", frase: "advice", motivacao: "advice", cantada: "pickup", piada: "joke", elogio: "compliment" };
  if (contentTypes[command]) return context.sendReply(`✰ ${nonRepeating(context.remoteJid, contentTypes[command])} 🎈`);
  if (["sorteio", "roleta"].includes(command)) {
    const list = await participants(context, { includeBot: true });
    if (!list.length) throw new WarningError("Não encontrei participantes para esse sorteio.");
    const selected = choose(list);
    return context.sendReply(`🎈 O balão girou e escolheu ${label(selected, list)}!\n✰ Só resenha: ninguém ganha dinheiro e ninguém sai do grupo.`, mentionIds(selected));
  }
  if (["dado", "dice"].includes(command)) {
    if (text && !/^[1-6]$/.test(text)) throw new WarningError(`Escolha de 1 a 6. Exemplo: ${context.prefix}dado 3`);
    const result = 1 + Math.floor(Math.random() * 6);
    return context.sendReply(`🎲 O dado caiu em *${result}*!${text ? Number(text) === result ? "\n✰ Acertou! Pode comemorar esse palpite. 🎈" : `\n✰ Seu palpite era ${text}. O dado quis outro roteiro!` : ""}`);
  }
  if (["moeda", "caracoroa"].includes(command)) return context.sendReply(`🪙 A moeda girou… *${choose(["cara", "coroa"])}*!`);
  if (command === "escolher") {
    const choices = text.split("|").map((item) => item.trim()).filter(Boolean);
    if (choices.length < 2 || choices.length > 20 || choices.some((item) => item.length > 100)) throw new WarningError(`Use de 2 a 20 opções.\n${context.prefix}escolher pizza | pastel | tapioca`);
    return context.sendReply(`✰ O balão escolheu: *${choose(choices)}* 🎈`);
  }
  if (["bolamagica", "previsao"].includes(command)) {
    if (!text) throw new WarningError(`Qual é a pergunta?\nExemplo: ${context.prefix}${command} vai sobrar pizza?`);
    return context.sendReply(`🔮 ${choose(answers)}\n✰ É brincadeira, sem previsão de verdade.`);
  }
  if (command === "desculpa") return context.sendReply(choose([
    "🎈 Eu ia responder, mas o teclado abriu uma reunião de condomínio.", "🎈 Meu alarme tocou no fuso horário do travesseiro.",
    "🎈 A criatividade saiu para comprar pão e pegou fila.", "🎈 O plano estava perfeito até a realidade aparecer.",
    "🎈 Eu trouxe a explicação, mas ela veio em modo rascunho.", "🎈 O Wi-Fi da minha concentração ficou sem sinal.",
    "🎈 O calendário virou a página antes de me avisar.", "🎈 Eu estava ensaiando uma entrada triunfal e perdi a deixa.",
    "🎈 O bom senso pediu cinco minutos e tirou uma soneca.", "🎈 O cupom de pontualidade tinha expirado.",
  ]));
  if (command === "apelido") {
    const titles = ["capitão", "lenda", "mestre", "estrela", "artista"];
    const nouns = ["da pipoca", "do cafezinho", "dos memes", "da resenha", "do travesseiro", "da paçoca", "do chinelo", "do balão", "do biscoito", "do bom humor"];
    return context.sendReply(`✰ Seu apelido de hoje: *${choose(titles)} ${choose(nouns)}* 🎈`);
  }
  const stable = parseInt(digest(context.remoteJid, today(), context.userLid, text, command).slice(0, 8), 16) % 101;
  if (command === "detector") return context.sendReply(`🕵️ Detector de faz de conta: *${stable > 49 ? "parece verdade de novela" : "tem cheiro de caô"}*.\n✰ Sorteio fictício, sem analisar ninguém.`);
  if (command === "faltouquanto" && text) {
    if (!/^\d{1,3}$/.test(text) || Number(text) > 100) throw new WarningError("Informe uma porcentagem de 0 a 100.");
    return context.sendReply(`✰ Já foi *${Number(text)}%*. Faltam *${100 - Number(text)}%* para fechar a conta! 🎈`);
  }
  if (["sorte", "sortedia"].includes(command)) return context.sendReply(`🍀 Sorte fictícia do dia: *${stable}%*.\n✰ ${stable > 70 ? "Até a meia vai achar o par." : stable > 35 ? "Dá para encontrar o controle sem levantar do sofá." : "Melhor conferir se o carregador está na tomada."}`);
  return context.sendReply(`🎈 O medidor da resenha marcou *${stable}%*.\n✰ Resultado aleatório do dia, sem avaliação real.`);
}
