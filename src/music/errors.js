const messages = {
  EMPTY_SEARCH: "Digite o nome de uma música, artista ou estilo.",
  INVALID_SEARCH: "Use uma pesquisa de até 180 caracteres, sem links.",
  MISSING_KEY: "A pesquisa de músicas ainda não foi configurada pelo dono.",
  INVALID_KEY: "A configuração da pesquisa precisa ser atualizada pelo dono.",
  RATE_LIMITED: "A pesquisa atingiu o limite de consultas. Tente novamente mais tarde.",
  UNAVAILABLE: "A pesquisa de músicas está indisponível agora. Tente novamente em instantes.",
  TIMEOUT: "A pesquisa demorou demais. Tente novamente.",
  INVALID_RESPONSE: "Não consegui consultar o catálogo agora. Tente novamente.",
  NOT_FOUND: "Não encontrei essa música no catálogo. Tente outro nome ou artista.",
  EXPIRED_SELECTION: "Essa seleção expirou. Faça uma nova pesquisa.",
  INVALID_SELECTION: "Essa opção não pertence à sua pesquisa nesta conversa.",
  COOLDOWN: "Espere 3 segundos antes de outro pedido de música.",
  BUSY: "Há muitas pesquisas em andamento. Tente novamente em instantes.",
  SEND_FAILED: "Não consegui enviar o resultado pelo WhatsApp. Tente novamente.",
  LOCAL_UNAVAILABLE: "Esse arquivo da biblioteca local está indisponível.",
  LOCAL_INVALID: "Esse arquivo local não está em um formato de áudio compatível.",
  LOCAL_TOO_LARGE: "Esse áudio ultrapassa o limite de 16 MiB.",
};
export class MusicError extends Error {
  constructor(code, details = {}) { super(messages[code] || messages.UNAVAILABLE); this.code = code; this.details = details; }
}
export function musicLog(code, details = {}) {
  const entry = { code };
  for (const key of ["stage", "httpStatus", "apiCode", "bytes"]) if (details[key] !== undefined) entry[key] = String(details[key]).replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 40);
  console.info(`[MUSICA] ${JSON.stringify(entry)}`);
}
