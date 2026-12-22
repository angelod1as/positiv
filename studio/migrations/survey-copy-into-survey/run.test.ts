import { describe, expect, it, vi } from "vitest"

import { run, type Store } from "./run"

const intro = [
  {
    _type: "block",
    _key: "b0",
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: "s", text: "Suas respostas ajudam.", marks: [] }],
  },
]

const texts = {
  groupNotice: "Não saia do grupo.",
  unavailable: "Indisponível.",
  surveyChanged: "Mudou.",
  notFound: "Não encontrada.",
  notOpen: "Não aberta.",
  closed: "Encerrada.",
  notAttended: "Não foi.",
  answered: "Respondida.",
  sent: "Enviada.",
}

const oldCopy = { _id: "systemCopyPostEventSurvey", ...texts, intro }
const survey = { _id: "postEventSurvey", questions: [{ _key: "q" }] }

function fakeStore(
  documents: Record<string, Record<string, unknown> | null>,
): Store & { apply: ReturnType<typeof vi.fn> } {
  return {
    read: vi.fn(async (id: string) => documents[id] ?? null),
    apply: vi.fn(async () => {}),
  }
}

describe("run", () => {
  it.each([
    ["no arguments", []],
    ["a flag without a value", ["--dataset"]],
    ["only --no-dry-run", ["--no-dry-run"]],
  ])("refuses %s, before connecting to any dataset", async (_, args) => {
    const connect = vi.fn(() => fakeStore({}))

    await expect(run(args, connect)).rejects.toThrow(/--dataset/)
    expect(connect).not.toHaveBeenCalled()
  })

  it("moves the texts into the survey, the introduction into its opening, and deletes the old document", async () => {
    const store = fakeStore({
      systemCopyPostEventSurvey: oldCopy,
      postEventSurvey: survey,
    })

    const result = await run(["--dataset", "production", "--no-dry-run"], () => store)

    expect(result.plan).toEqual({
      patches: [
        { id: "postEventSurvey", set: { ...texts, opening: { body: intro } } },
      ],
      creates: [],
      deletes: ["systemCopyPostEventSurvey"],
    })
    expect(store.apply).toHaveBeenCalledWith(result.plan)
  })

  it("writes nothing on a dry run", async () => {
    const store = fakeStore({
      systemCopyPostEventSurvey: oldCopy,
      postEventSurvey: survey,
    })

    const result = await run(["--dataset", "development"], () => store)

    expect(result.dryRun).toBe(true)
    expect(result.plan.deletes).toEqual(["systemCopyPostEventSurvey"])
    expect(store.apply).not.toHaveBeenCalled()
  })

  it("keeps what the survey already has, the opening included", async () => {
    const opening = { title: "Feedback", body: intro }
    const store = fakeStore({
      systemCopyPostEventSurvey: oldCopy,
      postEventSurvey: { ...survey, groupNotice: "Já escrito.", opening },
    })

    const { plan } = await run(["--dataset", "development"], () => store)

    const { groupNotice: _kept, ...rest } = texts
    expect(plan.patches).toEqual([{ id: "postEventSurvey", set: rest }])
  })

  it("moves an unpublished edit into the survey's draft, and deletes both old documents", async () => {
    const store = fakeStore({
      systemCopyPostEventSurvey: oldCopy,
      "drafts.systemCopyPostEventSurvey": { ...oldCopy, sent: "Enviada!" },
      postEventSurvey: survey,
      "drafts.postEventSurvey": survey,
    })

    const { plan } = await run(["--dataset", "development"], () => store)

    expect(plan.patches).toEqual([
      { id: "postEventSurvey", set: { ...texts, opening: { body: intro } } },
      {
        id: "drafts.postEventSurvey",
        set: { ...texts, sent: "Enviada!", opening: { body: intro } },
      },
    ])
    expect(plan.deletes).toEqual([
      "systemCopyPostEventSurvey",
      "drafts.systemCopyPostEventSurvey",
    ])
  })

  it("never publishes an unpublished edit: an old draft alone goes only to the survey's draft", async () => {
    const store = fakeStore({
      "drafts.systemCopyPostEventSurvey": { ...oldCopy, sent: "Enviada!" },
      postEventSurvey: survey,
      "drafts.postEventSurvey": survey,
    })

    const { plan } = await run(["--dataset", "development"], () => store)

    expect(plan.patches).toEqual([
      {
        id: "drafts.postEventSurvey",
        set: { ...texts, sent: "Enviada!", opening: { body: intro } },
      },
    ])
    expect(plan.deletes).toEqual(["drafts.systemCopyPostEventSurvey"])
  })

  it("keeps an unpublished edit when the survey has no draft, by starting one", async () => {
    const store = fakeStore({
      systemCopyPostEventSurvey: oldCopy,
      "drafts.systemCopyPostEventSurvey": { ...oldCopy, sent: "Enviada!" },
      postEventSurvey: { ...survey, _rev: "r1", _updatedAt: "2026-12-01" },
    })

    const { plan } = await run(["--dataset", "development"], () => store)

    expect(plan.patches).toEqual([
      { id: "postEventSurvey", set: { ...texts, opening: { body: intro } } },
    ])
    expect(plan.creates).toEqual([
      {
        ...survey,
        _id: "drafts.postEventSurvey",
        ...texts,
        sent: "Enviada!",
        opening: { body: intro },
      },
    ])
    expect(plan.deletes).toEqual([
      "systemCopyPostEventSurvey",
      "drafts.systemCopyPostEventSurvey",
    ])
  })

  it("does nothing once the old document is gone, so a second run changes nothing", async () => {
    const store = fakeStore({ postEventSurvey: { ...survey, ...texts } })

    const result = await run(["--dataset", "production", "--no-dry-run"], () => store)

    expect(result.plan).toEqual({ patches: [], creates: [], deletes: [] })
    expect(store.apply).not.toHaveBeenCalled()
  })

  it("refuses to delete the texts while there is no published survey to hold them", async () => {
    const store = fakeStore({ systemCopyPostEventSurvey: oldCopy })

    await expect(
      run(["--dataset", "development", "--no-dry-run"], () => store),
    ).rejects.toThrow(/Pesquisa pós-festa/)
    expect(store.apply).not.toHaveBeenCalled()
  })
})
