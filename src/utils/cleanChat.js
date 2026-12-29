import { clearChat } from "../messages.js";

export async function sendCleanChat({ socket, remoteJid, sendText }) {
  const text = clearChat();

  if (sendText) {
    return sendText(text);
  }

  return socket.sendMessage(remoteJid, { text });
}
