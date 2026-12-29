import { delay } from "baileys";
import { AVATAR_PATH, MENU_BANNER_PATH, PAVUNA_HEADER } from "../../../branding.js";
import { PREFIX } from "../../../config.js";

export default {
  name: "enviar-carrossel",
  description: "Exemplo de como enviar mensagens em formato carrossel (cards)",
  commands: ["enviar-carrossel"],
  usage: `${PREFIX}enviar-carrossel`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ socket, remoteJid, sendReply, sendReact }) => {
    await sendReact("🎠");

    await delay(2000);

    await sendReply(`Vou enviar um exemplo de mensagem em carrossel (cards)
  
⚠️ Atenção: não funciona no WhatsApp Business!`);

    await delay(3000);

    await socket.sendMessage(remoteJid, {
      text: PAVUNA_HEADER,
      footer: "Deslize para ver a arte da Pavuna →",
      cards: [
        {
          title: "PAVUNA PRIVATE",
          image: { url: MENU_BANNER_PATH },
          caption: "Banner do painel",
        },
        {
          title: "O BALÃO",
          image: { url: AVATAR_PATH },
          caption: "Avatar da Pavuna Private",
        },
      ],
      viewOnce: true,
    });

    await delay(3000);

    await sendReply(`📋 *Como usar mensagens carrossel:*

\`\`\`
await socket.sendMessage(remoteJid, {
  text: 'Título principal',
  footer: 'Rodapé da mensagem',
  cards: [
    {
      title: 'Título do card',
      image: { url: 'URL da imagem' },
      caption: 'Descrição do card'
    }
  ],
  viewOnce: true
});
\`\`\`

💡 *Dicas:*
• Você pode adicionar quantos cards quiser
• \`viewOnce: true\` é obrigatório
• Cada card precisa de \`title\`, \`image\` e \`caption\`
⚠️ Importante: o Baileys da Pavuna Private foi adaptado para suportar mensagens em carrossel!`);
  },
};
