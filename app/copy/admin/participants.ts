export const adminParticipantsCopy = {
  list: {
    title: "Perfis",
    loadFailed: "Erro ao carregar perfis. Tente novamente.",
    openProfileNotFound: (query: string) =>
      `Nenhum perfil com o ID ou e-mail "${query}".`,
    openProfileFailed: "Erro ao buscar o perfil. Tente novamente.",
  },
  veteransSync: {
    button: "Sincronizar lista de veteranos",
    syncing: "Sincronizando...",
    result: (added: number, removed: number, total: number) =>
      `Lista de veteranos sincronizada: ${added} adicionades, ${removed} removides, ${total} na lista`,
    forbidden: "Você não tem permissão para sincronizar a lista de veteranos",
    failed: "Erro ao sincronizar a lista de veteranos. Tente novamente.",
  },
  cpfExemption: {
    label: "Sem CPF / estrangeira",
    description:
      "Libera o cadastro sem CPF. O CPF atual é apagado, e os pagamentos passam a ser só manuais.",
    grant: "Marcar sem CPF",
    revoke: "Desmarcar sem CPF",
    granted: "Sem CPF / estrangeira",
    confirmTitle: "Marcar como sem CPF?",
    confirmDescription:
      "O CPF deste perfil será apagado e a pessoa poderá continuar sem ele. Cobranças pelo Asaas deixam de ser possíveis: os pagamentos passam a ser só manuais.",
    confirm: "Marcar sem CPF",
    cancel: "Cancelar",
    openCharge:
      "Há uma cobrança online aberta para esta pessoa. Cancele a cobrança antes de marcar sem CPF.",
    failed: "Não foi possível mudar a marcação de CPF. Tente novamente.",
  },
  viewProfile: {
    profileNotFound: "Perfil não encontrado",
    profileMissing: "Perfil não encontrado ou não existe.",
  },
  detail: {
    nameAndAge: (name: string | null, age: number | string) => `${name ?? ""}, ${age}`,
    inEvent: (emoji: string | null, title: string | null) => {
      const event = [emoji, title].filter(Boolean).join(" ")
      return event ? `No evento **${event}**` : "No evento"
    },
  },
  basicData: {
    title: "Dados básicos",
    rotationWarning: "Essa pessoa **participou do rodízio** no último evento",
    notAnswered: "Ainda não respondeu",
    notLivingNonMonogamy: "Não vive a não-monogamia hoje",
  },
  vsEvent: {
    title: "Neste evento",
    administration: "Administração",
    attendanceStatus: "Status de Presença",
    applicationStatus: "Status da candidatura",
    spotType: "Tipo de Vaga",
    payment: "Pagamento",
    noPayment: "—",
    paymentSeparator: " · ",
    selectPlaceholder: "Selecione...",
    paid: "Pago",
    rotation: "Selecionado para Rodízio",
    didNotRespond: "Não respondeu",
    adminNotes: "Notas Gerais do Evento",
    adminNotesPlaceholder: "Notas administrativas para este evento...",
    answers: "Respostas",
    participantNotes: (label: string | undefined) => `${label ?? ""} (Participante)`,
    noAnswer: "não respondeu",
    cancelled: (date: string | undefined) =>
      `Candidatura cancelada em ${date ?? ""}`,
  },
  adminNotes: {
    title: "Em toda a Positiv",
    saved: "Dados salvos com sucesso",
    saveFailed: "Erro ao salvar",
    flagNotesRequired:
      "Notas da Flag são obrigatórias quando uma flag é selecionada",
    flagNotesEmpty:
      "Notas da Flag não podem estar vazias enquanto uma flag está selecionada",
    flag: "Flag",
    flagPlaceholder: "Selecione uma flag",
    generalNoteRequired:
      "Escreva a Nota Geral antes de marcar como “Aprovade com Ressalvas” ou “Rejeitade”: a equipe precisa saber o motivo.",
    flagNotes: "Notas da Flag",
    flagNotesPlaceholder: "Notas sobre a flag...",
    generalNotes: "Notas Gerais",
    generalNotesPlaceholder: "Notas gerais sobre o perfil...",
    veteran: "Veterano",
  },
  likert: {
    title: "Escala de Likert",
    neverAnswered: "Esta pessoa ainda não respondeu a escala.",
    loadFailed:
      "Não foi possível carregar as respostas da escala. Recarregue a página.",
    latest: "mais recente",
    open: "Ver respostas",
  },
  likertSubmission: {
    title: (name: string) => `Escala de Likert de ${name}`,
    submittedAt: (date: string) => `Enviada em ${date}`,
    backToProfile: "Voltar para o perfil",
    backToParticipant: "Voltar para a participante",
    newer: "Envio mais novo",
    older: "Envio anterior",
    comment: "Comentário",
    notFound: "Envio da escala não encontrado.",
  },
  eventHistory: {
    title: "Histórico de candidaturas",
    payment: "Pagamento",
    surplus: "Diferença",
    empty: "Nenhuma candidatura anterior encontrada",
    cutoffNotice:
      "Valores financeiros contam a partir de 20/05/2025, quando a plataforma entrou no ar. Eventos anteriores foram importados sem o valor pago.",
  },
  financialSummary: {
    title: "Resumo Financeiro",
    totalInvested: "Total pago",
    paidEvents: "Eventos pagos",
    averagePerEvent: "Média por evento",
    totalSurplus: "Diferença total",
    payments: "Pagamentos",
    cutoffNotice:
      "Valores financeiros contam a partir de 20/05/2025, quando a plataforma entrou no ar. Eventos anteriores foram importados sem o valor pago.",
  },
} as const
