export const homepageCopy = {
  ctaBanner: {
    loggedInCta: "Veja os eventos",
    loggedOutCta: "Entrar e conferir",
  },
  nextEvents: {
    schedule: (date: string, startingTime: string, endingTime: string) =>
      `${date}, das ${startingTime} às ${endingTime}`,
    registrationOpen: `**Candidaturas abertas!**`,
    registrationOpensOn: `**Abertura das candidaturas:**`,
    alreadyApplied: "Já candidate!",
    apply: "Participar",
    learnMore: "Entre para saber mais",
    empty: "Novos eventos em breve. Fique de olho!",
  },
  founders: {
    pronounsLabel: (pronouns: string) => `(${pronouns})`,
    instagramIconAlt: "Instagram icon",
    instagramHandle: (handle: string) => `@${handle}`,
  },
  stats: {
    min: "mín.",
    average: "média",
    max: "máx.",
    percentagePoints: (change: string) =>
      `${change} ${/^[+-]?1$/.test(change) ? "ponto" : "pontos"}`,
  },
  chart: {
    viewData: "Ver dados",
    hideData: "Esconder dados",
  },
} as const
