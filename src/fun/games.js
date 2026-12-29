import { randomUUID } from "node:crypto";
import { WarningError } from "../errors/index.js";
import { getPrefix } from "../utils/database.js";
import { normalizeUserJid, getParticipantJids } from "../utils/participantIdentity.js";
import { extractDataFromMessage } from "../utils/index.js";
import { sessions } from "./sessions.js";
import { funStore } from "./store.js";
import { bank, choose, normalize, nonRepeating } from "./content.js";
import { participants, author, targets, label, mentionIds } from "./identity.js";
import { shuffled, scrambled, answerMatches, ticTacToeMove, boardText, hangmanGuess, hangmanText, rockPaperScissors, memoryMove } from "./engines.js";

export const gameCommands = "jogodavelha forca anagrama quiz duelo pedrapapeltesoura adivinhe matematica charada adivinheemoji capital bandeira palavrasecreta adivinhenumero memoria jokenpo".split(" ");
const countries = [
  ["Brasil", "Brasília", "🇧🇷"], ["Portugal", "Lisboa", "🇵🇹"], ["Argentina", "Buenos Aires", "🇦🇷"],
  ["Uruguai", "Montevidéu", "🇺🇾"], ["Chile", "Santiago", "🇨🇱"], ["Peru", "Lima", "🇵🇪"],
  ["Colômbia", "Bogotá", "🇨🇴"], ["Equador", "Quito", "🇪🇨"], ["México", "Cidade do México", "🇲🇽"],
  ["Canadá", "Ottawa", "🇨🇦"], ["França", "Paris", "🇫🇷"], ["Espanha", "Madri", "🇪🇸"],
  ["Alemanha", "Berlim", "🇩🇪"], ["Itália", "Roma", "🇮🇹"], ["Grécia", "Atenas", "🇬🇷"],
  ["Japão", "Tóquio", "🇯🇵"], ["China", "Pequim", "🇨🇳"], ["Índia", "Nova Délhi", "🇮🇳"],
  ["Austrália", "Canberra", "🇦🇺"], ["Nova Zelândia", "Wellington", "🇳🇿"],
  ["Irlanda", "Dublin", "🇮🇪"], ["Noruega", "Oslo", "🇳🇴"], ["Suécia", "Estocolmo", "🇸🇪"],
  ["Finlândia", "Helsinque", "🇫🇮"], ["Dinamarca", "Copenhague", "🇩🇰"], ["Áustria", "Viena", "🇦🇹"],
  ["Suíça", "Berna", "🇨🇭"], ["Polônia", "Varsóvia", "🇵🇱"], ["Egito", "Cairo", "🇪🇬"], ["Marrocos", "Rabat", "🇲🇦"],
];
const typeOf = (command) => ["jokenpo", "pedrapapeltesoura"].includes(command) ? "jokenpo" : command;
const resultText = (result) => result === "win" ? "vitória" : result === "draw" ? "empate" : "derrota";
function finish(session, winner, { draw = false, correct = 1 } = {}) {
  sessions.end(session.group, session.type);
  const players = [...new Set(session.players)];
  funStore.award(session.group, session.id, players.map((jid) => ({ jid, result: draw ? "draw" : jid === winner ? "win" : "lose", points: draw ? 3 : jid === winner ? 10 : 0, correct: jid === winner ? correct : 0 })));
}
function origin(message) { return { key: message.key, message: { conversation: "✰ partida iniciada aqui" } }; }
function gameHelp(context, type) {
  return `✰ Use ${context.prefix}${type} para iniciar. Responda com ${context.prefix}${type} sua resposta.\n${context.prefix}${type} desistir encerra sua rodada. As partidas expiram por inatividade.`;
}
function memoryBoard(session) {
  return Array.from({ length: 3 }, (_, row) => session.cards.slice(row * 4, row * 4 + 4)
    .map((card, col) => session.found.includes(row * 4 + col) ? card : `【${row * 4 + col + 1}】`).join(" ")).join("\n");
}

