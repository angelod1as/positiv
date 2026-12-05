// No ~ imports: the Studio package imports this file for its schema and
// migration.
export const likertSystemCopy = {
  title: "Escala de Likert",
  answerIntro: `A escala de Likert é uma ferramenta para medir o grau de concordância ou discordância de uma pessoa em relação a uma série de afirmações sobre determinado tema. No nosso caso, queremos entender melhor os posicionamentos de nosso público para levantarmos discussões de assuntos relevantes para a Positiv.

Na prática, trazemos algumas afirmações acerca de situações que envolvem nosso evento e você responde o quanto você concorda com cada uma delas. As questões são sensíveis e estão propositalmente fora de contexto para que tragam uma reflexão acerca dos temas. Se você sentir necessidade, pode deixar um comentário, que é opcional.

Não existem respostas certas ou erradas. Queremos entender se existem pontos sensíveis que precisamos trabalhar na nossa comunidade.

Se você sair no meio do processo, o que já respondeu fica guardado neste navegador até você enviar.

Os resultados não serão compartilhados com ninguém.`,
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
