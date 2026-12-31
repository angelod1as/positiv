import { Checkbox } from "~/components/design/checkbox"
import { fieldBoxClassName, fieldLabelClassName } from "~/components/design/field"
import { ChipSelect } from "~/components/forms/base/chip-select"
import {
  formRuntimeCopy,
  likertCopy,
  ratingCopy,
  yearCopy,
} from "~/copy/forms"
import { cn } from "~/lib/utils"
import { CommentField } from "./comment-field"
import { Box, Radio, Scale } from "./new-design-choices"
import { LIKERT_CHOICES, type LikertAnswer } from "./likert"
import { RATING_SCORES, type RatingAnswer } from "./rating"
import { FIRST_YEAR, type YearAnswer } from "./year"
import type { RenderQuestion } from "./presentations/presentation.types"

const asText = (value: unknown) => (typeof value === "string" ? value : "")

const asList = (value: unknown) =>
  Array.isArray(value) ? (value as string[]) : []

const asObject = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const yearsBackFromNow = () => {
  const thisYear = new Date().getFullYear()
  return Array.from(
    { length: thisYear - FIRST_YEAR + 1 },
    (_, index) => thisYear - index,
  )
}

/**
 * The controls of the new design (docs/design-system.md, Forms), for every
 * kind the runtime asks. The prompt, help and error are the presentation's;
 * the control is tied to them through `describedBy`.
 */