async function acceptVersus(context, session, from) {
  if (session.phase !== "pending" || session.players[1] !== from.jid) throw new WarningError("Só quem recebeu o desafio pode aceitar ou recusar.");
  session.phase = "playing"; session.duration = 120_000; sessions.touch(session);
  if (session.type === "jokenpo") {
    const errors = [];
    for (const player of session.people) {
      const text = `🎈 *pedra, papel e tesoura*\nEscolha no privado para manter o segredo.\n✰ ${context.prefix}jokenpo ${session.token} pedra\n✰ ${context.prefix}jokenpo ${session.token} papel\n✰ ${context.prefix}jokenpo ${session.token} tesoura`;
      try { await context.socket.sendMessage(player.jid, { text }); } catch { errors.push(player); }
    }
    return context.sendReply(`✰ Desafio aceito! As escolhas são feitas *no privado do bot* e só aparecem juntas no resultado.\nCódigo da rodada: *${session.token}*\n${errors.length ? `Se a mensagem não chegou, envie ${context.prefix}jokenpo ${session.token} pedra (ou papel/tesoura) no PV.` : "O convite foi enviado aos dois participantes."}`);
  }
  return context.sendReply(session.type === "jogodavelha" ? `🎈 *jogo da velha*\n${boardText(session.board)}\n✰ ${label(session.people[0], session.people)} começa com ❌.\nJogue: ${context.prefix}jogodavelha 5` : `⚔️ *duelo de matemática*\n${session.question}\nPrimeira resposta correta vence.\n✰ ${context.prefix}duelo resposta`, mentionIds(session.players));
}

