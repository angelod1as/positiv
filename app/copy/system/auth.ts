// No ~ imports: the Studio package imports this file for its schema and
// migration.
import paths from "../../lib/paths"

export const authSystemCopy = {
  loginTitle: "Entrar",
  loginIntro: "Entre na sua conta com seu e-mail",
  welcomeTitle: "Bem vinde!",
  welcomeBody:
    "Nosso sistema ainda está em desenvolvimento. Nos ajude reportando bugs! Link no pé da página",
  invalidCredentials: "Credenciais inválidas",
  emailNotConfirmed:
    "Você precisa confirmar suas credenciais. Confira seu e-mail!",
  loginRateLimited:
    'Muitas tentativas de login. Aguarde alguns minutos e tente de novo, ou use o "esqueci minha senha".',
  loginRequired: "Você precisa estar logade para continuar",
  forgotTitle: "Resetar senha",
  forgotIntro: "Nada melhor que uma senha nova, certo?",
  forgotSent:
    "Se você tiver uma conta com essas credenciais, veja seu email; um link estará lá te esperando!",
  resetRateLimited:
    "Muitos pedidos de recuperação de senha. Aguarde uma hora e tente de novo.",
  resetRequestFailed:
    "Algo deu errado com sua requisição, contate o administrador",
  registerTitle: "Criar conta",
  registerIntro:
    "Depois de se cadastrar, uma mensagem de confirmação vai chegar em seu email.",
  signupBlocked:
    'Houve um erro no cadastro da sua conta. Se você já tem uma conta, tente acessar o "esqueci minha senha". Se não, entre em contato pelo WhatsApp (em nossa homepage) e indique qual email você utilizou.',
  signupRateLimited:
    "Muitas tentativas de cadastro a partir desta conexão. Tente de novo amanhã ou fale com a gente pelo WhatsApp (em nossa homepage).",
  signupDomainBlocked:
    "Não aceitamos cadastros com este provedor de e-mail. Use outro e-mail, como Gmail ou Outlook.",
  confirmTitle: "Confirme sua conta",
  confirmInstruction:
    "Clique no link na mensagem enviada para seu email para confirmar sua conta.",
  confirmSpam:
    "Não esqueça de checar a caixa de Spam ou as caixas de Promoções do Gmail.",
  confirmRetry: `Se a mensagem demorar mais que 5 minutos para chegar, tente novamente. Se mesmo assim não der certo, tente o processo de ["esqueci minha senha"](${paths.auth.FORGOT_PASSWORD})`,
  registrationErrorTitle: "Erro ao criar conta",
  registrationError:
    "Houve um erro ao criar sua conta. Entre em contato com o nosso WhatsApp e informe o erro **ERR-001**.",
  emailConfirmed: "E-mail confirmado com sucesso!",
  passwordReset: "Senha redefinida com sucesso!",
  linkExpired:
    "Link já utilizado ou expirado. Tente fazer login ou solicite um novo link.",
  invalidLink: "Link inválido. Por favor, verifique o link no seu e-mail.",
  missingResetCode:
    "O link não continha o código necessário para mudar sua senha",
  loggedOut: "Você deslogou com sucesso",
} as const