export const renderNewDesignQuestion: RenderQuestion = (args) => {
  const { question, value, onChange, labelledBy, describedBy, error } = args
  const { input } = question
  const invalid = error ? true : undefined
  const described = {
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
  }

  switch (input.kind) {
    case "text":
    case "email":
    case "password":
      return (
        <input
          id={question.id}
          type={input.kind}
          autoComplete={
            input.kind === "email"
              ? "email"
              : input.kind === "password"
                ? input.autoComplete
                : undefined
          }
          placeholder={input.placeholder}
          className={fieldBoxClassName}
          {...described}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "textnumber": {
      const field = (
        <input
          id={question.id}
          type="number"
          placeholder={input.placeholder}
          className={cn(
            fieldBoxClassName,
            "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          )}
          {...described}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

      if (!input.prefix && !input.suffix) return field

      return (
        <div className="flex items-center gap-3">
          {input.prefix ? (
            <span className="shrink-0 text-support text-soft">
              {input.prefix}
            </span>
          ) : null}
          {field}
          {input.suffix ? (
            <span className="shrink-0 text-support text-soft">
              {input.suffix}
            </span>
          ) : null}
        </div>
      )
    }

    case "date":
    case "datetime":
      return (
        <input
          id={question.id}
          type={input.kind === "date" ? "date" : "datetime-local"}
          className={fieldBoxClassName}
          {...described}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "textarea":
      return (
        <textarea
          id={question.id}
          rows={4}
          placeholder={input.placeholder}
          className={cn(fieldBoxClassName, "py-3")}
          {...described}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "select":
      return (
        <select
          id={question.id}
          className={cn(fieldBoxClassName, "cursor-pointer")}
          {...described}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{formRuntimeCopy.selectPlaceholder}</option>
          {input.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )

    case "radio": {
      const mode = input.comment ?? "none"
      const commented = mode !== "none"
      const answer = asObject(value)
      const chosen = commented ? answer.choice : value

      return (
        <div className="flex flex-col gap-4">
          <div role="radiogroup" {...described} className="flex flex-col">
            {input.options.map((option) => (
              <Radio
                key={option.value}
                name={question.id}
                value={option.value}
                label={option.label}
                checked={chosen === option.value}
                onChange={() =>
                  onChange(
                    commented
                      ? { ...answer, choice: option.value }
                      : option.value,
                  )
                }
              />
            ))}
          </div>
          <CommentField
            id={`${question.id}-comment`}
            mode={mode}
            answer={answer}
            onChange={onChange}
            newDesign
          />
        </div>
      )
    }

    case "checkbox": {
      const mode = input.comment ?? "none"
      const commented = mode !== "none"
      const answer = asObject(value)
      const selected = asList(commented ? answer.choices : value)
      const choose = (choices: string[]) =>
        onChange(commented ? { ...answer, choices } : choices)

      return (
        <div className="flex flex-col gap-4">
          <div role="group" {...described} className="flex flex-col">
            {input.options.map((option) => {
              const checked = selected.includes(option.value)

              return (
                <Box
                  key={option.value}
                  label={option.label}
                  checked={checked}
                  onChange={() => {
                    if (checked) {
                      choose(selected.filter((item) => item !== option.value))
                    } else if (option.value === input.exclusive) {
                      choose([option.value])
                    } else {
                      choose([
                        ...selected.filter((item) => item !== input.exclusive),
                        option.value,
                      ])
                    }
                  }}
                />
              )
            })}
          </div>
          <CommentField
            id={`${question.id}-comment`}
            mode={mode}
            answer={answer}
            onChange={onChange}
            newDesign
          />
        </div>
      )
    }

    case "chips":
      return (
        <ChipSelect
          id={question.id}
          labelledBy={labelledBy}
          describedBy={describedBy}
          options={input.options}
          value={asList(value)}
          onChange={onChange}
          allowOther={input.allowOther}
          otherPlaceholder={input.otherPlaceholder}
          newDesign
        />
      )

    case "boolean":
      // The box draws its prompt beside it and its error under it, so the
      // error is tied to it the same way as on every other checkbox.
      return (
        <Checkbox
          id={question.id}
          label={question.prompt}
          error={error}
          aria-describedby={describedBy}
          checked={value === true}
          onCheckedChange={(checked) => onChange(checked === true)}
        />
      )

    case "likert": {
      const answer = asObject(value) as Partial<LikertAnswer>

      return (
        <div className="flex flex-col gap-6">
          <Scale
            name={question.id}
            labelledBy={labelledBy}
            describedBy={describedBy}
            error={error}
            points={LIKERT_CHOICES.map((choice, index) => ({
              value: choice,
              checked: answer.choice === choice,
              onChange: () => onChange({ ...answer, choice }),
              label: <span>{likertCopy.choices[choice]}</span>,
              shortcut: String(index + 1),
            }))}
          />
          <CommentField
            id={`${question.id}-comment`}
            mode={input.comment ?? "optional"}
            answer={answer}
            onChange={onChange}
            newDesign
          />
        </div>
      )
    }

    case "rating": {
      const answer = asObject(value) as Partial<RatingAnswer>
      const lowest = RATING_SCORES[0]
      const highest = RATING_SCORES[RATING_SCORES.length - 1]

      return (
        <div className="flex flex-col gap-6">
          <Scale
            name={question.id}
            labelledBy={labelledBy}
            describedBy={describedBy}
            error={error}
            points={RATING_SCORES.map((score) => ({
              value: String(score),
              checked: answer.score === score,
              onChange: () => onChange({ ...answer, score }),
              label: (
                <>
                  <span className="font-bold">{score}</span>
                  {score === lowest ? <span>{ratingCopy.lowest}</span> : null}
                  {score === highest ? (
                    <span>{ratingCopy.highest}</span>
                  ) : null}
                </>
              ),
            }))}
          />
          <CommentField
            id={`${question.id}-comment`}
            mode={input.comment ?? "optional"}
            answer={answer}
            onChange={onChange}
            newDesign
          />
        </div>
      )
    }

    case "year": {
      const answer = asObject(value) as Partial<YearAnswer>
      const optedOut = "none" in answer && answer.none === true
      const year = "year" in answer ? answer.year : undefined
      const yearId = `${question.id}-year`

      return (
        <div role="group" {...described} className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <label htmlFor={yearId} className={fieldLabelClassName}>
              {yearCopy.year}
            </label>
            <select
              id={yearId}
              disabled={optedOut}
              aria-invalid={optedOut ? undefined : invalid}
              className={cn(fieldBoxClassName, "cursor-pointer")}
              value={year === undefined ? "" : String(year)}
              onChange={(event) =>
                onChange(
                  event.target.value === ""
                    ? undefined
                    : { year: Number(event.target.value) },
                )
              }
            >
              <option value="">{formRuntimeCopy.selectPlaceholder}</option>
              {yearsBackFromNow().map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          {input.optOut ? (
            <Box
              label={input.optOut.label}
              checked={optedOut}
              onChange={(event) =>
                onChange(event.target.checked ? { none: true } : undefined)
              }
            />
          ) : null}
        </div>
      )
    }
  }
}