export async function handleGame(context) {
  const type = typeOf(context.commandName);
  const text = context.fullArgs?.trim() || "";
  const normalized = normalize(text);
  const list = await participants(context); const from = author(context, list);
  let session = sessions.get(context.remoteJid, type);
  if (["ajuda", "regras"].includes(normalized)) return context.sendReply(gameHelp(context, type));
  if (session && normalized === "desistir") {
    if (!session.players.includes(from.jid)) throw new WarningError("Você não participa desta rodada.");
    if (["jogodavelha", "jokenpo", "duelo"].includes(type) && session.phase === "playing") {
      const winner = session.players.find((jid) => jid !== from.jid); finish(session, winner);
      return context.sendReply("✰ Partida encerrada por desistência. A vitória ficou com a outra pessoa. 🎈", mentionIds(session.players));
    }
    if (session.owner !== from.jid) throw new WarningError("Só quem iniciou pode encerrar essa rodada.");
    sessions.end(context.remoteJid, type); return context.sendReply("🎈 Rodada encerrada. O balão guardou o tabuleiro.");
  }
  if (["jogodavelha", "jokenpo", "duelo"].includes(type)) {
    if (session?.phase === "pending") {
      if (normalized === "aceitar") return acceptVersus(context, session, from);
      if (normalized === "recusar") {
        if (session.players[1] !== from.jid) throw new WarningError("Só quem recebeu o desafio pode recusar.");
        sessions.end(context.remoteJid, type); return context.sendReply("🎈 Desafio recusado, sem climão e sem mudar os pontos.");
      }
      throw new WarningError(`O desafio espera uma resposta. Quem recebeu usa ${context.prefix}${type} aceitar ou recusar. Expira em 60 segundos.`);
    }
    if (!session) {
      const [target] = targets(context, list);
      if (type === "jokenpo" && !target && ["pedra", "papel", "tesoura"].includes(normalized)) {
        const bot = choose(["pedra", "papel", "tesoura"]); const result = rockPaperScissors(normalized, bot);
        funStore.award(context.remoteJid, randomUUID(), [{ jid: from.jid, result, points: result === "win" ? 5 : result === "draw" ? 1 : 0 }]);
        return context.sendReply(`✰ Você: *${normalized}*\n✰ Bot: *${bot}*\n🎈 Resultado: *${resultText(result)}*!`);
      }
      if (!target || target.jid === from.jid) throw new WarningError(type === "jokenpo" ? `Use ${context.prefix}jokenpo pedra contra o bot ou marque outra pessoa para um duelo secreto.` : `Marque outra pessoa: ${context.prefix}${type} @pessoa`);
      const quiz = choose(bank("quiz").filter((item) => item.category === "matematica"));
      session = sessions.start(context.remoteJid, type, { phase: "pending", owner: from.jid, players: [from.jid, target.jid],
        people: [from, target], identities: [getParticipantJids(from), getParticipantJids(target)], origin: origin(context.webMessage),
        board: Array(9).fill(null), turn: 0, choices: {}, token: randomUUID().slice(0, 8), question: quiz.question,
        answer: normalize(quiz.options[quiz.answer]), attempted: [] }, 60_000);
      return context.sendReply(`🎈 ${label(from, list)} desafiou ${label(target, list)} para *${type}*!\n✰ ${context.prefix}${type} aceitar\n✰ ${context.prefix}${type} recusar\nSó quem recebeu pode responder. O convite dura 60 segundos.`, mentionIds(from, target));
    }
    if (!session.players.includes(from.jid)) throw new WarningError("Esta partida pertence aos dois participantes do desafio.");
    if (type === "jogodavelha") {
      const result = ticTacToeMove(session, from.jid, /^\d$/.test(text) ? Number(text) : NaN);
      if (result !== "continue") {
        finish(session, from.jid, { draw: result === "draw" });
        return context.sendReply(`${boardText(session.board)}\n🎈 ${result === "draw" ? "Empate!" : `${label(from, list)} venceu!`}`, mentionIds(session.players));
      }
      sessions.touch(session);
      return context.sendReply(`${boardText(session.board)}\n✰ Vez de ${label(session.people[session.turn], list)}.`, mentionIds(session.players[session.turn]));
    }
    if (type === "jokenpo") throw new WarningError("Escolha pelo convite no privado do bot. O grupo só recebe o resultado depois das duas escolhas.");
    if (!answerMatches(text, session.answer)) return context.sendReply("✰ Ainda não foi dessa vez. O duelo continua! 🎈");
    finish(session, from.jid); return context.sendReply(`⚔️ ${label(from, list)} respondeu primeiro e venceu o duelo!\n✰ Resposta: *${text}*`, mentionIds(session.players));
  }
  if (!session) {
    if (text && !["quiz", "forca", "anagrama"].includes(type)) throw new WarningError(gameHelp(context, type));
    const base = { owner: from.jid, players: [from.jid], attempted: [], guesses: [], remaining: 6, hints: 0 };
    let description;
    if (type === "forca" || type === "anagrama" || type === "palavrasecreta") {
      const category = normalize(text);
      const words = bank("words").filter((item) => !category || normalize(item.category) === category);
      if (!words.length) throw new WarningError(`Categoria não encontrada. Opções: ${[...new Set(bank("words").map((item) => item.category))].join(", ")}.`);
      const item = nonRepeating(context.remoteJid, `word-${type}`, words);
      Object.assign(base, item, { answer: normalize(item.word) });
      description = type === "forca" ? hangmanText(base) : type === "anagrama"
        ? `🔀 *anagrama*\n${scrambled(item.word)}\n✰ Categoria: ${item.category}\nQuem desembaralha primeiro?`
        : `🔐 *palavra secreta*\n✰ Categoria: ${item.category}\n✰ ${normalize(item.word).length} letras. Começa com *${item.word[0].toUpperCase()}*.`;
    } else if (["quiz", "matematica"].includes(type)) {
      const category = type === "matematica" ? "matematica" : normalize(text);
      const aliases = { anime: "animes", filme: "filmes", conhecimentosgerais: "gerais", culturabrasileira: "cultura" };
      const questions = bank("quiz").filter((item) => !category || normalize(item.category) === (aliases[category] || category));
      if (!questions.length) throw new WarningError(`Categorias: ${[...new Set(bank("quiz").map((item) => item.category))].join(", ")}.`);
      const item = nonRepeating(context.remoteJid, `quiz-${category}`, questions);
      base.answer = normalize(item.options[item.answer]); base.solution = item.options[item.answer];
      base.options = shuffled(item.options); base.correctLetter = "abcd"[base.options.indexOf(item.options[item.answer])];
      description = `🧠 *${type}* · ${item.category}\n${item.question}${type === "quiz" ? `\n${base.options.map((option, index) => `${"ABCD"[index]} ▸ ${option}`).join("\n")}` : ""}`;
    } else if (["capital", "bandeira"].includes(type)) {
      const [country, capital, flag] = nonRepeating(context.remoteJid, type, countries);
      base.answer = normalize(type === "capital" ? capital : country); base.solution = type === "capital" ? capital : country;
      description = type === "capital" ? `🌍 Qual é a capital de *${country}*?` : `🌍 De qual país é esta bandeira?\n*${flag}*`;
    } else if (type === "adivinhenumero") {
      base.number = 1 + Math.floor(Math.random() * 100); base.remaining = 7;
      description = "🔢 Pensei num número de *1 a 100*. Você tem 7 tentativas. Vou dizer se precisa subir ou descer.";
    } else if (type === "memoria") {
      base.cards = shuffled(["🎈", "⭐", "🍕", "🐱", "🍀", "⚽"].flatMap((card) => [card, card])); base.found = []; base.matches = {};
      description = `🧠 *memória*\n${memoryBoard(base)}\nEnvie duas posições: ${context.prefix}memoria 1 7`;
    } else {
      const item = nonRepeating(context.remoteJid, type === "adivinheemoji" ? "emoji" : "riddle");
      base.answer = normalize(item.answer); base.solution = item.answer;
      description = type === "adivinheemoji" ? `🎭 Qual palavra está nos emojis?\n${item.prompt}` : `❔ *${type}*\n${item.question}`;
    }
    session = sessions.start(context.remoteJid, type, base, ["forca", "memoria"].includes(type) ? 180_000 : 60_000);
    return context.sendReply(`${description}\n\n✰ Responda com ${context.prefix}${type} sua resposta.\n🎈 Rodada com tempo limitado.`);
  }
  if (!text) return context.sendReply(`✰ Já existe uma rodada de ${type} aqui.\n${gameHelp(context, type)}`);
  if (type === "adivinhenumero" && session.owner !== from.jid) throw new WarningError("Quem iniciou tenta adivinhar esse número. Outros jogos do grupo continuam liberados.");
  if (!session.players.includes(from.jid)) session.players.push(from.jid);
  if (type === "forca") {
    const result = hangmanGuess(session, text);
    if (result === "continue") { sessions.touch(session); return context.sendReply(hangmanText(session)); }
    finish(session, result === "win" ? from.jid : null);
    return context.sendReply(`${hangmanText(session)}\n✰ A palavra era *${session.word}*.\n🎈 ${result === "win" ? `${label(from, list)} acertou!` : "Acabaram as tentativas!"}`, mentionIds(session.players));
  }
  if (type === "memoria") {
    const match = /^(\d{1,2})\s+(\d{1,2})$/.exec(text);
    if (!match) throw new WarningError(`Envie duas posições: ${context.prefix}memoria 1 7`);
    const result = memoryMove(session, Number(match[1]), Number(match[2]));
    if (result.match) session.matches[from.jid] = (session.matches[from.jid] || 0) + 1;
    if (result.complete) {
      sessions.end(context.remoteJid, type);
      const best = Math.max(...Object.values(session.matches));
      const winners = Object.keys(session.matches).filter((jid) => session.matches[jid] === best);
      funStore.award(context.remoteJid, session.id, session.players.map((jid) => ({ jid, result: winners.includes(jid) ? winners.length === 1 ? "win" : "draw" : "lose", points: (session.matches[jid] || 0) * 2, correct: session.matches[jid] || 0 })));
      return context.sendReply(`${result.visible}\n${memoryBoard(session)}\n🎈 Todos os pares encontrados!\n✰ ${winners.length === 1 ? "Uma vitória" : "Empate no topo"}: ${best} pares.`, mentionIds(winners));
    }
    sessions.touch(session); return context.sendReply(`${result.visible}\n${result.match ? "✰ Formou um par!" : "✰ Não combinou. Guarde as posições!"}\n${memoryBoard(session)}`);
  }
  if (type === "adivinhenumero") {
    if (session.owner !== from.jid) throw new WarningError("Quem iniciou tenta adivinhar esse número. Outros jogos do grupo continuam liberados.");
    if (!/^\d{1,3}$/.test(text) || Number(text) < 1 || Number(text) > 100) throw new WarningError("Escolha um número inteiro de 1 a 100.");
    session.remaining--;
    if (Number(text) === session.number || session.remaining === 0) {
      const won = Number(text) === session.number; finish(session, won ? from.jid : null);
      return context.sendReply(`🔢 Era *${session.number}*! ${won ? "Acertou! 🎈" : "Acabaram as tentativas. Outra rodada?"}`);
    }
    return context.sendReply(`🔢 Tente um número *${Number(text) < session.number ? "maior" : "menor"}*. Restam ${session.remaining} tentativas.`);
  }
  if (["anagrama", "palavrasecreta"].includes(type) && normalized === "dica") {
    if (session.hints >= 2) throw new WarningError("As duas dicas já foram usadas. Agora é com o grupo! ✰");
    session.hints++;
    return context.sendReply(`✰ Começa com *${session.word.slice(0, session.hints + 1)}* e tem ${normalize(session.word).length} letras. Categoria: ${session.category}.`);
  }
  if (type === "quiz" && session.attempted.includes(from.jid)) throw new WarningError("Você já respondeu esta pergunta. Espere a próxima rodada. ✰");
  const correct = answerMatches(text, session.solution || session.word || session.answer) || (type === "quiz" && text.toLowerCase() === session.correctLetter);
  if (type === "quiz") session.attempted.push(from.jid);
  if (correct) {
    const solution = session.solution || session.word;
    finish(session, from.jid);
    return context.sendReply(`🏆 ${label(from, list)} acertou primeiro!\n✰ Resposta: *${solution}*\n🎈 +10 pontos no grupo.`, mentionIds(session.players));
  }
  return context.sendReply("✰ Ainda não foi essa! A rodada continua. 🎈");
}

