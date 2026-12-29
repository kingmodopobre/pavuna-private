import { WarningError } from "../errors/index.js";
import { withFunGuard } from "./guard.js";
import { interactionMap, handleInteraction } from "./interactions.js";
import { relationshipCommands, handleRelationship } from "./relationships.js";
import { rankingCommands, handleRanking } from "./rankings.js";
import { randomCommands, handleRandom } from "./random.js";
import { socialCommands, handleSocial } from "./social.js";
import { gameCommands, handleGame, acceptGameProposal } from "./games.js";
import { scoreCommands, handleScore } from "./scores.js";
import { funStore } from "./store.js";
import { participants, author } from "./identity.js";

export const funAliases = [...new Set([...interactionMap.keys(), ...relationshipCommands, ...rankingCommands, ...randomCommands, ...socialCommands, ...gameCommands, ...scoreCommands])];
export const handleFun = withFunGuard(async (context) => {
  const name = context.commandName;
  if (interactionMap.has(name)) return handleInteraction(context);
  if (rankingCommands.includes(name)) return handleRanking(context);
  if (scoreCommands.includes(name)) return handleScore(context);
  if (randomCommands.includes(name)) return handleRandom(context);
  if (socialCommands.includes(name)) return handleSocial(context);
  if (gameCommands.includes(name)) return handleGame(context);
  if (relationshipCommands.includes(name)) {
    if (["aceitar", "recusar"].includes(name)) {
      const list = await participants(context); const from = author(context, list);
      const proposal = funStore.group(context.remoteJid).proposals[from.jid];
      if (!proposal || context.fullArgs?.trim().toLowerCase() === "jogo") {
        if (await acceptGameProposal(context)) return;
      }
    }
    return handleRelationship(context);
  }
  throw new WarningError("Essa brincadeira não foi encontrada.");
});
