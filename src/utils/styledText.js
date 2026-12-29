const alphabet = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ғ", g: "ɢ", h: "ʜ", i: "ɪ",
  j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ",
  s: "s", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ",
};
const reverse = new Map(Object.entries(alphabet).map(([plain, styled]) => [styled, plain]));

export function toSmallCaps(text) {
  return String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[a-z]/g, (letter) => alphabet[letter]);
}

export function fromSmallCaps(text) {
  return [...String(text)].map((letter) => reverse.get(letter) || letter).join("");
}
