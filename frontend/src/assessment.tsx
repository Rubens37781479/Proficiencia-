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
  still?: boolean
  onGeneral: (result: GeneralResult, choices: string[]) => void
  onSupplement: (result: SupplementResult) => void
  onProgress: (progress?: { answered: number; total: number }) => void
}
type Draft = { version?: string; form?: string; answers?: Answers; step?: number; midpointBreak?: 'pending' | 'completed' }
const DOUBLE_CLICK_MS = 400

function focusQuestion(heading: HTMLHeadingElement | null) {
  heading?.focus()
}

export function Assessment({ area, name, mode, still, onGeneral, onSupplement, onProgress }: AssessmentProps) {
  const [survey, setSurvey] = useState<Questionnaire>()
  const [answers, setAnswers] = useState<Answers>({})
  const [step, setStep] = useState(0)
  const [transitioning, setTransitioning] = useState(false)
  const [confirmed, setConfirmed] = useState<string>()
  const [midpointBreak, setMidpointBreak] = useState<"pending" | "completed">()
  const [direction, setDirection] = useState(1)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef<AbortController | null>(null)
  const locked = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const previousClick = useRef<{ question: string; value: number; at: number } | undefined>(undefined)
  const pointerChoice = useRef<number | undefined>(undefined)
  const systemReducedMotion = useReducedMotion()
  const reducedMotion = systemReducedMotion === true || !!still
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
    let draft: Draft | null = null
    try { draft = JSON.parse(sessionStorage.getItem(key) ?? 'null') } catch { /* Optional draft. */ }
    const saved = typeof draft?.version === 'string'
      ? { version: draft.version, ...(typeof draft.form === 'string' ? { form: draft.form } : {}) } : undefined
    api.questionnaire(areaId, controller.signal, mode, saved).then((data) => {
      if (controller.signal.aborted) return
      if (!data.questions.length || !data.choices.length
          || new Set(data.questions.map(({ id }) => id)).size !== data.questions.length) {
        setLoadError('Este questionário está indisponível.')
        return
      }
      try {
        if (draft) {
          if (draft.version === data.version && (draft.form ?? null) === (data.form ?? null) && draft.answers && typeof draft.step === 'number'
              && Number.isInteger(draft.step) && draft.step >= 0 && draft.step < data.questions.length) {
            setAnswers(Object.fromEntries(data.questions.flatMap(({ id, choices }) => {
              const value = draft.answers?.[id]
              return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < (choices ?? data.choices).length ? [[id, value]] : []
            })))
            setStep(draft.step)
            if (draft.midpointBreak === "pending" || draft.midpointBreak === "completed") {
              setMidpointBreak(draft.midpointBreak)
            }
          }
        }
      } catch { /* Storage may be unavailable. */ }
      setSurvey(data)
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error && /Versão do questionário indisponível/.test(error.message)
        ? 'A API conectada não oferece esta versão da avaliação. Inicie o backend atualizado e tente novamente.'
        : 'Não foi possível carregar as perguntas. Verifique se a API está em execução e tente novamente.')
    })
    return () => controller.abort()
  }, [areaId, key, loadAttempt, mode])

  useEffect(() => {
    if (!survey) return
    try { sessionStorage.setItem(key, JSON.stringify({ version: survey.version, form: survey.form ?? undefined, step, answers, midpointBreak })) } catch { /* Optional draft. */ }
  }, [survey, key, step, answers, midpointBreak])

  function clearDraft() {
    try { sessionStorage.removeItem(key) } catch { /* Optional draft. */ }
  }

  useEffect(() => () => {
    inFlight.current?.abort()
    window.clearTimeout(timer.current)
  }, [])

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

  function release() {
    locked.current = false
    setTransitioning(false)
    setConfirmed(undefined)
  }

  function advance(value: number | undefined) {
    if (value === undefined || locked.current || inFlight.current) return
    const selectedAnswers = { ...answers, [question.id]: value }
    if (last && assessmentProgress(currentSurvey, selectedAnswers) !== total) return
    locked.current = true
    previousClick.current = undefined
    setTransitioning(true)
    setConfirmed(question.id)
    setAnswers(selectedAnswers)
    setSubmitError('')
    const proceed = () => {
      if (last) {
        void submit(selectedAnswers)
        return
      }
      move(step + 1, 1)
      if (question.category && !midpointBreak && step + 1 === Math.ceil(currentSurvey.questions.length / 2)
          && currentSurvey.questions.slice(0, step + 1).every(({ id }) => selectedAnswers[id] !== undefined)) {
        setMidpointBreak("pending")
      }
    }
    if (reducedMotion) proceed()
    else timer.current = window.setTimeout(proceed, 90)
  }

  function move(to: number, direction: number) {
    previousClick.current = undefined
    pointerChoice.current = undefined
    locked.current = true
    setTransitioning(true)
    setDirection(direction)
    setStep(to)
    timer.current = window.setTimeout(release, reducedMotion ? 0 : 310)
  }

  function clickAnswer(value: number) {
    if (locked.current) return
    const at = performance.now()
    const previous = previousClick.current
    previousClick.current = { question: question.id, value, at }
    if (previous?.question === question.id && previous.value === value && at - previous.at <= DOUBLE_CLICK_MS) advance(value)
  }

  async function submit(selectedAnswers: Answers) {
    const controller = new AbortController()
    inFlight.current = controller
    setSubmitting(true)
    setSubmitError('')
    try {
      if (areaId) {
        const result = await api.supplement(areaId, currentSurvey, selectedAnswers, controller.signal)
        if (!controller.signal.aborted) { clearDraft(); onSupplement(result) }
      } else {
        const result = await api.general(currentSurvey, selectedAnswers, controller.signal)
        if (!controller.signal.aborted) { clearDraft(); onGeneral(result, currentSurvey.choices) }
      }
    } catch (error) {
      if (controller.signal.aborted) return
      inFlight.current = null
      setSubmitting(false)
      release()
      setSubmitError(
        error instanceof TypeError ? 'Falha de comunicação com a API. Suas respostas foram mantidas. Tente novamente.'
          : error instanceof Error ? error.message : 'Não foi possível finalizar. Tente novamente.',
      )
    }
  }

  if (midpointBreak === "pending") return <GlassCard className="flow-panel">
    <h1>Uma pausa na metade da avaliação</h1>
    <p className="question-help">A próxima etapa é {question.category}.</p>
    <AnimatedButton className="primary" disabled={transitioning} onClick={() => setMidpointBreak("completed")}>Continuar avaliação</AnimatedButton>
  </GlassCard>

  return <GlassCard className="flow-panel flow-assessment" data-still={reducedMotion} aria-label={area ? 'Aprofundamento em ' + area.name : 'Avaliação do Proficiência'}>
    <p className="progress-label">{question.category ?? (area ? 'Aprofundamento em ' + area.name : 'Interesses profissionais')}</p>
    <AnimatedProgressBar answered={answered} total={currentSurvey.questions.length} />
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence initial={false} mode="wait" custom={direction}>
        <PageTransition key={question.id} reducedMotion={reducedMotion} direction={direction}>
          <form onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); advance(answers[question.id]) }}>
            <div className="flow-question-heading">
            <h1 id="question-title" ref={focusQuestion} tabIndex={-1}>{question.prompt}</h1>
            <p className="question-help" id="question-help">{question.choices ? 'Selecione a alternativa que melhor responde.' :
              'Quanto essa atividade te interessa' + (name ? ', ' + name : '') + '?'}</p>
            </div>
            <fieldset disabled={transitioning} aria-labelledby="question-title" aria-describedby="question-help">
              {(question.choices ?? currentSurvey.choices).map((choice, value) => <label className="answer" key={choice}
                data-confirmed={confirmed === question.id && answers[question.id] === value}
                onPointerDown={(event) => {
                  if (event.isPrimary && event.button === 0 && !locked.current) pointerChoice.current = value
                }}
                onPointerCancel={() => { pointerChoice.current = undefined }}
                onClick={(event) => {
                  const pointer = event.nativeEvent as PointerEvent
                  if (pointerChoice.current === value && (event.detail > 0 || pointer.pointerType)) {
                    pointerChoice.current = undefined
                    clickAnswer(value)
                  }
                }}>
                <input type="radio" name={question.id} checked={answers[question.id] === value}
                  onChange={() => {
                    if (previousClick.current?.value !== value) previousClick.current = undefined
                    if (!locked.current) setAnswers((current) => ({ ...current, [question.id]: value }))
                  }} />
                <span>{choice}</span>
                <Check className="answer-check" size={18} aria-hidden="true" />
              </label>)}
            </fieldset>
            <p className="flow-tip">Dica: clique duas vezes em uma alternativa para avançar.</p>
            {last && answered < currentSurvey.questions.length && question.category &&
              <p className="question-help">Use Voltar para responder às perguntas em branco antes de finalizar.</p>}
            {submitError && <p className="assessment-error" role="alert">{submitError}</p>}
            {submitting && <p role="status">Calculando resultado…</p>}
            <div className="flow-actions">
              {step > 0 && <AnimatedButton className="secondary" type="button" disabled={transitioning} onClick={() => {
                if (locked.current) return
                setSubmitError('')
                move(step - 1, -1)
              }}>Voltar</AnimatedButton>}
              <AnimatedButton className="primary" type="submit" disabled={transitioning || answers[question.id] === undefined || (last && answered !== currentSurvey.questions.length)}>
                {last ? 'Ver meu resultado' : 'Próxima pergunta'}
              </AnimatedButton>
            </div>
          </form>
        </PageTransition>
      </AnimatePresence>
    </LazyMotion>
  </GlassCard>
}
