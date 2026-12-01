import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Check } from 'lucide-react'
import { AnimatePresence, domAnimation, LazyMotion, useReducedMotion } from 'motion/react'
import { api, assessmentProgress, type Answers, type GeneralResult, type Questionnaire, type SupplementResult } from './assessment-api'
import { AnimatedButton, AnimatedProgressBar, GlassCard, PageTransition } from './visuals'

type AssessmentProps = {
  area?: { id: string; name: string }
  name: string
  mode?: "breve" | "foco"
  onGeneral: (result: GeneralResult, choices: string[]) => void
  onSupplement: (result: SupplementResult) => void
  onProgress: (progress?: { answered: number; total: number }) => void
}

function focusQuestion(heading: HTMLHeadingElement | null) {
  heading?.focus()
}

export function Assessment({ area, name, mode, onGeneral, onSupplement, onProgress }: AssessmentProps) {
  const [survey, setSurvey] = useState<Questionnaire>()
  const [answers, setAnswers] = useState<Answers>({})
  const [step, setStep] = useState(0)
  const [review, setReview] = useState(false)
  const [midpointBreak, setMidpointBreak] = useState<"pending" | "completed">()
  const [direction, setDirection] = useState(1)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef<AbortController | null>(null)
  const reducedMotion = useReducedMotion() === true
  const areaId = area?.id
  const key = 'proficiencia:rascunho:' + (areaId ?? 'geral')
  const answered = survey ? assessmentProgress(survey, answers) : 0
  const total = survey?.questions.length ?? 0

  useEffect(() => {
    onProgress(total ? { answered, total } : undefined)
  }, [answered, total, onProgress])

  useEffect(() => () => onProgress(undefined), [onProgress])

  useEffect(() => {
    const controller = new AbortController()
    api.questionnaire(areaId, controller.signal, mode).then((data) => {
      if (controller.signal.aborted) return
      if (!data.questions.length || !data.choices.length
          || new Set(data.questions.map(({ id }) => id)).size !== data.questions.length) {
        setLoadError('Este questionário está indisponível.')
        return
      }
      try {
        const raw = sessionStorage.getItem(key)
        if (raw) {
          const draft = JSON.parse(raw)
          if (draft.version === data.version && draft.answers && Number.isInteger(draft.step)
              && draft.step >= 0 && draft.step < data.questions.length) {
            setAnswers(Object.fromEntries(data.questions.flatMap(({ id }) => {
              const value = draft.answers[id]
              return Number.isInteger(value) && value >= 0 && value < data.choices.length ? [[id, value]] : []
            })))
            setStep(draft.step)
            if (draft.midpointBreak === "pending" || draft.midpointBreak === "completed") {
              setMidpointBreak(draft.midpointBreak)
            }
          }
        }
      } catch { /* Storage may be unavailable. */ }
      setSurvey(data)
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError('Não foi possível carregar as perguntas. Verifique se a API está em execução e tente novamente.')
    })
    return () => controller.abort()
  }, [areaId, key, loadAttempt, mode])

  useEffect(() => {
    if (!survey) return
    try { sessionStorage.setItem(key, JSON.stringify({ version: survey.version, step, answers, midpointBreak })) } catch { /* Optional draft. */ }
  }, [survey, key, step, answers, midpointBreak])

  function clearDraft() {
    try { sessionStorage.removeItem(key) } catch { /* Optional draft. */ }
  }

  useEffect(() => () => inFlight.current?.abort(), [])

  if (!survey) return <GlassCard className="flow-panel">
    <h1>{area ? 'Aprofundamento em ' + area.name : 'Avaliação geral'}</h1>
    {loadError ? <>
      <p role="alert">{loadError}</p>
      <AnimatedButton type="button" className="primary" onClick={() => {
        setLoadError('')
        setLoadAttempt((previous) => previous + 1)
      }}>Tentar novamente</AnimatedButton>
    </> : <p role="status">Carregando perguntas…</p>}
  </GlassCard>

  const currentSurvey = survey
  const question = currentSurvey.questions[step]
  const last = step === currentSurvey.questions.length - 1

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (answers[question.id] === undefined || inFlight.current) return
    if (!last) {
      setDirection(1)
      setStep(step + 1)
      if (question.category && !midpointBreak && step + 1 === Math.ceil(currentSurvey.questions.length / 2)
          && currentSurvey.questions.slice(0, step + 1).every(({ id }) => answers[id] !== undefined)) {
        setMidpointBreak("pending")
      }
      return
    }
    if (answered !== currentSurvey.questions.length) return

    const controller = new AbortController()
    inFlight.current = controller
    setSubmitting(true)
    setSubmitError('')
    try {
      if (areaId) {
        const result = await api.supplement(areaId, currentSurvey, answers, controller.signal)
        if (!controller.signal.aborted) { clearDraft(); onSupplement(result) }
      } else {
        const result = await api.general(currentSurvey, answers, controller.signal)
        if (!controller.signal.aborted) { clearDraft(); onGeneral(result, currentSurvey.choices) }
      }
    } catch (error) {
      if (controller.signal.aborted) return
      inFlight.current = null
      setSubmitting(false)
      setSubmitError(
        error instanceof TypeError ? 'Falha de comunicação com a API. Suas respostas foram mantidas. Tente novamente.'
          : error instanceof Error ? error.message : 'Não foi possível finalizar. Tente novamente.',
      )
    }
  }

  if (midpointBreak === "pending") return <GlassCard className="flow-panel">
    <h1>Uma pausa na metade da avaliação</h1>
    <p className="question-help">A próxima etapa é {question.category}. Faltam {currentSurvey.questions.length - answered} perguntas.</p>
    <AnimatedButton className="primary" onClick={() => setMidpointBreak("completed")}>Continuar avaliação</AnimatedButton>
  </GlassCard>

  if (review) return <GlassCard className="flow-panel">
    <h1>Revisar respostas</h1>
    <ol className="review-list">{currentSurvey.questions.map(({ id, prompt }, index) =>
      <li key={id}><button className="secondary" type="button" onClick={() => {
        setStep(index)
        setReview(false)
      }}>{prompt} · {answers[id] === undefined ? 'Sem resposta' : currentSurvey.choices[answers[id]]}</button></li>)}</ol>
    <AnimatedButton className="primary" onClick={() => setReview(false)}>Voltar à avaliação</AnimatedButton>
  </GlassCard>

  return <GlassCard className="flow-panel" aria-label={area ? 'Aprofundamento em ' + area.name : 'Questionário de interesses'}>
    {area && <p className="question-help">Aprofundamento em {area.name}</p>}
    <p className="progress-label">Pergunta {step + 1} de {currentSurvey.questions.length}</p>
    {question.category && <p className="question-help">{question.category} · {currentSurvey.questions.length - answered} restantes</p>}
    <AnimatedProgressBar answered={answered} total={currentSurvey.questions.length} />
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence initial={false} mode="wait" custom={direction}>
        <PageTransition key={question.id} reducedMotion={reducedMotion} direction={direction}>
          <form onSubmit={next}>
            <h1 id="question-title" ref={focusQuestion} tabIndex={-1}>{question.prompt}</h1>
            <p className="question-help" id="question-help">Quanto essa atividade te interessa{name ? ', ' + name : ''}?</p>
            <fieldset disabled={submitting} aria-labelledby="question-title" aria-describedby="question-help">
              {currentSurvey.choices.map((choice, value) => <label className="answer" key={choice}>
                <input type="radio" name={question.id} checked={answers[question.id] === value}
                  onChange={() => setAnswers((current) => ({ ...current, [question.id]: value }))} />
                <span>{choice}</span>
                <Check className="answer-check" size={18} aria-hidden="true" />
              </label>)}
            </fieldset>
            {last && answered < currentSurvey.questions.length && question.category &&
              <p className="question-help">Revise as respostas para preencher as perguntas restantes antes de finalizar.</p>}
            {submitError && <p className="assessment-error" role="alert">{submitError}</p>}
            {submitting && <p role="status">Calculando resultado…</p>}
            <div className="flow-actions">
              {question.category && <AnimatedButton className="secondary" disabled={submitting} type="button" onClick={() => setReview(true)}>Revisar respostas</AnimatedButton>}
              {step > 0 && <AnimatedButton className="secondary" type="button" disabled={submitting} onClick={() => {
                setSubmitError('')
                setDirection(-1)
                setStep(step - 1)
              }}>Voltar</AnimatedButton>}
              <AnimatedButton className="primary" type="submit" disabled={submitting || answers[question.id] === undefined || (last && answered !== currentSurvey.questions.length)}>
                {last ? 'Ver meu resultado' : 'Próxima pergunta'}
              </AnimatedButton>
            </div>
          </form>
        </PageTransition>
      </AnimatePresence>
    </LazyMotion>
  </GlassCard>
}
