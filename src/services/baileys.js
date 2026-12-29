/**
 * Funções reaproveitáveis
 * da biblioteca Baileys (comunicação com o WhatsApp).
 *
 * @author Dev Gui
 */
import fs from "node:fs";
import path from "node:path";
import { AVATAR_PATH } from "../branding.js";
import { TEMP_DIR } from "../config.js";
import { getBuffer, getRandomName } from "../utils/index.js";

export async function getProfileImageData(socket, userLid) {
  let profileImage = "";
  let buffer = null;
  let success = true;

  try {
    profileImage = await socket.profilePictureUrl(userLid, "image");

    buffer = await getBuffer(profileImage);

    const tempImage = path.resolve(TEMP_DIR, getRandomName("png"));

    fs.writeFileSync(tempImage, buffer);

    profileImage = tempImage;
  } catch (error) {
    success = false;

    profileImage = AVATAR_PATH;

    if (fs.existsSync(profileImage)) {
      buffer = fs.readFileSync(profileImage);
    }
  }

  return { buffer, profileImage, success };
}
