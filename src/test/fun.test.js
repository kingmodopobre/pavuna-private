import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { funRuntime } from "./funRuntime.js";
import { createFunStore } from "../fun/store.js";
import { createSessions } from "../fun/sessions.js";
import { bank, normalize } from "../fun/content.js";
import { compatibility } from "../fun/relationships.js";
import { dailyRanking } from "../fun/rankings.js";
import { scrambled, answerMatches, ticTacToeMove, rockPaperScissors, memoryMove } from "../fun/engines.js";
import { readCommandImports, formatCommand } from "../utils/index.js";

test("content counts are real, unique, valid and quiz answers point to distinct alternatives", () => {
  const minima = { truth: 150, dare: 150, nhie: 150, wyr: 100, paranoia: 100, joke: 100, pickup: 100, compliment: 100, advice: 100, riddle: 100, words: 300, quiz: 300, emoji: 100 };
  for (const [type, count] of Object.entries(minima)) {
    const rows = bank(type); assert(rows.length >= count, type);
    const keys = rows.map((row) => typeof row === "string" ? row : row.question || row.word || row.prompt);
    assert.equal(new Set(keys.map((key) => key.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim())).size, rows.length, type);
    assert(rows.every((row) => !/placeholder|em desenvolvimento|lorem ipsum/i.test(JSON.stringify(row))), type);
  }
  for (const question of bank("quiz")) {
    assert.equal(question.options.length, 4); assert.equal(new Set(question.options).size, 4);
    assert(Number.isInteger(question.answer)); assert(question.answer >= 0 && question.answer < 4);
    if (question.category === "matematica") {
      const [, a, operator, b] = /Quanto é (\d+) ([+−×]) (\d+)\?/.exec(question.question);
      const expected = operator === "+" ? Number(a) + Number(b) : operator === "−" ? Number(a) - Number(b) : Number(a) * Number(b);
      assert.equal(Number(question.options[question.answer]), expected);
    }
  }
});

test("every registered command alias has one owner; legacy aliases still resolve", async () => {
  const entries = await readCommandImports(); const seen = new Map();
  for (const [type, commands] of Object.entries(entries)) for (const command of commands) for (const alias of command.commands) {
    const key = formatCommand(alias);
    assert(!seen.has(key) || seen.get(key).command === command.name, `${key}: ${seen.get(key)?.command} / ${command.name}`);
    seen.set(key, { command: command.name, type });
  }
  for (const alias of ["abraca", "beija", "kiss", "socao", "dice", "lutar", "jantar", "matar", "brat", "bratvid", "tiktok", "jogodavelha", "forca", "almagemea", "rankcorno", "bandeira", "estatisticas"]) assert(seen.has(alias), alias);
  for (const alias of ["brincadeiras", "menujogos", "menuinteracoes", "menurank", "menurelacoes", "menusocial", "menuresenha", "menubrincadeiras"]) assert.equal(seen.get(alias).type, "admin", alias);
});

test("group persistence, proposals, scores and result idempotency survive a fresh store instance", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-fun-store-")); t.after(() => rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "state.json"); const first = createFunStore(file);
  assert.equal(first.enabled("1@g.us"), false);
  first.change("1@g.us", (state) => { state.enabled = true; state.couples.push({ members: ["1@lid", "2@lid"], since: "2026-12-29" }); state.proposals["3@lid"] = { from: "4@lid", expires: Date.now() - 1 }; });
  assert.equal(first.award("1@g.us", "game-1", [{ jid: "1@lid", result: "win", points: 10, correct: 1 }]), true);
  assert.equal(first.award("1@g.us", "game-1", [{ jid: "1@lid", result: "win", points: 10 }]), false);
  const second = createFunStore(file); assert.equal(second.enabled("1@g.us"), true); assert.equal(second.enabled("2@g.us"), false);
  assert.equal(second.group("1@g.us").scores["1@lid"].points, 10);
  assert.equal(second.group("1@g.us").couples.length, 1); assert.deepEqual(second.group("1@g.us").proposals, {});
});

test("sessions expire, have bounded capacity and remain independent between groups and games", () => {
  let now = 1000; const sessions = createSessions({ now: () => now, maximum: 3 });
  sessions.start("1@g.us", "quiz", {}, 60); sessions.start("1@g.us", "forca", {}, 100); sessions.start("2@g.us", "quiz", {}, 120);
  assert.throws(() => sessions.start("3@g.us", "quiz", {}), /muitas partidas/);
  now += 61; assert.equal(sessions.get("1@g.us", "quiz"), undefined); assert(sessions.get("2@g.us", "quiz"));
  sessions.clearGroup("1@g.us"); assert.equal(sessions.size(), 1); now += 60; assert.equal(sessions.size(), 0);
});

