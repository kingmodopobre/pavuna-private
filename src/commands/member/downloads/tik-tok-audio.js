import { PREFIX } from "../../../config.js";
import { createTikTokHandler } from "../../../services/tiktokCommand.js";

export default {
  name: "tik-tok-audio",
  description: "Faço o download de áudios de vídeos do TikTok",
  commands: ["tik-tok-audio", "tik-tok-mp3", "tik-audio", "tik-mp3", "ttk-audio", "ttk-mp3"],
  usage: `${PREFIX}tik-tok-audio https://www.tiktok.com/@usuario/video/123456789`,
  handle: createTikTokHandler({ audio: true }),
};
