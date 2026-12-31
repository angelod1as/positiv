import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { TextArea } from "~/components/ui/textarea"
import { ChipSelect } from "~/components/forms/base/chip-select"
import { Radio } from "~/components/forms/base/radio"
import { Select } from "~/components/forms/base/select"
import {
  formRuntimeCopy,
  likertCopy,
  ratingCopy,
  yearCopy,
} from "~/copy/forms"
import { CommentField } from "./comment-field"
import { renderNewDesignQuestion } from "./new-design-render-question"
import { LIKERT_CHOICES, type LikertAnswer } from "./likert"
import { RATING_SCORES, type RatingAnswer } from "./rating"
import { FIRST_YEAR, type YearAnswer } from "./year"
import type { RenderQuestion } from "./presentations/presentation.types"

const asText = (value: unknown) => (typeof value === "string" ? value : "")

const asList = (value: unknown) =>
  Array.isArray(value) ? (value as string[]) : []

// The 44px row a finger needs, kept for the pointer that needs it. With a mouse
// the same row is dead space: three alternatives a thumb tall read as three
// separate questions.
const choiceClassName =
  "flex items-start gap-2 py-0.5 cursor-pointer mb-0 pointer-coarse:min-h-11 pointer-coarse:py-2"

const asLikert = (value: unknown): Partial<LikertAnswer> =>
  typeof value === "object" && value !== null
    ? (value as Partial<LikertAnswer>)
    : {}

const asCommented = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const asRating = (value: unknown): Partial<RatingAnswer> =>
  asCommented(value) as Partial<RatingAnswer>

const asYear = (value: unknown): Partial<{ none: true; year: number }> =>
  typeof value === "object" && value !== null ? (value as YearAnswer) : {}

const yearsBackFromNow = () =>
  Array.from(
    { length: new Date().getFullYear() - FIRST_YEAR + 1 },
    (_, index) => new Date().getFullYear() - index,
  )

const affixClassName = "text-sm text-muted-foreground shrink-0"

/**
 * The built-in controls. A presentation of the new design asks for its own
 * with `newDesign`, and a caller's renderer that hands the rest on here keeps
 * that, so every form follows the key without knowing about it.
 */
export const renderQuestion: RenderQuestion = (args) =>
  args.newDesign ? renderNewDesignQuestion(args) : renderTodaysQuestion(args)

