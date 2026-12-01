// The code fallback for the Escala de Likert's system copy: what the page shows
// when Sanity is down or a published text is invalid. The texts themselves are
// edited in the Studio, under Sistema › Escala de Likert. No ~ imports: the
// Studio package imports this file for its schema and migration.
export const likertSystemCopy = {
  answerIntro:
    "Uma afirmação por vez: escolha o quanto você concorda com cada uma. O comentário é opcional. Se sair no meio, o que você já respondeu fica guardado neste navegador até você enviar.",
  beforeApplying:
    "Antes de se inscrever, responda a escala. Basta uma vez: quando terminar, você volta direto para a sua inscrição.",
  sent: "Suas respostas foram enviadas.",
  historyIntro:
    "A equipe da Positiv lê suas respostas. Cada envio fica guardado com as afirmações como estavam quando você respondeu, e você pode responder de novo quando quiser.",
  empty: "Você ainda não respondeu a escala.",
  unavailable: "A escala não está disponível agora. Tente de novo mais tarde.",
  scaleChanged:
    "A escala mudou enquanto você respondia. Recarregue a página para responder à versão atual.",
} as const
