import { surveySystemCopyPage } from "../../app/business/cms/system-copy-pages"
import { POST_EVENT_SURVEY_ID } from "../singletons"
import { markdownToLongPortableText } from "./markdown"
import { systemCopyDocument } from "./system-copy-document"

// The questions as production had them on 2026-12-22, the survey Positiv
// was testing to replace its Google Form, copied word for word (keys
// included) so development asks what production asks.
const PRODUCTION_QUESTIONS: Record<string, unknown>[] = [
  {
    "_type": "surveyQuestion",
    "_key": "e0c8faf5fa53",
    "key": "01a0e2e2-462f-4db7-9654-60cfae1c35fc",
    "text": "Dê uma nota para o processo de seleção (questionário no site e entrevista). Escreva a respeito.",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": true
  },
  {
    "_type": "surveyQuestion",
    "_key": "4c00baae5c4f",
    "key": "54d36b22-6716-41f0-a90c-95436335a329",
    "text": "Qual a nota que você dá para a experiência do grupo de whatsapp?",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "0f7759541d2c",
    "key": "92d188c4-c06f-49ed-90fb-7b4a6da57dab",
    "text": "Há algo no grupo do whatsapp que te incomoda? O quê?",
    "answerType": "text",
    "required": true,
    "hasComment": false,
    "commentRequired": false,
    "options": [
      {
        "_type": "surveyOption",
        "_key": "d6d7607297ae",
        "key": "e634e4d5-0f50-4b54-be00-864d853858fc",
        "label": "Sinto ansiedade"
      }
    ]
  },
  {
    "_type": "surveyQuestion",
    "_key": "a8c8fef5ce69",
    "key": "4ab50a80-6af6-4929-8b47-fc5f4deb5eb1",
    "text": "Qual a sua nota geral para a festa?",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "da92b3c1580b",
    "key": "2d9228b7-3e15-48b6-a54e-a2f44359d0bb",
    "text": "Qual a sua nota para a suíte Nagoya, do motel Harmony?",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "af23e6911a07",
    "key": "aa7f2053-31c2-4187-a45d-b2b3bc16fec3",
    "text": "Dê uma nota para a organização da comida.",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "4580318d0f3e",
    "key": "99bb8321-c116-4798-a5a8-3a781e88fd9b",
    "text": "O que você sugeriria para melhorar a organização dos alimentos?",
    "answerType": "text",
    "required": false,
    "hasComment": false,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "5acbc7b18dcc",
    "key": "0502e54b-c5ce-4364-a863-5c9f30c39e7e",
    "text": "Considerando que a organização não tem como alterar questões físicas da infraestrutura do motel, qual nota você dá para os incrementos que a Positiv leva (varal, cadeiras de praia, ventosas, café, etc)? Tem alguma sugestão ou comentário?",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "79e93ac9c008",
    "key": "b8d20f46-7118-41bf-943a-343f8ffde008",
    "text": "Dê uma nota para o jogo de quebra-gelo, o jogo dos dedinhos",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "c5119ad2c3a9",
    "key": "f318d832-8a50-4432-9a1f-f463dd6fae7e",
    "text": "\"O jogo dos dedinhos me ajudou a me soltar\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "252edf68ac81",
    "key": "139ae821-baa7-4d8b-b765-bdbb7fe43929",
    "text": "Você tem sugestões para o quebra-gelo ou esse momento de abertura da festa?",
    "answerType": "text",
    "required": false,
    "hasComment": false,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "199956ec1254",
    "key": "be4264ad-fc1d-4390-8682-e23bc7cbfb5a",
    "text": "Dê uma nota pra sua participação na festa.",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "ace020b433a1",
    "key": "f060ff13-8bef-46ac-be87-514b8a3712da",
    "text": "Você fez alguma coisa na festa que foi planejada previamente no wishboard?",
    "answerType": "single",
    "required": true,
    "hasComment": true,
    "commentRequired": false,
    "options": [
      {
        "_type": "surveyOption",
        "_key": "181a9af168ef",
        "key": "829af279-b5a8-44fd-a9e2-dce52f205640",
        "label": "Sim"
      },
      {
        "_type": "surveyOption",
        "_key": "b012e52897af",
        "key": "d58802f8-29ed-4c59-aa0c-6f8088d22d2a",
        "label": "Não"
      }
    ]
  },
  {
    "_type": "surveyQuestion",
    "_key": "2b29e98aad02",
    "key": "576baeed-dc1d-4c79-89d1-2c925d1fa065",
    "text": "\"Consegui me conectar com diversas pessoas\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "f75721fcd3b5",
    "key": "55a863d6-c2e3-4e2e-b18f-a71b6152a5a7",
    "text": "O que você acha que teria melhorado a sua participação?",
    "answerType": "text",
    "required": false,
    "hasComment": false,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "f51efa4e7d8d",
    "key": "0393b226-d496-44ad-8c51-90e37086ef9c",
    "text": "Dê uma nota para as fadinhas.",
    "answerType": "rating",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "a3f970879bb1",
    "key": "6c9f4eca-90b0-4cdd-a0af-dce5ff8b97d9",
    "text": "Você foi fadinha? Se sim, como foi a experiência?",
    "answerType": "single",
    "required": true,
    "hasComment": true,
    "commentRequired": false,
    "options": [
      {
        "_type": "surveyOption",
        "_key": "35db6d29799a",
        "key": "190460a9-7a00-454f-9131-977d81720cd1",
        "label": "Sim"
      },
      {
        "_type": "surveyOption",
        "_key": "03b3b6c8330c",
        "key": "d76f4e12-e54d-4c47-9084-37fc45d65ac9",
        "label": "Não"
      }
    ]
  },
  {
    "_type": "surveyQuestion",
    "_key": "be207fe42046",
    "key": "8ea439b3-4a74-435e-a794-1ad1f4df5dda",
    "text": "Se você foi novate, chegou a interagir com as fadinhas? Se sim, quem? Como foi?",
    "answerType": "single",
    "required": true,
    "hasComment": true,
    "commentRequired": false,
    "options": [
      {
        "_type": "surveyOption",
        "_key": "13c44bf1919a",
        "key": "cc390396-ce75-4a2a-96e1-612b79f8978a",
        "label": "Sim"
      },
      {
        "_type": "surveyOption",
        "_key": "9268ae474c5d",
        "key": "da71835c-1b6d-4478-b7a1-f87a98817f2a",
        "label": "Não`"
      }
    ]
  },
  {
    "_type": "surveyQuestion",
    "_key": "7135e79f1369",
    "key": "869bf6f6-6312-47e0-b0b0-5c9653cb4925",
    "text": "Pensando em fadinhas, o que poderia ser melhor?",
    "answerType": "text",
    "required": false,
    "hasComment": false,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "4fce2ed19781",
    "key": "5375df15-1f93-45e3-8e16-270c175c7080",
    "text": "\"Me senti segure\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "752d58c24a35",
    "key": "bfc218b3-6195-48a9-a4f3-0bda5159a32a",
    "text": "\"O processo de seleção me ajudou a me sentir mais segure\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "0416d7c65fe1",
    "key": "227bbc51-a355-4fe6-b515-cb860edaa78b",
    "text": "Houve alguma situação com você ou que você presenciou que não te agradou?",
    "answerType": "text",
    "required": true,
    "hasComment": false,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "cd10c755adf9",
    "key": "576074b4-0093-478d-9504-50d7c9cc5555",
    "text": "Existiu alguma coisa que te incomodou minimamente que você pensou em falar sobre mas \"é coisa da minha cabeça\" ou \"provavelmente eu to viajando\"? Se sim, conta pra gente?",
    "answerType": "text",
    "required": true,
    "hasComment": false,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "0c32d872e0b3",
    "key": "8b13548e-5e29-4aae-bf88-77e5846c7358",
    "text": "Existe algum feedback que você queira nos dar — positivo ou negativo — sobre a experiência toda? Há algo que precise mudar ou melhorar?",
    "answerType": "text",
    "required": true,
    "hasComment": false,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "46af2c0b8e9e",
    "key": "4513ab64-f73f-460f-925c-3db0d68bdaf6",
    "text": "\"Achei justo o valor pago pelo evento\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "d5afbf405f1d",
    "key": "137e5db2-7020-402b-81a0-be3953fb1f81",
    "text": "\"A política de vagas sociais está clara para mim\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "95fa20e1643a",
    "key": "9ff54c3c-43ac-4785-88e8-22d01ebc810b",
    "text": "\"Pretendo voltar a uma próxima Positiv\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": false
  },
  {
    "_type": "surveyQuestion",
    "_key": "b6f12592d0e6",
    "key": "037e16ea-3011-4ac3-bf1a-f890ba04c1be",
    "text": "\"Tive uma ou mais experências memoráveis na festa\"",
    "answerType": "likert",
    "required": true,
    "hasComment": true,
    "commentRequired": true
  },
  {
    "_type": "surveyQuestion",
    "_key": "0099abb1c84a",
    "key": "62a82ab5-e7c1-4a7f-a46e-04624139ff9b",
    "text": "Você contaria essa experiência pra gente num áudio do whatsapp? A Positiv tem um projeto de podcast que conta histórias do evento de forma anônima (ou não), adoraríamos ouvir sua experiência.",
    "answerType": "single",
    "required": false,
    "hasComment": false,
    "commentRequired": false,
    "options": [
      {
        "_type": "surveyOption",
        "_key": "f9542fea6e23",
        "key": "f31500f8-ef40-4f88-9f99-6bdb3e3c7475",
        "label": "Sim"
      },
      {
        "_type": "surveyOption",
        "_key": "18e97e333dd9",
        "key": "f2ed4df1-d2cd-4b66-8d6c-0e572cb361ba",
        "label": "Não"
      }
    ]
  }
]