const renderTodaysQuestion: RenderQuestion = ({
  question,
  value,
  onChange,
  labelledBy,
}) => {
  const { input } = question
  const shared = { id: question.id, "aria-labelledby": labelledBy }

  switch (input.kind) {
    case "text":
      return (
        <Input
          {...shared}
          type="text"
          placeholder={input.placeholder}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "email":
      return (
        <Input
          {...shared}
          type="email"
          autoComplete="email"
          placeholder={input.placeholder}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "password":
      return (
        <Input
          {...shared}
          type="password"
          autoComplete={input.autoComplete}
          placeholder={input.placeholder}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "textnumber": {
      const field = (
        <Input
          {...shared}
          type="number"
          className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          placeholder={input.placeholder}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

      if (!input.prefix && !input.suffix) return field

      return (
        <div className="flex items-center gap-2">
          {input.prefix ? (
            <span className={affixClassName}>{input.prefix}</span>
          ) : null}
          {field}
          {input.suffix ? (
            <span className={affixClassName}>{input.suffix}</span>
          ) : null}
        </div>
      )
    }

    case "date":
      return (
        <Input
          {...shared}
          type="date"
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "datetime":
      return (
        <Input
          {...shared}
          type="datetime-local"
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "textarea":
      return (
        <TextArea
          {...shared}
          placeholder={input.placeholder}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case "select":
      return (
        <Select
          {...shared}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{formRuntimeCopy.selectPlaceholder}</option>
          {input.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )

    case "radio": {
      const commented = (input.comment ?? "none") !== "none"
      const answer = asCommented(value)
      const chosen = commented ? answer.choice : value

      const group = (
        <div
          role="radiogroup"
          aria-labelledby={labelledBy}
          className="flex flex-col gap-0.5 pointer-coarse:gap-2"
        >
          {input.options.map((option) => (
            <Label key={option.value} className={choiceClassName}>
              <Radio
                name={question.id}
                value={option.value}
                checked={chosen === option.value}
                onChange={() =>
                  onChange(
                    commented
                      ? { ...answer, choice: option.value }
                      : option.value,
                  )
                }
              />
              <span>{option.label}</span>
            </Label>
          ))}
        </div>
      )

      if (!commented) return group

      return (
        <div className="flex flex-col gap-4">
          {group}
          <CommentField
            id={`${question.id}-comment`}
            mode={input.comment ?? "none"}
            answer={answer}
            onChange={onChange}
          />
        </div>
      )
    }

    case "checkbox": {
      const commented = (input.comment ?? "none") !== "none"
      const answer = asCommented(value)
      const selected = asList(commented ? answer.choices : value)
      const choose = (choices: string[]) =>
        onChange(commented ? { ...answer, choices } : choices)

      const group = (
        <div
          role="group"
          aria-labelledby={labelledBy}
          className="flex flex-col gap-0.5 pointer-coarse:gap-2"
        >
          {input.options.map((option) => {
            const checked = selected.includes(option.value)

            return (
              <Label key={option.value} className={choiceClassName}>
                <Checkbox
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
                <span>{option.label}</span>
              </Label>
            )
          })}
        </div>
      )

      if (!commented) return group

      return (
        <div className="flex flex-col gap-4">
          {group}
          <CommentField
            id={`${question.id}-comment`}
            mode={input.comment ?? "none"}
            answer={answer}
            onChange={onChange}
          />
        </div>
      )
    }

    case "chips":
      return (
        <ChipSelect
          id={question.id}
          labelledBy={labelledBy}
          options={input.options}
          value={asList(value)}
          onChange={onChange}
          allowOther={input.allowOther}
          otherPlaceholder={input.otherPlaceholder}
        />
      )

    case "boolean":
      return (
        <Label className={choiceClassName}>
          <Checkbox
            id={question.id}
            checked={value === true}
            onChange={(event) => onChange(event.target.checked)}
          />
          <span>{question.prompt}</span>
        </Label>
      )

    case "likert": {
      const answer = asLikert(value)
      const commentId = `${question.id}-comment`

      return (
        <div className="flex flex-col gap-4">
          {/* A horizontal scale: five equal columns, the line running from the
              first point's centre to the last one's (10% to 90%) behind the
              circles, each label under its point. */}
          <div
            role="radiogroup"
            aria-labelledby={labelledBy}
            className="relative grid grid-cols-5"
          >
            <div
              aria-hidden="true"
              className="absolute top-3 right-[10%] left-[10%] h-px bg-muted-foreground/40"
            />
            {LIKERT_CHOICES.map((choice, index) => (
              <Label
                key={choice}
                className="relative mb-0 flex cursor-pointer flex-col items-center gap-2 px-0.5 text-center text-[11px] leading-tight wrap-normal sm:text-sm"
              >
                <Radio
                  className="mt-0 size-6 bg-background"
                  name={question.id}
                  value={choice}
                  checked={answer.choice === choice}
                  aria-keyshortcuts={String(index + 1)}
                  onChange={() => onChange({ ...answer, choice })}
                />
                <span>{likertCopy.choices[choice]}</span>
                {/* The key that picks it, for whoever has a keyboard; the
                    radio announces it through aria-keyshortcuts. */}
                <kbd
                  aria-hidden="true"
                  className="hidden min-w-5 rounded border border-muted-foreground/40 px-1 font-mono text-xs text-muted-foreground pointer-fine:inline-block"
                >
                  {index + 1}
                </kbd>
              </Label>
            ))}
          </div>

          <CommentField
            id={commentId}
            mode={input.comment ?? "optional"}
            answer={answer}
            onChange={onChange}
          />
        </div>
      )
    }

    case "rating": {
      const answer = asRating(value)

      return (
        <div className="flex flex-col gap-4">
          {/* The Likert's horizontal scale, numbered, the two ends named. */}
          <div
            role="radiogroup"
            aria-labelledby={labelledBy}
            className="relative grid grid-cols-5"
          >
            <div
              aria-hidden="true"
              className="absolute top-3 right-[10%] left-[10%] h-px bg-muted-foreground/40"
            />
            {RATING_SCORES.map((score) => (
              <Label
                key={score}
                className="relative mb-0 flex cursor-pointer flex-col items-center gap-2 px-0.5 text-center text-[11px] leading-tight wrap-normal sm:text-sm"
              >
                <Radio
                  className="mt-0 size-6 bg-background"
                  name={question.id}
                  value={String(score)}
                  checked={answer.score === score}
                  onChange={() => onChange({ ...answer, score })}
                />
                <span className="font-medium">{score}</span>
                {score === RATING_SCORES[0] ? (
                  <span>{ratingCopy.lowest}</span>
                ) : null}
                {score === RATING_SCORES[RATING_SCORES.length - 1] ? (
                  <span>{ratingCopy.highest}</span>
                ) : null}
              </Label>
            ))}
          </div>

          <CommentField
            id={`${question.id}-comment`}
            mode={input.comment ?? "optional"}
            answer={answer}
            onChange={onChange}
          />
        </div>
      )
    }

    case "year": {
      const answer = asYear(value)
      const optedOut = answer.none === true
      const yearId = `${question.id}-year`

      return (
        <div
          role="group"
          aria-labelledby={labelledBy}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor={yearId} className="mb-0 text-muted-foreground">
              {yearCopy.year}
            </Label>
            <Select
              id={yearId}
              disabled={optedOut}
              value={answer.year === undefined ? "" : String(answer.year)}
              onChange={(event) =>
                onChange(
                  event.target.value === ""
                    ? undefined
                    : { year: Number(event.target.value) },
                )
              }
            >
              <option value="">{formRuntimeCopy.selectPlaceholder}</option>
              {yearsBackFromNow().map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </Select>
          </div>

          {input.optOut ? (
            <Label className={choiceClassName}>
              <Checkbox
                checked={optedOut}
                onChange={(event) =>
                  onChange(event.target.checked ? { none: true } : undefined)
                }
              />
              <span>{input.optOut.label}</span>
            </Label>
          ) : null}
        </div>
      )
    }
  }
}
