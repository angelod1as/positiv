import type { z } from "zod"
import type { basicDataSchema } from "~/business/profile/profile-schemas"
import type { changePasswordSchema } from "~/business/auth/auth-schemas"

export const accountReadyCopy = {
  title: "Sua conta está pronta! 🎉",
  cta: "Ver eventos da Positiv",
} as const

export const changePasswordValidation = {
  passwordMismatch: "As senhas não combinam",
} as const

export const changePasswordCopy = {
  title: "Mudar senha",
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
    cancelLabel: "Entendi",
  },
} as const

export const likertPageCopy = {
  title: "Escala de Likert",
  sending: "Enviando...",
  answer: "Responder",
  answerAgain: "Responder de novo",
  historyTitle: "Seus envios",
  submittedOn: (date: string) => `Enviada em ${date}`,
  submissionTitle: (date: string) => `Respostas de ${date}`,
  commentLabel: "Seu comentário",
  backToHistory: "Voltar para o histórico",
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
  undo: "Tenho CPF",
  exemptLink: "I don't have a CPF. Click to speak with management",
  rgLabel: "RG ou passaporte",
  rgIssuerLabel: "Emissor ou país",
  requestMessage: (profileId: string) =>
    `Hello Positiv, I don't have a CPF. Can you help me? ID: ${profileId}`,
  changeMessage: (profileId: string) =>
    `Olá Positiv, quero inserir um CPF no meu perfil. Podem me ajudar? ID: ${profileId}`,
} as const
