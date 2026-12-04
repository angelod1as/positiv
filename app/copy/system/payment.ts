// No ~ imports: the Studio package imports this file for its schema and
// migration. The {{variables}} are filled in on the page.
export const paymentSystemCopy = {
  paymentTitle: "Pagamento — {{evento}}",
  chooseOption: "Como você quer pagar?",
  priceIntro: "O valor do evento é {{valor}}.",
  installmentsNote:
    "*O valor das parcelas pode variar em um centavo, para mais ou para menos, no site de pagamento.",
  dueAt: "Este link vale até {{data}}.",
  cpfTitle: "Precisamos do seu CPF",
  cpfBody:
    "O pagamento é processado pelo {{provedor}}, que exige o CPF de quem paga.",
  paidTitle: "Pagamento confirmado",
  paidBody: "Recebemos {{valor}} em {{data}}. Nada mais a fazer.",
  closedTitle: "Este link não está mais disponível",
  closedBody:
    "A cobrança foi cancelada ou expirou. Fale com a organização para receber um novo link.",
  notYours: "Este link de pagamento não é seu.",
  chargeClosed: "Esta cobrança não está mais aberta.",
  unknownOption: "Escolha uma das formas de pagamento oferecidas.",
  customerTaken:
    "Não conseguimos gerar a cobrança: o CPF desta conta já está ligado a outra pessoa no sistema de pagamentos. Fale com a organização.",
  thanksTitle: "Recebemos sua escolha",
  thanksBody:
    "Assim que o pagamento for confirmado você recebe um email. Isso é imediato no Pix e pode levar alguns minutos no cartão.",
  thanksPaidTitle: "Pagamento confirmado",
  thanksPaidBody: "Está tudo certo. Até lá!",
} as const
