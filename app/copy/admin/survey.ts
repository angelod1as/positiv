const decimal = (value: number) =>
  value.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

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
    toDiscuss: (count: number) =>
      count === 1 ? "1 para discutir" : `${count} para discutir`,
    noRespondents: "Ninguém respondeu ainda.",
    viewsLabel: "Como ver as respostas",
    byQuestion: "Por pergunta",
    byPerson: "Por pessoa",
    table: "Tabela",
    onlyDiscuss: "Só o que está para discutir",
    nothingToDiscuss: "Nenhuma resposta está marcada para discutir.",
  },
  question: {
    nav: "Perguntas",
    eyebrow: (number: number, kind: string) => `Pergunta ${number} · ${kind}`,
    kinds: {
      rating: "nota",
      likert: "concordo ou discordo",
      single: "escolha única",
      multiple: "múltipla escolha",
      text: "texto",
    },
    answered: (count: number, total: number) =>
      `${count} de ${total} responderam`,
    averageLabel: "Média",
    average: (value: number) => decimal(value),
    averageOf: "de 5",
    people: (label: string) => `Quem marcou ${label}`,
    comments: (count: number) =>
      `Comentários, notas mais baixas primeiro (${count})`,
    choiceComments: (count: number) => `Comentários (${count})`,
    writtenAnswers: (count: number) => `Respostas (${count})`,
    nothingToDiscuss: "Nada para discutir nesta pergunta.",
  },
  person: {
    select: "Pessoa",
    previous: "Anterior",
    next: "Próxima",
    position: (current: number, total: number) => `${current} de ${total}`,
    submittedAt: (date: string) => `Respondeu em ${date}`,
    noAnswer: "Não respondeu",
    comment: "Comentário",
  },
  table: {
    person: "Pessoa",
    hint: "Notas coloridas da mais baixa à mais alta; ordene uma coluna para achar quem destoou. Passe o mouse para ler um comentário ou um texto inteiro. Borda âmbar: marcado para discutir. Clique num nome para ver tudo o que a pessoa respondeu.",
    average: "Média",
    averageValue: (value: number) => decimal(value),
  },
  discuss: {
    action: "Discutir",
    marked: "Para discutir",
    saveFailed: "Não foi possível salvar a marcação. Tente de novo.",
  },
} as const
