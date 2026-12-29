import { WarningError } from "../errors/index.js";
import { normalize } from "./content.js";

export function shuffled(values, random = Math.random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function scrambled(word) {
  const value = normalize(word);
  if (new Set(value).size < 2) throw new Error("Invalid anagram word");
  for (let attempt = 0; attempt < 20; attempt++) {
    const mixed = shuffled([...value]).join(""); if (mixed !== value) return mixed.toUpperCase();
  }
  const offset = [...value].findIndex((letter) => letter !== value[0]);
  return (value.slice(offset) + value.slice(0, offset)).toUpperCase();
}
export function answerMatches(input, expected) {
  const answer = String(expected).trim(); const guess = String(input).trim();
  if (/^-?\d+(?:[.,]\d+)?$/.test(answer)) return /^-?\d+(?:[.,]\d+)?$/.test(guess) && Number(guess.replace(",", ".")) === Number(answer.replace(",", "."));
  return normalize(guess) === normalize(answer);
}
const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export function ticTacToeMove(state, user, position) {
  if (state.players[state.turn] !== user) throw new WarningError("Agora é a vez da outra pessoa. ☠");
  if (!Number.isInteger(position) || position < 1 || position > 9 || state.board[position - 1]) throw new WarningError("Escolha uma casa vazia de 1 a 9.");
  state.board[position - 1] = state.turn === 0 ? "❌" : "⭕";
  const winner = lines.some((line) => line.every((index) => state.board[index] === state.board[position - 1]));
  if (winner) return "win";
  if (state.board.every(Boolean)) return "draw";
  state.turn = 1 - state.turn; return "continue";
}
export function boardText(board) {
  const cells = board.map((cell, index) => cell || `${index + 1}️⃣`);
  return [cells.slice(0, 3).join(" │ "), cells.slice(3, 6).join(" │ "), cells.slice(6).join(" │ ")].join("\n");
}
export function hangmanGuess(state, input) {
  const guess = normalize(input);
  if (!/^[a-z]+$/.test(guess)) throw new WarningError("Envie uma letra ou tente a palavra inteira.");
  if (state.guesses.includes(guess)) throw new WarningError("Essa tentativa já foi usada. Tente outra! ☠");
  state.guesses.push(guess);
  const word = normalize(state.word);
  if (guess === word) return "win";
  if (guess.length === 1 && word.includes(guess)) {
    if ([...word].every((letter) => state.guesses.includes(letter))) return "win";
  } else { state.remaining--; }
  return state.remaining <= 0 ? "lose" : "continue";
}
export function hangmanText(state) {
  const masked = [...state.word].map((letter) => /\p{L}/u.test(letter) && !state.guesses.includes(normalize(letter)) ? "▢" : letter).join(" ");
  return `🎈 *forca* · ${state.category}\n${masked}\n☠ Tentativas: ${state.remaining}\n☠ Já usadas: ${state.guesses.join(", ") || "nenhuma"}`;
}
export function rockPaperScissors(first, second) {
  if (![first, second].every((value) => ["pedra", "papel", "tesoura"].includes(value))) throw new WarningError("Escolha pedra, papel ou tesoura.");
  if (first === second) return "draw";
  return ({ pedra: "tesoura", papel: "pedra", tesoura: "papel" })[first] === second ? "win" : "lose";
}
export function memoryMove(state, first, second) {
  if (![first, second].every((position) => Number.isInteger(position) && position >= 1 && position <= state.cards.length) || first === second ||
    state.found.includes(first - 1) || state.found.includes(second - 1)) throw new WarningError("Escolha duas casas diferentes que ainda estão escondidas.");
  const match = state.cards[first - 1] === state.cards[second - 1];
  if (match) state.found.push(first - 1, second - 1);
  return { match, complete: state.found.length === state.cards.length, visible: `${first}: ${state.cards[first - 1]} · ${second}: ${state.cards[second - 1]}` };
}