const textBlock = (key: string, markdown: string, title?: string) => ({
  _type: "surveyTextBlock",
  _key: key,
  ...(title ? { title } : {}),
  body: markdownToLongPortableText(markdown),
})

// The texts the Google Form shows around its questions ("Feedback O mestre
// mandou - 25/04"), in its spirit: an opening, a notice before the first
// question, a section introducing the venue's questions and supporting text
// under a question.
const OPENING = {
  title: "Feedback da festa",
  body: markdownToLongPortableText(
    `**Servimos bem para servir sempre.** Queremos saber o que você achou da festa, do que deu certo ao que pode melhorar. Pode soltar o verbo.

Suas respostas ajudam a Positiv a fazer festas cada vez melhores. As perguntas aparecem uma por vez. Se você sair no meio, o que já respondeu fica guardado neste navegador até você enviar.`,
  ),
}

const NOTICE = textBlock(
  "aviso-leia-isso",
  `**Suas respostas são confidenciais.** Só a organização da Positiv lê o que você escrever aqui.

**Foque na sinceridade e cumplicidade.** Uma crítica bem contada vale mais que um elogio vago:

- conte o que aconteceu;
- diga como você se sentiu;
- se puder, sugira o que faria diferente.`,
  "ATENÇÃO, LEIA ISSO",
)

const VENUE = textBlock(
  "sobre-o-local",
  `As próximas perguntas são sobre o motel. **A organização não tem como alterar questões físicas da infraestrutura do local**, mas leva o que você disser para a escolha das próximas festas.`,
  "Sobre a infraestrutura do local",
)

const SELECTION_HELP = markdownToLongPortableText(
  `Pense nas duas etapas: o **questionário no site** e a **entrevista**.`,
)

const VENUE_FIRST_QUESTION = "2d9228b7-3e15-48b6-a54e-a2f44359d0bb"
const SELECTION_QUESTION = "01a0e2e2-462f-4db7-9654-60cfae1c35fc"

export function postEventSurvey() {
  const questions = PRODUCTION_QUESTIONS.flatMap((question) => {
    const withHelp =
      question.key === SELECTION_QUESTION
        ? { ...question, description: SELECTION_HELP }
        : question
    return question.key === VENUE_FIRST_QUESTION ? [VENUE, withHelp] : [withHelp]
  })

  return {
    ...systemCopyDocument(surveySystemCopyPage),
    _id: POST_EVENT_SURVEY_ID,
    _type: "postEventSurvey",
    opening: OPENING,
    questions: [NOTICE, ...questions],
  }
}
