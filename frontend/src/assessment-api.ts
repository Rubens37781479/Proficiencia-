export interface Question {
  id: string
  prompt: string
  category?: string | null
  choices?: string[] | null
}

export interface Questionnaire {
  version: string
  form?: string | null
  choices: string[]
  questions: Question[]
}

export interface Dimension {
  id: string
  label: string
  answered: number
  score: number | null
}

export interface Recommendation {
  id: string
  rank: number
  band?: string
  score: number
  direct_score: number
  profile_score: number
  answered: number
  dimensions: string[]
  evidence: (Question & { value: number })[]
}

export interface GeneralResult {
  exploration?: { id: string; score: number; band: string }[]
  unknown?: number
  version: string
  scoring_version: string
  threshold: number
  answered: number
  total: number
  dimensions: Dimension[]
  recommendations: Recommendation[]
  insufficient: string[]
  academic?: AcademicReport | null
}

export type StudyArea = {
  id: string; label: string; priority: number | null; relative_weight: number | null; classification: string
}
export type AcademicArea = StudyArea & {
  answered: number; correct: number; total: number; score: number | null; strengths: string[]; topics: string[]
}
export type AcademicReport = {
  version: string; ipu: number | null; answered: number; total: number; status: 'complete' | 'partial' | 'insufficient'
  areas: AcademicArea[]; declared: string | null; habits: string[]
  feedback: { id: string; area: string; topic: string; skill: string; difficulty: string; source: string
    prompt: string; expected: string; explanation: string; correct: boolean; answered: boolean }[]
}

export interface SupplementResult {
  version: string
  area: string
  specialties: { id: string; label: string; score: number }[]
}

export interface AreaMetadata {
  specialties: string[]
  skills: string[]
  dimensions: string[]
}

export type Answers = Partial<Record<string, number>>

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isQuestion(value: unknown): value is Question {
  return isRecord(value) && typeof value.id === 'string' && typeof value.prompt === 'string'
    && (value.choices == null || (isTextList(value.choices) && value.choices.length >= 2 && value.choices.length <= 6))
}

function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function validAnswer(value: unknown, choices = 5): value is number {
  return isCount(value) && value < choices
}

function isQuestionnaire(value: unknown): value is Questionnaire {
  return isRecord(value) && typeof value.version === 'string' && isTextList(value.choices)
    && (value.form == null || typeof value.form === 'string')
    && (value.version !== 'geral-5' || typeof value.form === 'string')
    && (value.choices.length === 5 || value.choices.length === 6) && Array.isArray(value.questions) && value.questions.every(isQuestion)
}

export function isStudyArea(value: unknown): value is StudyArea {
  return isRecord(value) && typeof value.id === 'string' && typeof value.label === 'string'
    && typeof value.classification === 'string' && (value.priority === null || isScore(value.priority))
    && (value.relative_weight === null || (isScore(value.relative_weight) && value.relative_weight <= 1))
}

function isAcademicReport(value: unknown): value is AcademicReport {
  return isRecord(value) && typeof value.version === 'string' && (value.ipu === null || isScore(value.ipu))
    && isCount(value.answered) && isCount(value.total) && ['complete', 'partial', 'insufficient'].includes(String(value.status))
    && (value.declared === null || typeof value.declared === 'string') && isTextList(value.habits)
    && Array.isArray(value.areas) && value.areas.length === 5 && value.areas.every((area: unknown) =>
      isRecord(area) && isCount(area.answered) && isCount(area.total) && isCount(area.correct)
      && (area.score === null || isScore(area.score)) && isTextList(area.strengths) && isTextList(area.topics) && isStudyArea(area))
    && Array.isArray(value.feedback) && value.feedback.every((item: unknown) =>
      isRecord(item) && ['id', 'area', 'topic', 'skill', 'difficulty', 'source', 'prompt', 'expected', 'explanation']
        .every((key) => typeof item[key] === 'string') && typeof item.correct === 'boolean' && typeof item.answered === 'boolean')
}

