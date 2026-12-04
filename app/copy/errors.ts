export const errorsCopy = {
  system: "Houve um erro no sistema, tente novamente mais tarde",
  boundary: {
    title: "Oops!",
    notFoundTitle: "404",
    genericTitle: "Error",
    notFound: "Página não encontrada.",
    details: (email: string) => `Um erro ocorreu. Isso é frustrante, nós sabemos.

Avise-nos pelo [email](mailto:${email}) com as informações:

- Navegador (Chrome, Firefox, Safari, etc)
- Sistema operacional (iOS, Android, macOS, Windows)
- Um breve relato do que você tentou fazer (qual página, qual botão, etc)`,
  },
  auth: {
    permissionRequired: "Você não tem permissão para acessar esta página",
    paymentsPermissionRequired: "Você não tem permissão para mexer em pagamentos",
    authenticationFailed: "Ocorreu um erro com sua autenticação",
    notAuthenticated: "Usuário não autenticado",
    authFailed: (code: string | undefined, message: string) =>
      `Erro de autenticação — Código: "${code}" — Mensagem: "${message}"`,
    logoutFailed: (code: string | undefined, message: string) =>
      `Erro de logout — Código: "${code}" — Mensagem: "${message}"`,
  },
} as const
