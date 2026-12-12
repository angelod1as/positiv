// Hidden fields keep their values in Sanity: a question switched from a
// choice to a text still holds its options. The projection reads only what
// the question's kind uses, so the app never sees a leftover.
export const postEventSurveyQuery = `*[_id == "postEventSurvey"][0]{
  questions[]{
    key,
    text,
    answerType,
    "required": coalesce(required, false),
    answerType in ["single", "multiple"] => { options[]{ key, label } },
    answerType != "text" => {
      "hasComment": coalesce(hasComment, false),
      "commentRequired": coalesce(hasComment, false) && coalesce(commentRequired, false)
    }
  }
}`
