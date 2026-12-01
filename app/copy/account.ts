import type { z } from "zod"
import type { basicDataSchema } from "~/business/profile/profile-schemas"
import type { changePasswordSchema } from "~/business/auth/auth-schemas"

export const accountReadyCopy = {
  title: "Sua conta está pronta! 🎉",
  body: `Mas atenção: **ter conta na Positiv não é o mesmo que estar em uma festa.**

Cada evento tem candidatura própria. Para ir a um evento, você precisa se candidatar a ele — e a candidatura vale só para aquele evento.

Depois que você se candidata, a organização seleciona quem vai e entra em contato via Whatsapp. Fique ligade: somos uma equipe minúscula que conversa com cada uma das pessoas candidatas. O processo leva tempo.`,
  cta: "Ver eventos da Positiv",
} as const

export const changePasswordValidation = {
  passwordMismatch: "As senhas não combinam",
} as const

export const changePasswordCopy = {
  title: "Mudar senha",
  description: "Por favor digite sua nova senha abaixo",
  labels: {
    password: "Nova senha",
    confirm_password: "Confirmar senha",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof changePasswordSchema>, string>
  >,
  placeholders: {
    password: "senha123",
    confirm_password: "senha123",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof changePasswordSchema>, string>
  >,
  pendingButtonLabel: "Mudando...",
  buttonLabel: "Mudar senha",
  successToast: "Um link chegará em seu e-mail, veja lá!",
  validation: changePasswordValidation,
} as const

export const accountCopy = {
  title: "Gerenciar conta",
  changePassword: "Mudar senha",
  editBasicData: "Editar dados básicos",
  fillBasicData: "Preencher dados básicos",
  terms: "Termos e condições",
  emails: "Seus e-mails",
  codeOfConduct: "Código de Conduta",
  likert: "Escala de Likert",
  logout: "Deslogar conta",
  deleteAccount: {
    trigger: "Apagar conta",
    title: "Apagar conta",
    description: (email: string) =>
      `Esta funcionalidade está em implementação. Entre em contato conosco para deletar sua conta, através do email [${email}](mailto:${email})`,
    cancelLabel: "Entendi",
  },
} as const

export const likertPageCopy = {
  title: "Escala de Likert",
  answerIntro:
    "Uma afirmação por vez: escolha o quanto você concorda com cada uma. O comentário é opcional. Se sair no meio, o que você já respondeu fica guardado neste navegador até você enviar.",
  sending: "Enviando...",
  sent: "Suas respostas foram enviadas.",
  beforeApplying:
    "Antes de se inscrever, responda a escala. Basta uma vez: quando terminar, você volta direto para a sua inscrição.",
  historyIntro:
    "A equipe da Positiv lê suas respostas. Cada envio fica guardado com as afirmações como estavam quando você respondeu, e você pode responder de novo quando quiser.",
  empty: "Você ainda não respondeu a escala.",
  answer: "Responder",
  answerAgain: "Responder de novo",
  historyTitle: "Seus envios",
  submittedOn: (date: string) => `Enviada em ${date}`,
  submissionTitle: (date: string) => `Respostas de ${date}`,
  commentLabel: "Seu comentário",
  backToHistory: "Voltar para o histórico",
  unavailable:
    "A escala não está disponível agora. Tente de novo mais tarde.",
  scaleChanged:
    "A escala mudou enquanto você respondia. Recarregue a página para responder à versão atual.",
} as const

export const basicDataValidation = {
  minimumAge: "Você precisa ter pelo menos 18 anos",
  phoneNotANumber: "Você tem certeza que digitou um número?",
  invalidPhone: "Número inválido",
  phoneMismatch: "Os números de telefone são diferentes",
  notAMobile:
    "Informe um celular com DDD e o 9 na frente, só números. Número de fora do Brasil? Marque celular internacional.",
  invalidInternationalPhone:
    "Informe o código do país e o número, só números (de 8 a 15 dígitos). Para um número brasileiro, desmarque celular internacional.",
  socialNameMustDiffer: "O nome social deve ser diferente do nome completo",
  invalidCpf: "Esse CPF não confere. Confira os números.",
  cpfTaken:
    "Esse CPF já está cadastrado em outra conta. Se ele é seu, fale com a organização.",
} as const

export const basicDataCopy = {
  title: "Dados básicos",
  intro: {
    orphan:
      "Encontramos seu perfil anterior! Revise e atualize seus dados se necessário.",
    update: "Atualize seus dados",
    initial:
      "Precisamos destes dados básicos para nosso controle interno de pessoas participantes",
  },
  documentsNotice:
    "Os dados abaixo serão utilizados para controle de entrada nos locais dos eventos:",
  labels: {
    full_name: "Nome completo",
    social_name: "Nome social ou apelido",
    date_of_birth: "Data de nascimento",
    where_lives: "Em que cidade você mora?",
    how_came_to_us: "Como chegou até nós?",
    phone_is_international: "Celular internacional",
    phone: "WhatsApp",
    confirm_phone: "Confirme seu whatsapp",
    cpf: "CPF",
    rg: "RG",
    rg_issuer: "Emissor do RG",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof basicDataSchema>, string>
  >,
  descriptions: {
    social_name: "Como você quer ser chamade?",
    where_lives: "Nossa dúvida: de onde nosso público vêm?",
    how_came_to_us:
      "Nos diga o nome de quem te indicou ou se você nos viu em alguma rede social",
    phone_is_international:
      "Marque se seu WhatsApp é de fora do Brasil. Aí informe o código do país e o número, só números. Ex: 351912345678",
    phone: "Só números, com DDD. Ex: 11955552222",
    confirm_phone: "Só números, com DDD. Ex: 11955552222",
    cpf: "Precisamos de um CPF válido para emitir suas cobranças. Só números.",
    rg_issuer: "Exemplo: SSP/SP",
  } as const satisfies Partial<
    Record<keyof z.infer<typeof basicDataSchema>, string>
  >,
  successToast: "Dados salvos com sucesso!",
  validation: basicDataValidation,
} as const

export const objectiveQuestionsCopy = {
  labels: {
    places_attended: "A quais destes você já foi?",
    non_monogamy_since: "Desde quando você vive a não-monogamia?",
  },
  descriptions: {
    places_attended: "Pode marcar mais de um.",
  },
  notLiving: "Não vivo a não-monogamia hoje",
  validation: {
    placesRequired: "Marque pelo menos uma opção",
    noneAlone: "\"Nenhum destes\" não pode ser marcado junto com outra opção",
  },
} as const

export const genderPronounsOrientationCopy = {
  labels: {
    gender: "Gênero",
    orientation: "Orientação",
    pronouns: "Pronomes",
    raceColor: "Cor ou Raça",
  },
  submit: "Continuar",
  raceNotice:
    "Não utilizamos a informação de cor ou raça como parâmetro de seleção, apenas para dados demográficos.",
} as const

export const profileUpdateCopy = {
  title: "Atualize seu perfil",
  message: `Precisamos que você atualize seus dados básicos.

Estamos pedindo informação de raça ou cor para acompanhar nossos dados demográficos, um CPF válido para emitir suas cobranças e um celular válido para falarmos com você pelo WhatsApp.`,
  cta: "Atualizar meu perfil",
} as const

export const emailConfirmationCopy = {
  title: "Seus e-mails",
  message:
    "Agora você escolhe quais e-mails recebe. Confira suas escolhas: sem confirmar, você continua recebendo como hoje.",
  cta: "Conferir meus e-mails",
} as const

export const cpfExemptionCopy = {
  requestLink: "Não tenho CPF ou sou pessoa estrangeira",
  pending:
    "Aguardando liberação da administração. Continue preenchendo o resto: ao salvar, conferimos se já foi liberado.",
  undo: "Tenho CPF",
  exemptLink: "I don't have a CPF. Click to speak with management",
  notYetExempt:
    "A administração ainda não liberou o cadastro sem CPF. Aguarde ou informe um CPF.",
  rgLabel: "RG ou passaporte",
  rgIssuerLabel: "Emissor ou país",
  requestMessage: (profileId: string) =>
    `Hello Positiv, I don't have a CPF. Can you help me? ID: ${profileId}`,
  changeMessage: (profileId: string) =>
    `Olá Positiv, quero inserir um CPF no meu perfil. Podem me ajudar? ID: ${profileId}`,
} as const