export function isGeneralResult(value: unknown): value is GeneralResult {
  return isRecord(value) && typeof value.version === 'string' && typeof value.scoring_version === 'string'
    && isScore(value.threshold) && isCount(value.answered) && isCount(value.total) && value.answered <= value.total
    && isTextList(value.insufficient)
    && (value.academic == null ? value.version !== 'geral-5' : isAcademicReport(value.academic))
    && (value.unknown === undefined || isCount(value.unknown))
    && (value.exploration === undefined || (Array.isArray(value.exploration) && value.exploration.every((area: unknown) =>
      isRecord(area) && typeof area.id === 'string' && typeof area.band === 'string' && isScore(area.score))))
    && Array.isArray(value.dimensions) && value.dimensions.every((item: unknown) =>
      isRecord(item) && typeof item.id === 'string' && typeof item.label === 'string'
      && isCount(item.answered) && (item.score === null || isScore(item.score)))
    && Array.isArray(value.recommendations) && value.recommendations.every((item: unknown) =>
      isRecord(item) && typeof item.id === 'string' && isCount(item.rank) && item.rank > 0
      && isScore(item.score) && isScore(item.direct_score) && isScore(item.profile_score)
      && isCount(item.answered) && isTextList(item.dimensions) && Array.isArray(item.evidence)
      && item.evidence.every((answer: unknown) => isRecord(answer) && validAnswer(answer.value) && isQuestion(answer)))
}

export function isSupplementResult(value: unknown): value is SupplementResult {
  return isRecord(value) && typeof value.version === 'string' && typeof value.area === 'string'
    && Array.isArray(value.specialties) && value.specialties.every((item: unknown) =>
      isRecord(item) && typeof item.id === 'string' && typeof item.label === 'string' && isScore(item.score))
}

function isAreaCatalog(value: unknown): value is Record<string, AreaMetadata> {
  return isRecord(value) && Object.values(value).every((item) =>
    isRecord(item) && isTextList(item.specialties) && isTextList(item.skills) && isTextList(item.dimensions))
}

export function assessmentProgress(survey: Questionnaire, answers: Answers): number {
  return survey.questions.filter(({ id, choices }) => validAnswer(answers[id], (choices ?? survey.choices).length)).length
}

export function createSubmission(survey: Questionnaire, answers: Answers) {
  return {
    version: survey.version,
    ...(survey.form ? { form: survey.form } : {}),
    answers: survey.questions.flatMap(({ id, choices }) => {
      const value = answers[id]
      if (value === undefined) return []
      if (!validAnswer(value, (choices ?? survey.choices).length)) throw new Error('A avaliação contém uma resposta inválida.')
      return [{ id, value }]
    }),
  }
}

async function request<T>(
  path: string, fetcher: typeof fetch, validate: (body: unknown) => body is T, init?: RequestInit,
): Promise<T> {
  const response = await fetcher('/api' + path, init)
  if (!response.ok) {
    const error: unknown = await response.json().catch(() => null)
    throw new Error(isRecord(error) && typeof error.detail === 'string' ? error.detail
      : 'A API não conseguiu processar o pedido. Tente novamente.')
  }
  const body: unknown = response.headers.get('content-type')?.includes('application/json')
    ? await response.json().catch(() => null) : null
  if (!validate(body)) throw new Error('A API retornou dados incompatíveis com a avaliação.')
  return body
}

export function assessmentApi(fetcher: typeof fetch) {
  function submit<T>(
    path: string, survey: Questionnaire, answers: Answers, signal: AbortSignal,
    validate: (body: unknown) => body is T,
  ) {
    return request(path, fetcher, validate, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createSubmission(survey, answers)),
      signal,
    })
  }

  function areaPath(area: string) {
    return '/areas/' + encodeURIComponent(area)
  }

  return {
    questionnaire: (area: string | undefined, signal: AbortSignal, mode?: "breve" | "foco", draft?: { version: string; form?: string }) => {
      const query = area ? (mode ? '?mode=' + mode : '') : '?' + new URLSearchParams(draft ?? { version: 'geral-5' })
      return request((area ? areaPath(area) : '') + '/questionnaire' + query, fetcher, isQuestionnaire, { signal })
    },
    general: (survey: Questionnaire, answers: Answers, signal: AbortSignal) => (
      submit('/evaluations', survey, answers, signal, (body): body is GeneralResult =>
        isGeneralResult(body) && body.version === survey.version && body.total === survey.questions.length)
    ),
    supplement: (area: string, survey: Questionnaire, answers: Answers, signal: AbortSignal) => (
      submit(areaPath(area) + '/evaluations', survey, answers, signal, (body): body is SupplementResult =>
        isSupplementResult(body) && body.version === survey.version && body.area === area)
    ),
    areas: (signal: AbortSignal) => request('/areas', fetcher, isAreaCatalog, { signal }),
  }
}

export const api = assessmentApi((input, init) => fetch(input, init))