test("daily compatibility is order-independent; ranking can select every group member, without exclusions", () => {
  assert.equal(compatibility("1@g.us", "2026-12-29", "1@lid", "2@lid"), compatibility("1@g.us", "2026-12-29", "2@lid", "1@lid"));
  const people = Array.from({ length: 22 }, (_, i) => ({ jid: `${i + 1}@lid` }));
  const first = dailyRanking(people, "seed", "1@g.us", "2026-12-29", "rankbonitos");
  assert.deepEqual(first, dailyRanking([...people].reverse(), "seed", "1@g.us", "2026-12-29", "rankbonitos"));
  assert.equal(first.length, 10); assert.equal(new Set(first.map((item) => item.user.jid)).size, 10);
  assert(first.every((item, index) => item.percentage >= 0 && item.percentage <= 100 && (!index || item.percentage < first[index - 1].percentage)));
  const selected = new Set();
  for (let seed = 0; seed < 100; seed++) for (const { user } of dailyRanking(people, String(seed), "1@g.us", "day", "rankbonitos")) selected.add(user.jid);
  assert.equal(selected.size, people.length);
});

test("tic-tac-toe validates turns and detects victory and draw; all rock-paper-scissors combinations are complete", () => {
  const game = { board: Array(9).fill(null), players: ["a", "b"], turn: 0 };
  assert.throws(() => ticTacToeMove(game, "b", 1), /vez/);
  for (const [user, move] of [["a", 1], ["b", 4], ["a", 2], ["b", 5]]) assert.equal(ticTacToeMove(game, user, move), "continue");
  assert.equal(ticTacToeMove(game, "a", 3), "win");
  const draw = { board: ["❌", "⭕", "❌", "❌", "⭕", "⭕", "⭕", "❌", null], players: ["a", "b"], turn: 0 };
  assert.equal(ticTacToeMove(draw, "a", 9), "draw");
  for (const a of ["pedra", "papel", "tesoura"]) for (const b of ["pedra", "papel", "tesoura"]) {
    const result = rockPaperScissors(a, b); assert(["win", "lose", "draw"].includes(result));
    assert.equal(result === "draw", a === b);
  }
  for (const word of ["banana", "ação", "girafa", "aab"]) assert.notEqual(normalize(scrambled(word)), normalize(word));
  assert.equal(answerMatches("-3", "3"), false); assert.equal(answerMatches("3.0", "3"), true);
  assert.equal(answerMatches("3abc", "3"), false); assert.equal(answerMatches("acao", "ação"), true);
});

test("admin activation preserves permissions, isolates groups and off closes games while retaining scores", async (t) => {
  const runtime = await funRuntime(t); const { dynamicCommand } = await runtime.load("utils/dynamicCommand.js");
  await dynamicCommand(runtime.context("brincadeiras", "on", 0), Date.now());
  assert.equal(runtime.funStore.enabled("100@g.us"), false);
  await dynamicCommand(runtime.context("brincadeiras", "on", 1), Date.now());
  assert.equal(runtime.funStore.enabled("100@g.us"), true); assert.equal(runtime.funStore.enabled("200@g.us"), false);
  runtime.sessions.start("100@g.us", "quiz", {});
  runtime.funStore.award("100@g.us", "earlier", [{ jid: runtime.people[0].id, result: "win", points: 10 }]);
  await dynamicCommand(runtime.context("brincadeiras", "off", 1), Date.now());
  assert.equal(runtime.sessions.size(), 0); assert.equal(runtime.funStore.group("100@g.us").scores[runtime.people[0].id].points, 10);
});

test("game controllers finish every puzzle type and persist one award per completed game", async (t) => {
  const runtime = await funRuntime(t); const { handleGame } = await runtime.load("fun/games.js");
  for (const type of ["forca", "anagrama", "quiz", "adivinhe", "matematica", "charada", "adivinheemoji", "capital", "bandeira", "palavrasecreta", "adivinhenumero"]) {
    await handleGame(runtime.context(type));
    const session = runtime.sessions.get("100@g.us", type); assert(session, type);
    const answer = type === "forca" ? session.word : type === "quiz" ? session.correctLetter : type === "adivinhenumero" ? String(session.number) : session.solution || session.word;
    await handleGame(runtime.context(type, answer));
    assert.equal(runtime.sessions.get("100@g.us", type), undefined, type);
  }
  assert.equal(runtime.funStore.group("100@g.us").scores[runtime.people[0].id].wins, 11);
});