export async function acceptGameProposal(context) {
  const list = await participants(context); const from = author(context, list);
  const pending = sessions.list(context.remoteJid).filter((session) => session.phase === "pending" && session.players[1] === from.jid);
  if (!pending.length) return false;
  if (pending.length > 1) throw new WarningError(`Há mais de um desafio. Responda com ${context.prefix}nome-do-jogo aceitar ou recusar.`);
  await handleGame({ ...context, commandName: pending[0].type, fullArgs: context.commandName }); return true;
}

export async function handlePrivateGameChoice(socket, webMessage) {
  const data = extractDataFromMessage(webMessage);
  if (!["jokenpo", "pedrapapeltesoura"].includes(data.commandName)) return false;
  const match = /^([a-f0-9]{8})\s+(pedra|papel|tesoura)$/i.exec(data.fullArgs?.trim() || "");
  if (!match) return false;
  const session = sessions.list().find((item) => item.type === "jokenpo" && item.phase === "playing" && item.token === match[1]);
  if (!session || data.prefix !== getPrefix(session.group) || !funStore.enabled(session.group)) return false;
  const identities = [webMessage.key.remoteJid, webMessage.key.remoteJidAlt].map(normalizeUserJid).filter(Boolean);
  let player = session.identities.findIndex((jids) => jids.some((jid) => identities.includes(jid)));
  if (player === -1) {
    for (const [index, jids] of session.identities.entries()) {
      const phone = jids.find((jid) => jid.endsWith("@s.whatsapp.net"));
      try {
        const lid = phone && await socket.signalRepository?.lidMapping?.getLIDForPN(phone);
        if (lid && identities.includes(normalizeUserJid(lid))) { player = index; break; }
      } catch { /* Sem vínculo, não aceita a jogada. */ }
    }
  }
  if (player === -1) return false;
  if (sessions.get(session.group, session.type) !== session || !funStore.enabled(session.group)) return true;
  const jid = session.players[player];
  if (session.choices[jid]) {
    await socket.sendMessage(webMessage.key.remoteJid, { text: "✰ Sua escolha já foi guardada. Agora falta a outra pessoa." }, { quoted: webMessage }); return true;
  }
  session.choices[jid] = match[2].toLowerCase();
  const both = session.players.every((id) => session.choices[id]);
  if (both) {
    const [first, second] = session.players.map((id) => session.choices[id]);
    const result = rockPaperScissors(first, second);
    finish(session, result === "win" ? session.players[0] : session.players[1], { draw: result === "draw", correct: 0 });
    await socket.sendMessage(session.group, { text: `🎈 *pedra, papel e tesoura*\n${label(session.people[0], session.people)}: *${first}*\n${label(session.people[1], session.people)}: *${second}*\n✰ ${result === "draw" ? "Empate!" : `${label(session.people[result === "win" ? 0 : 1], session.people)} venceu!`}`, mentions: mentionIds(session.players) }, { quoted: session.origin });
  }
  await socket.sendMessage(webMessage.key.remoteJid, { text: both ? "✰ As duas escolhas chegaram. O resultado foi enviado ao grupo! 🎈" : "✰ Escolha guardada em segredo. Aguardando a outra pessoa. 🎈" }, { quoted: webMessage });
  return true;
}
