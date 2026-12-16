export const adminSurveyCopy = {
  results: {
    tab: "Pesquisa",
    title: "Pesquisa pós-festa",
    copyLink: "Copiar link da pesquisa",
    linkCopied: "Link da pesquisa copiado",
    copyFailed: "Não foi possível copiar o link",
    switchedOff:
      "A pesquisa está desligada nas configurações, então o link não aparece aqui.",
    attended: (count: number) =>
      count === 1 ? "1 compareceu" : `${count} compareceram`,
    answered: (count: number) =>
      count === 1 ? "1 respondeu" : `${count} responderam`,
    respondentsLabel: "Quem respondeu",
    noRespondents: "Ninguém respondeu ainda.",
    submittedAt: (date: string) => `Respondeu em ${date}`,
    toDiscuss: (count: number) =>
      count === 1 ? "1 para discutir" : `${count} para discutir`,
  },
  response: {
    title: (name: string) => `Respostas de ${name}`,
    submittedAt: (date: string) => `Respondeu em ${date}`,
    back: "Voltar para a pesquisa da festa",
    notFound: "Essa pessoa não respondeu à pesquisa desta festa.",
    comment: "Comentário",
    rating: (score: number, label: string | null) =>
      label ? `${score} de 5 (${label})` : `${score} de 5`,
    discuss: "Discutir",
    marked: "Para discutir",
    saveFailed: "Não foi possível salvar a marcação. Tente de novo.",
  },
} as const
