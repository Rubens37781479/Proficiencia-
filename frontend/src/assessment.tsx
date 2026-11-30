import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Check } from 'lucide-react'
import { AnimatePresence, domAnimation, LazyMotion, useReducedMotion } from 'motion/react'
import { api, assessmentProgress, type Answers, type GeneralResult, type Questionnaire, type SupplementResult } from './assessment-api'
import { AnimatedButton, AnimatedProgressBar, GlassCard, PageTransition } from './visuals'

type AssessmentProps = {
  area?: { id: string; name: string }
  name: string
  onGeneral: (result: GeneralResult, choices: string[]) => void
  onSupplement: (result: SupplementResult) => void
}

function focusQuestion(heading: HTMLHeadingElement | null) {
  heading?.focus()
}

export function Assessment({ area, name, onGeneral, onSupplement }: AssessmentProps) {
  const [survey, setSurvey] = useState<Questionnaire>()
  const [answers, setAnswers] = useState<Answers>({})
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef<AbortController | null>(null)
  const reducedMotion = useReducedMotion() === true
  const areaId = area?.id

  useEffect(() => {
    const controller = new AbortController()
    api.questionnaire(areaId, controller.signal).then((data) => {
      if (controller.signal.aborted) return
      if (!data.questions.length || !data.choices.length
          || new Set(data.questions.map(({ id }) => id)).size !== data.questions.length) {
        setLoadError('Este questionário está indisponível.')
        return
      }
      setSurvey(data)
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError('Não foi possível carregar as perguntas. Verifique se a API está em execução e tente novamente.')
    })
    return () => controller.abort()
  }, [areaId, loadAttempt])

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
  const answered = assessmentProgress(currentSurvey, answers)
  const last = step === currentSurvey.questions.length - 1

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (answers[question.id] === undefined || inFlight.current) return
    if (!last) {
      setDirection(1)
      setStep(step + 1)
      return
    }
    if (answered !== currentSurvey.questions.length) return

    const controller = new AbortController()
    const origin = location.hash
    inFlight.current = controller
    setSubmitting(true)
    setSubmitError('')
    try {
      if (areaId) {
        const result = await api.supplement(areaId, currentSurvey, answers, controller.signal)
        if (!controller.signal.aborted && location.hash === origin) onSupplement(result)
      } else {
        const result = await api.general(currentSurvey, answers, controller.signal)
        if (!controller.signal.aborted && location.hash === origin) onGeneral(result, currentSurvey.choices)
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

  return <GlassCard className="flow-panel" aria-label={area ? 'Aprofundamento em ' + area.name : 'Questionário de interesses'}>
    {area && <p className="question-help">Aprofundamento em {area.name}</p>}
    <p className="progress-label">Pergunta {step + 1} de {currentSurvey.questions.length}</p>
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
            {submitError && <p className="assessment-error" role="alert">{submitError}</p>}
            {submitting && <p role="status">Calculando resultado…</p>}
            <div className="flow-actions">
              {step > 0 && <AnimatedButton className="secondary" type="button" disabled={submitting} onClick={() => {
                setSubmitError('')
                setDirection(-1)
                setStep(step - 1)
              }}>Voltar</AnimatedButton>}
              <AnimatedButton className="primary" type="submit" disabled={submitting || answers[question.id] === undefined}>
                {last ? 'Ver meu resultado' : 'Próxima pergunta'}
              </AnimatedButton>
            </div>
          </form>
        </PageTransition>
      </AnimatePresence>
    </LazyMotion>
  </GlassCard>
}

