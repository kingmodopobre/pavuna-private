import { PREFIX } from "../../../config.js";
import { createTikTokHandler } from "../../../services/tiktokCommand.js";

export default {
  name: "tik-tok",
  description: "Faço o download de vídeos do TikTok",
  commands: ["tik-tok", "ttk", "tik", "tiktok"],
  usage: `${PREFIX}tik-tok https://www.tiktok.com/@usuario/video/123456789`,
  handle: createTikTokHandler(),
};
