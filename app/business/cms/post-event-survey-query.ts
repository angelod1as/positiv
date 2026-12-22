// Hidden fields keep their values in Sanity: a question switched from a
// choice to a text still holds its options. The projection reads only what
// the question's kind uses, so the app never sees a leftover. A text block
// sits in the same list as the questions, so the order is the Editor's; it is
// read by its Sanity key, since it holds no answer to key.
export const postEventSurveyQuery = `*[_id == "postEventSurvey"][0]{
  "opening": opening{ title, body },
  questions[]{
    _type == "surveyTextBlock" => { _type, "id": _key, title, body },
    _type != "surveyTextBlock" => {
      key,
      text,
      answerType,
      "required": coalesce(required, false),
      defined(description) => { description },
      answerType in ["single", "multiple"] => { options[]{ key, label } },
      answerType != "text" => {
        "hasComment": coalesce(hasComment, false),
        "commentRequired": coalesce(hasComment, false) && coalesce(commentRequired, false)
      }
    }
  }
}`
