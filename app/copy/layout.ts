export const headerCopy = {
  prodInDevWarning: "PRODUCTION DATABASE",
  logoAlt: "Logo Positiv",
  greeting: (name: string) => `Olá, ${name}`,
  dashboardTitle: "Dashboard",
  adminTitle: "Área Admin",
  accountTitle: "Conta",
  login: "Entrar",
  navigationLabel: "Navegação principal",
  openMenu: "Abrir menu",
  menuTitle: "Menu",
  news: "Novidades",
  theme: "Tema",
  themeLight: "Claro",
  themeDark: "Escuro",
  themeSystem: "Sistema",
  myArea: "Minha área",
  myAreaWithNews: "Minha área, há novidades",
  myEvents: "Meus eventos",
  myAccount: "Minha conta",
  logout: "Sair",
  moreLinks: "Mais da Positiv",
  closeMenu: "Fechar menu",
} as const

export const footerCopy = {
  copyright: `© 2025 Positiv. Todos os direitos reservados.`,
  openSource: (url: string) =>
    `O site da Positiv é [Open Source](${url}) e aceita colaborações.`,
  instagramIconAlt: "Instagram icon",
  instagram: "Siga nosso instagram",
} as const

// The new design's dialog and notices (WEB-142).
export const dialogCopy = {
  close: "Fechar",
  cancel: "Cancelar",
} as const

export const toasterCopy = {
  closeLabel: "Fechar aviso",
} as const

// The age question's buttons. Its title and question are edited in the Studio
// (Sistema → Textos compartilhados → Aviso +18).
export const ageGateCopy = {
  yes: "Sim",
  no: "Não",
} as const

export const newsDialogCopy = {
  title: "News",
  heading: "O que há de novo",
  dismiss: "Não mostrar isso novamente",
  trigger: "Veja as novidades do site",
  empty: {
    title: "Olha! Um aviso!",
    body: `Através dele você poderá saber sobre as atualizações, resoluções de bugs, e novidades do nosso site.

Ele só aparece quando você está logade **nunca mais** enche o saco se você clicar no botão abaixo.

> "Ah, mas eu quero ler de novo"

Simples, é só clicar no link lá no pé da página.

Assim que a houver uma nova atualização, ele voltará a pular na sua frente — assim você poderá saber todas as nossas novidades!`,
  },
} as const

export const noticeCopy = {
  dismiss: "Fechar aviso",
  editorialSystemUnavailable:
    "Parte do sistema editorial está indisponível no momento, por isso alguns links podem não aparecer.",
} as const

export const whatsAppButtonCopy = {
  message: "Olá! Vim do site e gostaria de saber mais sobre a Positiv",
  ariaLabel: "Fale conosco pelo WhatsApp",
  iconAlt: "WhatsApp",
  tooltip: "Fale conosco",
} as const
