export const surveyCopy = {
  choiceRequired: "Escolha uma opção",
  textRequired: "Escreva uma resposta",
  textTooLong: "A resposta pode ter até 5000 caracteres",
  start: "Começar",
  send: "Enviar respostas",
  sending: "Enviando…",
  answers: {
    view: "Ver minhas respostas",
    back: "Voltar para Minhas festas",
    submittedAt: (date: string) => `Enviada em ${date}`,
    rating: (score: number) => `${score} de 5`,
    commentLabel: "Seu comentário",
  },
} as const
