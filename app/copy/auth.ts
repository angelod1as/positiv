import type { z } from "zod"
import type { forgotPasswordSchema, loginSchema } from "~/business/auth/auth-schemas"
import { sharedCopy } from "~/copy/shared"

export const authLayoutCopy = {
  logoAlt: "Positiv Logo",
} as const

export const loginCopy = {
  title: "Entrar",
  signupPrompt: (registerPath: string) =>
    `**Não tem uma conta? [Criar conta](${registerPath})**`,
  forgotPassword: "Esqueci minha senha",
  labels: { password: "Senha", email: "E-mail" } as const satisfies Partial<
    Record<keyof z.infer<typeof loginSchema>, string>
  >,
  placeholders: {
    email: "email@exemplo.com",
    password: "senha123",
  } as const satisfies Partial<Record<keyof z.infer<typeof loginSchema>, string>>,
  pendingButtonLabel: "Entrando...",
  buttonLabel: "Entrar",
} as const

export const registerCopy = {
  title: "Criar conta",
  loginPrompt: (loginPath: string) =>
    `Já tem uma conta? [Entre aqui](${loginPath})`,
  labels: {
    password: "Senha",
    email: "E-mail",
    confirmPassword: "Confirme a senha",
    over18: "Sou maior de 18 anos",
    captcha: "Verificação de segurança",
  },
  placeholders: { email: "email@exemplo.com", password: "senha123" },
  pendingButtonLabel: "Entrando...",
  validation: {
    over18: "Você só pode se cadastrar se for maior de 18 anos",
    captcha: sharedCopy.validation.captcha,
    passwordMismatch: "As senhas não são iguais",
  },
} as const

export const forgotPasswordCopy = {
  title: "Resetar senha",
  loginPrompt: (loginPath: string) =>
    `Já tem uma conta? [Entre aqui](${loginPath})`,
  labels: { email: "E-mail" } as const satisfies Partial<
    Record<keyof z.infer<typeof forgotPasswordSchema>, string>
  >,
  placeholders: { email: "email@exemplo.com" } as const satisfies Partial<
    Record<keyof z.infer<typeof forgotPasswordSchema>, string>
  >,
  pendingButtonLabel: "Entrando...",
  buttonLabel: "Entrar",
} as const

export const confirmEmailMessageCopy = {
  title: "Confirme sua conta",
} as const

export const registrationErrorCopy = {
  title: "Erro ao criar conta",
  whatsappMessage: "Olá! Tive o erro ERR-001 ao criar minha conta",
  whatsappCta: "Falar pelo WhatsApp",
} as const

export const authConfirmCopy = {
  confirmFailed: (reason: string) => `Erro ao confirmar: ${reason}`,
  invalidLinkReason: "link inválido",
} as const
