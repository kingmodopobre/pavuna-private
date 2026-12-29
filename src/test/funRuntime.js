import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function funRuntime(t) {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-fun-tests-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = fileURLToPath(new URL("../../", import.meta.url));
  await cp(path.join(root, "src"), path.join(directory, "src"), { recursive: true, filter: (source) => !source.includes(`${path.sep}test${path.sep}`) && !source.endsWith(`${path.sep}test`) });
  await writeFile(path.join(directory, "package.json"), '{"type":"module"}');
  await mkdir(path.join(directory, "database"));
  await symlink(path.join(root, "node_modules"), path.join(directory, "node_modules"), "junction");
  const load = (file) => import(pathToFileURL(path.join(directory, "src", file)));
  const { funStore } = await load("fun/store.js");
  const { sessions } = await load("fun/sessions.js");
  const people = Array.from({ length: 6 }, (_, index) => ({ id: `${70001 + index}@lid`, phoneNumber: `551199999000${index + 1}@s.whatsapp.net`, notify: `Estrela ${index + 1}`, admin: index === 1 ? "admin" : null }));
  const messages = [];
  const socket = {
    user: { id: people[5].phoneNumber, lid: people[5].id },
    groupMetadata: async () => ({ subject: "Grupo de testes", participants: people }),
    sendMessage: async (jid, content, options) => { messages.push({ jid, content, options }); },
  };
  let messageId = 0;
  function context(commandName, fullArgs = "", player = 0, group = "100@g.us", target) {
    const user = people[player];
    const webMessage = { pushName: user.notify, key: { id: `fun-${++messageId}`, remoteJid: group, participant: user.id, participantAlt: user.phoneNumber },
      message: { extendedTextMessage: { text: `$${commandName}${fullArgs ? ` ${fullArgs}` : ""}`, contextInfo: target === undefined ? {} : { mentionedJid: [people[target].id] } } } };
    return { commandName, fullArgs, fullMessage: webMessage.message.extendedTextMessage.text, prefix: "$", args: fullArgs.split(" ").filter(Boolean),
      socket, webMessage, userLid: user.id, remoteJid: group, replyLid: null,
      sendReply: async (text, mentions) => messages.push({ jid: group, content: { text, mentions } }),
      sendText: async (text, mentions) => messages.push({ jid: group, content: { text, mentions } }),
      sendWarningReply: async (text) => messages.push({ jid: group, content: { text } }),
      sendErrorReply: async (text) => messages.push({ jid: group, content: { text } }),
      sendSuccessReact: async () => {}, sendReact: async () => {}, sendWaitReact: async () => {},
    };
  }
  return { directory, load, funStore, sessions, people, socket, messages, context };
}
