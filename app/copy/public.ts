import type { z } from "zod"
import type { feedbackFormSchema } from "~/business/feedback/feedback-schema"

export const feedbackValidation = {
  hasParticipated: "Selecione uma opção",
} as const

export const publicCopy = {
  feedback: {
    labels: {
      name: "Nome (opcional)",
      email: "E-mail (opcional)",
      whatsapp: "WhatsApp (opcional)",
      hasParticipated: "Já participou de algum evento?",
      feedbackText: "Seu feedback",
      canContact: "Podemos entrar em contato?",
      captchaToken: "Verificação de segurança",
    } as const satisfies Partial<
      Record<keyof z.infer<typeof feedbackFormSchema>, string>
    >,
    descriptions: {
      canContact:
        "Se for o caso, podemos continuar uma comunicação por WhatsApp ou e-mail.",
    } as const satisfies Partial<
      Record<keyof z.infer<typeof feedbackFormSchema>, string>
    >,
    placeholders: {
      name: "Seu nome",
      email: "email@exemplo.com",
      whatsapp: "11999999999",
      feedbackText: "Escreva aqui seu feedback, sugestão ou crítica...",
    } as const satisfies Partial<
      Record<keyof z.infer<typeof feedbackFormSchema>, string>
    >,
    participation: {
      never: "Nunca participei",
      once: "Participei uma vez",
      moreThanOnce: "Participei mais de uma vez",
    },
    validation: feedbackValidation,
    submit: "Enviar Feedback",
    submitting: "Enviando...",
    captchaFailed: "Verificação de segurança falhou",
  },
} as const