test("memory is playable, forbids duplicate cards and scores completed matches", async (t) => {
  const runtime = await funRuntime(t); const { handleGame } = await runtime.load("fun/games.js");
  await handleGame(runtime.context("memoria")); const game = runtime.sessions.get("100@g.us", "memoria");
  assert.throws(() => memoryMove(game, 1, 1), /diferentes/);
  for (const symbol of new Set(game.cards)) {
    const indices = game.cards.flatMap((card, i) => card === symbol ? [i + 1] : []);
    await handleGame(runtime.context("memoria", indices.join(" ")));
  }
  assert.equal(runtime.sessions.get("100@g.us", "memoria"), undefined);
  const score = runtime.funStore.group("100@g.us").scores[runtime.people[0].id]; assert.equal(score.points, 12); assert.equal(score.correct, 6);
});

test("challenges require acceptance and correct player turn; duel is winnable", async (t) => {
  const runtime = await funRuntime(t); const { handleGame } = await runtime.load("fun/games.js");
  await handleGame(runtime.context("jogodavelha", "@pessoa", 0, "100@g.us", 1));
  await assert.rejects(handleGame(runtime.context("jogodavelha", "aceitar", 2)), /Só quem/);
  await handleGame(runtime.context("jogodavelha", "aceitar", 1));
  for (const [player, move] of [[0, "1"], [1, "4"], [0, "2"], [1, "5"], [0, "3"]]) await handleGame(runtime.context("jogodavelha", move, player));
  assert.equal(runtime.sessions.get("100@g.us", "jogodavelha"), undefined);
  await handleGame(runtime.context("duelo", "@pessoa", 0, "100@g.us", 1)); await handleGame(runtime.context("duelo", "aceitar", 1));
  const duel = runtime.sessions.get("100@g.us", "duelo"); await handleGame(runtime.context("duelo", duel.answer, 1));
  assert.equal(runtime.sessions.get("100@g.us", "duelo"), undefined);
});

test("PVP choices remain private until both play, then one result and one score are recorded", async (t) => {
  const runtime = await funRuntime(t); const { handleGame, handlePrivateGameChoice } = await runtime.load("fun/games.js");
  runtime.funStore.change("100@g.us", (state) => { state.enabled = true; });
  await handleGame(runtime.context("jokenpo", "@pessoa", 0, "100@g.us", 1)); await handleGame(runtime.context("jokenpo", "aceitar", 1));
  const session = runtime.sessions.get("100@g.us", "jokenpo");
  const dm = (index, choice) => ({ key: { remoteJid: runtime.people[index].id, fromMe: false }, message: { conversation: `$jokenpo ${session.token} ${choice}` } });
  runtime.messages.length = 0;
  await handlePrivateGameChoice(runtime.socket, dm(0, "pedra"));
  assert.equal(runtime.messages.filter((item) => item.jid.endsWith("@g.us")).length, 0);
  assert.equal(await handlePrivateGameChoice(runtime.socket, dm(2, "tesoura")), false);
  await handlePrivateGameChoice(runtime.socket, dm(1, "tesoura"));
  assert.equal(runtime.messages.filter((item) => item.jid.endsWith("@g.us")).length, 1);
  assert.equal(runtime.funStore.group("100@g.us").scores[runtime.people[0].id].wins, 1);
  assert.equal(await handlePrivateGameChoice(runtime.socket, dm(1, "tesoura")), false);
});

test("relationships require the receiver, persist the pair, refuse duplicates and allow divorce", async (t) => {
  const runtime = await funRuntime(t); const { handleRelationship } = await runtime.load("fun/relationships.js");
  await handleRelationship(runtime.context("casar", "@pessoa", 0, "100@g.us", 1));
  await assert.rejects(handleRelationship(runtime.context("aceitar", "", 2)), /não tem/);
  await handleRelationship(runtime.context("aceitar", "", 1));
  assert.equal(runtime.funStore.group("100@g.us").couples.length, 1);
  await assert.rejects(handleRelationship(runtime.context("casar", "@pessoa", 0, "100@g.us", 2)), /já tem/);
  await handleRelationship(runtime.context("meucasal", "", 0));
  await handleRelationship(runtime.context("divorciar", "", 0));
  assert.equal(runtime.funStore.group("100@g.us").couples.length, 0);
});

test("mode guard blocks only fun, enforces cooldown and deduplicates message deliveries", async (t) => {
  const runtime = await funRuntime(t); const { withFunGuard } = await runtime.load("fun/guard.js"); let calls = 0;
  const handle = withFunGuard(async () => calls++); const context = runtime.context("dado");
  await assert.rejects(handle(context), /desligadas/);
  runtime.funStore.change("100@g.us", (state) => { state.enabled = true; });
  await handle(context); await handle(context); assert.equal(calls, 1);
  await assert.rejects(handle(runtime.context("dado")), /2 segundos/);
});
