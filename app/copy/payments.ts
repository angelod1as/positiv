import {
  PIX_DISCOUNT_PERCENT,
  type PaymentOption,
} from "~/business/payment/pricing"
import { formatCurrency } from "~/lib/helpers/format-currency"

export const paymentsCopy = {
  dualPrice: {
    label: "Valor",
    pix: `no Pix · economize ${PIX_DISCOUNT_PERCENT}%`,
    cardSuffix: "no cartão",
  },
  options: {
    label: (option: PaymentOption) => {
      if (option.method === "pix") {
        return `Pix — ${formatCurrency(option.total)}`
      }
      if (option.installmentCount === 1) {
        return `Cartão à vista — ${formatCurrency(option.total)}`
      }
      return `Cartão ${option.installmentCount}x de ${formatCurrency(option.perInstallment)} (total ${formatCurrency(option.total)})`
    },
    // The payment page's cards: the name here, the total beside it.
    title: (option: PaymentOption) => {
      if (option.method === "pix") return "Pix"
      if (option.installmentCount === 1) return "Cartão de crédito — à vista"
      return `Cartão de crédito — ${option.installmentCount}x de ${formatCurrency(option.perInstallment)}*`
    },
    // Only a discounted Pix says anything more; a card's title already does.
    breakdown: (baseAmount: number, option: PaymentOption) =>
      option.method === "pix" && option.total < baseAmount
        ? `${PIX_DISCOUNT_PERCENT}% de desconto sobre ${formatCurrency(baseAmount)}`
        : null,
    // One option as a bullet in the WhatsApp payment message.
    messageLine: (option: PaymentOption) =>
      `• ${paymentsCopy.options.label(option)}`,
  },
  // The default WhatsApp payment message, used when the CMS one is unavailable.
  // Plain text pasted into WhatsApp (no Markdown); the server interpolates the
  // {{variables}}. A test pins this to the seed fixture so the two never drift.
  whatsappDefaultMessage: [
    "Oi, {{nome}}! Aqui está o link para o pagamento da {{evento}}:",
    "",
    "{{link}}",
    "",
    "Formas de pagamento:",
    "{{formas}}",
    "",
    "O link vale até {{data}}.",
  ].join("\n"),
  page: {
    pay: "Pagar",
    cpfLabel: "CPF",
    cpfSubmit: "Salvar e continuar",
    backToDashboard: "Voltar para o painel",
  },
  betaNotice: {
    body: (whatsappLink: string) =>
      `O sistema de pagamento é novo e ainda está em teste. Se acontecer qualquer problema, fale com a Positiv no [WhatsApp](<${whatsappLink}>)`,
    whatsappMessage: (eventTitle: string) =>
      `Oi! Tive um problema com o pagamento de ${eventTitle}.`,
  },
  chargeDescription: (eventTitle: string) => `Positiv — ${eventTitle}`,
  manage: {
    title: "Pagamentos",
    trigger: "Gerenciar pagamento",
    description: (name: string) => `Histórico de pagamentos de ${name}.`,
    empty: "Nenhum pagamento registrado.",
    close: "Fechar",
    totals: {
      gross: "Total pago",
      net: "Líquido",
      refunded: "Reembolsado",
    },
    columns: {
      status: "Situação",
      kind: "Origem",
      method: "Forma",
      amount: "Valor",
      sentAt: "Enviada em",
      date: "Data pagto",
      actions: "Ações",
    },
    // An online payment is labelled with the provider's name.
    kinds: { manual: "Manual" },
    // The lines under a payment's status: where its refund stands, as the
    // provider last reported it.
    refundLines: {
      refunded: (amount: string) => `Devolvido ${amount}`,
      pending: (provider: string, amount: string) =>
        `Em andamento no ${provider}: ${amount}`,
      cancelled: (provider: string, amount: string) =>
        `Cancelado pelo ${provider}: ${amount}`,
    },
    sync: {
      button: (provider: string) => `Atualizar do ${provider}`,
      syncedAt: (provider: string, date: string) =>
        `Atualizado do ${provider} em ${date}`,
    },
    methods: {
      pix: "Pix",
      credit_card: "Cartão de crédito",
      cash: "Dinheiro",
      transfer: "Transferência",
      other: "Outro",
    },
    noMethod: "—",
    noDate: "—",
  },
  charge: {
    title: "Cobrança",
    manualOnly: "Só pagamento manual — participante sem CPF.",
    amount: "Valor a cobrar",
    amountHint:
      "O valor do evento: é o que a pessoa paga, sem nada a mais. As taxas ficam por conta da Positiv.",
    amountHintForSpot:
      "Vaga social ou staff: digite o valor combinado com a pessoa. As taxas ficam por conta da Positiv.",
    send: "Enviar cobrança",
    resendAmount: "Reenviar com outro valor",
    resendEmail: "Reenviar email",
    copyMessage: "Copiar mensagem",
    copied: "Mensagem copiada.",
    shareTitle: "Link de pagamento",
    created:
      "Cobrança criada e enviada por email. Copie a mensagem e mande também pelo WhatsApp.",
    emailFailed:
      "A cobrança foi criada, mas o email não saiu. Copie a mensagem e mande por outro caminho.",
    resendFailed:
      "O email não saiu. A cobrança segue em aberto — copie a mensagem e mande por outro caminho.",
    resendSucceeded: "Email reenviado.",
    replaceConfirm: "Substituir a cobrança em aberto?",
    replaceDescription: (provider: string) =>
      `Esta pessoa já escolheu como pagar. A cobrança atual será cancelada no ${provider} e ela receberá um novo link.`,
    replaceKeep: "Manter cobrança",
    replaceSubmit: "Substituir cobrança",
    afterRefundConfirm: "Tem certeza que deseja gerar outra cobrança?",
    afterRefundDescription:
      "Esta pessoa já pagou e recebeu um reembolso. Uma nova cobrança manda para ela outro link de pagamento.",
    afterRefundKeep: "Voltar",
    afterRefundSubmit: "Gerar cobrança",
  },
  manual: {
    title: "Registrar pagamento manual",
    amount: "Valor recebido",
    paidAt: "Data do pagamento",
    submit: "Registrar pagamento",
    success: "Pagamento registrado.",
  },
  edit: {
    title: "Editar",
    confirm: "Corrigir pagamento manual",
    description:
      "Substitui o que foi registrado. Os totais da pessoa passam a usar o novo valor.",
    amount: "Valor recebido",
    method: "Forma",
    paidAt: "Data do pagamento",
    note: "Observação",
    submit: "Salvar alterações",
  },
  refund: {
    title: "Marcar como reembolsado",
    description: (provider: string) =>
      `Registra que o dinheiro voltou para a pessoa. Não movimenta nada no ${provider}.`,
    amount: "Valor devolvido",
    amountHint: "Deixe em branco para devolver o valor inteiro.",
    submit: "Marcar reembolso",
    confirm: "Confirmar reembolso?",
    success: "Reembolso registrado.",
    provider: {
      title: (provider: string) => `Reembolsar no ${provider}`,
      inProgress: (provider: string) =>
        `Reembolso solicitado — aguardando o ${provider} confirmar.`,
      denied: (provider: string, reason: string | null) =>
        reason
          ? `O ${provider} negou o último pedido de reembolso. Motivo: ${reason.replace(/\.$/, "")}. Você pode pedir de novo.`
          : `O ${provider} negou o último pedido de reembolso. Você pode pedir de novo.`,
    },
  },
  cancel: {
    title: "Cancelar cobrança",
    confirm: "Cancelar a cobrança em aberto?",
    description: (provider: string) =>
      `A cobrança deixa de valer e a pessoa pode receber uma nova. Nada é movimentado no ${provider}.`,
    keep: "Manter cobrança",
    submit: "Confirmar cancelamento",
    success: "Cobrança cancelada.",
  },
  cancelManual: {
    title: "Cancelar pagamento",
    confirm: "Cancelar este pagamento manual?",
    description:
      "O registro fica como cancelado e deixa de contar nos totais da pessoa. Nenhum dinheiro é movimentado.",
    keep: "Manter pagamento",
    submit: "Confirmar cancelamento",
  },
  // What a payment provider's refusal becomes before a person reads it. The
  // technical detail -- status, path, code -- stays in the log.
  providerErrors: {
    checkoutCpf:
      "O sistema de pagamentos não aceitou o CPF da sua conta. Confira o CPF em Dados básicos ou fale com a organização.",
    checkoutRefused: (description: string) =>
      `O sistema de pagamentos recusou a cobrança: ${description}`,
    unavailable:
      "O sistema de pagamentos não respondeu. Tente de novo em alguns minutos.",
    syncRefused: (provider: string, description: string) =>
      `O ${provider} não deixou atualizar este pagamento: ${description}`,
  },
  // "Enviar dados de pagamento" for many participants at once, from the
  // event's applications table.
  bulk: {
    button: (count: number) => `Enviar dados de pagamento (${count})`,
    noTicketPrice: "Cadastre o preço do ingresso do evento primeiro.",
    title: (count: number) =>
      count === 1
        ? "Enviar dados de pagamento para 1 pessoa?"
        : `Enviar dados de pagamento para ${count} pessoas?`,
    nobodyEligible: "Ninguém da seleção pode receber pelo envio em massa.",
    description:
      "Cada pessoa recebe por e-mail o seu link de pagamento, pelo preço do ingresso, e passa para Dados de pagto enviados.",
    byStatusLabel: "Por status",
    rookiesAndVeterans: (rookies: number, veterans: number) =>
      `${rookies} ${rookies === 1 ? "novate" : "novates"}, ${veterans} ${veterans === 1 ? "veterane" : "veteranes"}`,
    statusCount: (label: string, count: number) => `${count} ${label}`,
    skippedLabel: (count: number) => `Não vão receber (${count})`,
    skippedReason: {
      not_approved: "não aprovade",
      withdrew: "desistiu",
      special_spot: "vaga social ou staff (use o modal individual)",
      cpf_exempt: "isente de CPF (só pagamento manual)",
      open_link: "já tem link aberto (reenvie pelo modal individual)",
      paid: "já pagou",
      refunded: "teve reembolso (use o modal individual)",
    },
    skippedGroup: (count: number, reason: string) => `${count} ${reason}`,
    overLimit: (limit: number) =>
      `Máximo de ${limit} pessoas por envio. Desmarque algumas e envie em partes.`,
    cancel: "Cancelar",
    confirm: (count: number) =>
      count === 1 ? "Enviar para 1 pessoa" : `Enviar para ${count} pessoas`,
    sending: "Gerando cobranças…",
    resultTitle: "Dados de pagamento enviados",
    resultSent: (count: number) =>
      count === 1
        ? "1 pessoa recebeu os dados de pagamento. O e-mail sai em instantes."
        : `${count} pessoas receberam os dados de pagamento. Os e-mails saem em instantes.`,
    failedLabel: (count: number) => `Não deu certo (${count})`,
    failedPerson: (name: string, message: string) => `${name}: ${message}`,
    // A ticked id the server could not find for this event has no name to show.
    unknownPerson: "Pessoa fora deste evento",
    close: "Fechar",
    errors: {
      nobodySelected: "Marque ao menos uma pessoa.",
      disabled: "Os pagamentos online estão desligados.",
      noTicketPrice: "Cadastre o preço do ingresso do evento primeiro.",
      selectionTooLarge: "Seleção grande demais para um envio.",
    },
  },
  errors: {
    participantNotFound: "Participante não encontrade.",
    amountRequiredForSpot:
      "Vaga social ou staff não usa o preço do evento: digite o valor a cobrar.",
    noAmount: "Defina um valor: este evento não tem preço cadastrado.",
    amountTooLow: "O valor da cobrança precisa ser maior que zero.",
    cpfExemptManualOnly:
      "Participante sem CPF: só pagamento manual. Registre o pagamento à mão.",
    amountUnreadable:
      "Não consegui ler esse valor. Escreva só números, como 150,00.",
    alreadyPaid:
      "Esta pessoa já pagou. Cancele ou reembolse antes de cobrar de novo.",
    confirmChargeAfterRefund:
      "Esta pessoa já recebeu um reembolso. Confirme que deseja gerar outra cobrança.",
    notResendable: "Não há cobrança em aberto para reenviar.",
    amountRequired: "Informe um valor de zero ou mais.",
    activeChargeExists:
      "Existe uma cobrança em aberto. Cancele-a antes de registrar um pagamento manual.",
    refundAmountRequired: "Informe um valor de reembolso maior que zero.",
    refundTooLarge: "O reembolso não pode ser maior que o valor pago.",
    notRefundable: "Só é possível reembolsar um pagamento já confirmado.",
    notEditable: "Só é possível editar um pagamento manual confirmado.",
    notCancellable: "Só é possível cancelar uma cobrança em aberto.",
    notManualCancellable:
      "Só é possível cancelar um pagamento manual confirmado.",
    notSyncable: (provider: string) =>
      `Só um pagamento feito pelo ${provider} pode ser atualizado do ${provider}.`,
    invalidCpf: "Esse CPF não confere. Confira os números.",
    cpfTaken:
      "Esse CPF já está cadastrado em outra conta. Se ele é seu, fale com a organização.",
    noInvoiceUrl: (provider: string) =>
      `O ${provider} não devolveu a página de pagamento. Tente de novo.`,
    generic: "Não foi possível concluir a operação.",
  },
} as const
