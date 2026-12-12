// The baseline copy of the post-event survey email, the single source the
// Studio seed, the production migration and the code fallback all read. Kept
// free of any ~-aliased import so the Studio package can import it across the
// boundary. Plain strings and Portable Text (bold and italic only);
// {{variables}} are filled by the renderer at send time.
export const surveyInviteMailContent = {
  subject: "Como foi a {{evento}}?",
  heading: "Conta pra gente como foi",
  body: [
    {
      _type: "block",
      _key: "intro",
      style: "normal",
      markDefs: [],
      children: [
        {
          _type: "span",
          _key: "intro-0",
          text: "{{nome}}, obrigado por ter vindo à ",
          marks: [],
        },
        { _type: "span", _key: "intro-1", text: "{{evento}}", marks: ["strong"] },
        {
          _type: "span",
          _key: "intro-2",
          text: "! Queremos saber como foi para você. A pesquisa é rápida e cada resposta ajuda a fazer a próxima festa melhor.",
          marks: [],
        },
      ],
    },
    {
      _type: "block",
      _key: "deadline",
      style: "normal",
      markDefs: [],
      children: [
        {
          _type: "span",
          _key: "deadline-0",
          text: "O link é só seu e vale até ",
          marks: [],
        },
        { _type: "span", _key: "deadline-1", text: "{{prazo}}", marks: ["strong"] },
        { _type: "span", _key: "deadline-2", text: ".", marks: [] },
      ],
    },
  ],
  cta: "Responder a pesquisa",
} as const

export const surveyInviteMailCopy = {
  documentTitle: "Pesquisa pós-festa - Positiv",
  logoAlt: "Positiv",
  footer: {
    reason: "Você recebeu este e-mail pois participou de um evento da",
    brand: "Positiv",
    settings: "Configurações",
  },
} as const
