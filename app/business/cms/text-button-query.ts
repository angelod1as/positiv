// A text that may hold a Botão: the Botão keeps a reference to the Page it
// leads to, which the site reads as that Page's address.
export const textBodyProjection = `body[]{
  ...,
  _type == "textButton" => { "page": page->{ address } }
}`
