import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { GeneralResult } from './assessment-api'
import { trails } from './trails'
import { careerContext } from './career-context'
import { careerTheme, themeStyle } from './career-themes'
import './journey.css'
import { JourneyOverview } from './journey-overview'
import type { Institution } from './institution-search'
import { GlassCard } from './visuals'

const key = 'proficiencia:academico'
const courses = [...new Set(trails.flatMap(({ courses }) => [...courses]))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
const days = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const entrance = [
  ['ENEM', 'Exame nacional. Consulte orientações, matriz de referência e editais no Inep.', 'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem'],
  ['Sisu', 'Seleção para vagas em instituições públicas participantes.', 'https://acessounico.mec.gov.br/sisu'],
  ['Prouni', 'Programa de bolsas em instituições privadas participantes.', 'https://acessounico.mec.gov.br/prouni'],
  ['Fies', 'Programa de financiamento estudantil. Confira as condições no portal oficial.', 'https://acessounico.mec.gov.br/fies'],
  ['e-MEC', 'Pesquise instituições e informações regulatórias sobre cursos superiores.', 'https://www.gov.br/mec/pt-br/politica-regulacao-supervisao-educacao-superior/cadastro-nacional-de-cursos-e-ies'],
]

type Question = { id: string; discipline: string; topic: string; prompt: string; choices: string[] }
type Survey = { version: string; questions: Question[]; disciplines: string[] }
export type Report = {
  version: string; answered: number; correct: number
  breakdown: { discipline: string; answered: number; correct: number; category: string }[]
  feedback: { id: string; discipline: string; topic: string; correct: boolean; expected: string; explanation: string }[]
}
type Block = { day: string; discipline: string; topic: string; minutes: number; done: boolean }
type Grade = { origin: string; edition?: string; label: string; score: number; weight?: number }
type Journey = {
  course: string; institution: string; campus: string; selection: string; target: string; edition: string
  areaId?: string; offer?: Institution; referenceGrade?: string; autoDone?: string[];
  examDate?: string; favorites: string[]; history: { date: string; report: Report }[]; plan: Block[]; grades: Grade[]
}
const empty: Journey = {
  course: '', institution: '', campus: '', selection: '', target: '', edition: '',
  favorites: [], history: [], plan: [], grades: [],
}

const relevant: Record<string, string[]> = {
  tecnologia: ['Matemática', 'Linguagens'], saude: ['Biologia', 'Química'],
  direito: ['Linguagens', 'Redação', 'Ciências Humanas'], engenharia: ['Matemática', 'Física'],
  negocios: ['Matemática', 'Linguagens'], educacao: ['Linguagens', 'Ciências Humanas'],
  psicologia: ['Biologia', 'Ciências Humanas'], design: ['Linguagens', 'Matemática'],
  comunicacao: ['Linguagens', 'Redação'], humanas: ['Ciências Humanas', 'Linguagens', 'Redação'],
  exatas: ['Matemática', 'Física'], biologicas: ['Biologia', 'Química'], agrarias: ['Biologia', 'Química', 'Matemática'],
}

function read(): Journey {
  try {
    return { ...empty, ...JSON.parse(sessionStorage.getItem(key) ?? '{}') }
  } catch {
    return empty
  }
}

export function AcademicJourney({ vocational, dark, still, onTheme }: {
  vocational?: GeneralResult; dark: boolean; still: boolean; onTheme: (id?: string) => void
}) {
  const vocationalDone = !!vocational
  const [data, setData] = useState(read)
  const [survey, setSurvey] = useState<Survey>()
  const [discipline, setDiscipline] = useState('')
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [compare, setCompare] = useState<string[]>([])
  const [selectedDays, setSelectedDays] = useState<string[]>([])
  const [minutes, setMinutes] = useState(45)
  const [priority, setPriority] = useState('')
  const [projection, setProjection] = useState<{ current: number | null; gap: number | null; reason: string | null }>()
  const [intro, setIntro] = useState(false)
  const [diagnosticOpen, setDiagnosticOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const recent = data.history.at(-1)?.report
  const leaders = vocational?.recommendations.filter(({ rank }) => rank === 1) ?? []
  const area = trails.find((trail) => trail.id === data.areaId)
    ?? trails.find((trail) => (trail.courses as readonly string[]).includes(data.course))
    ?? (data.areaId === undefined && leaders.length === 1 ? trails.find((trail) => trail.id === leaders[0].id) : undefined)
  const reference = data.referenceGrade?.trim() ? Number(data.referenceGrade.replace(',', '.')) : undefined
  const personalGrade = reference !== undefined && Number.isFinite(reference) && reference >= 0 && reference <= 1000 ? reference : undefined

  useEffect(() => {
    onTheme(area?.id)
    return () => onTheme(undefined)
  }, [area?.id, onTheme])
  const subjects = area ? relevant[area.id] : []
  const comparable = data.history.filter(({ report }) => recent && report.version === recent.version
    && report.feedback.map(({ id }) => id).sort().join() === recent.feedback.map(({ id }) => id).sort().join())
  const completed = data.plan.filter(({ done }) => done).length

  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(data)) } catch { /* Optional storage. */ }
  }, [data])

  useEffect(() => {
    if (!diagnosticOpen) return
    const controller = new AbortController()
    fetch('/api/academic/questionnaire?version=diagnostico-2' + (discipline ? '&discipline=' + encodeURIComponent(discipline) : ''), { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error(); return response.json() })
      .then((next: Survey) => { setSurvey(next); setAnswers({}); setError('') })
      .catch(() => { if (!controller.signal.aborted) setError('Não foi possível carregar o diagnóstico acadêmico.') })
    return () => controller.abort()
  }, [discipline, diagnosticOpen, loadAttempt])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!survey || saving || Object.keys(answers).length !== survey.questions.length) return
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/academic/evaluations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          version: survey.version, answers: Object.entries(answers).map(([id, value]) => ({ id, value })),
        }),
      })
      if (!response.ok) throw new Error()
      const report: Report = await response.json()
      setData((current) => ({ ...current, history: [...current.history, { date: new Date().toISOString(), report }] }))
      setIntro(true)
      setDiagnosticOpen(false)
      document.getElementById("desenvolver")?.scrollIntoView({ block: "start" })
    } catch {
      setError('Não foi possível corrigir o diagnóstico. Suas respostas foram preservadas.')
    } finally {
      setSaving(false)
    }
  }

  function createPlan() {
    const observed = (recent?.breakdown ?? []).filter((item) => item.answered >= 2 && item.correct < item.answered)
      .sort((a, b) => a.correct / a.answered - b.correct / b.answered)
    const ordered = [...new Set([priority, ...observed.map((item) => item.discipline), ...subjects, 'Revisão', 'Simulado'].filter(Boolean))]
    const deadline = data.examDate ? new Date(data.examDate + 'T23:59:59').getTime() - Date.now() : 0
    if (deadline > 0 && deadline < 14 * 86400000) ordered.splice(1, 0, 'Simulado')
    setData((current) => ({ ...current, plan: days.filter((day) => selectedDays.includes(day)).map((day, index) => {
      const task = ordered[index % ordered.length]
      const feedback = recent?.feedback.find((item) => item.discipline === task && !item.correct)
      const topic = feedback?.topic ?? (task === 'Simulado' ? 'Exercícios com tempo definido' : 'Revisão e exercícios')
      return { day, discipline: task, topic, minutes, done: false }
    }) }))
  }

  function openDiagnostic() {
    setDiagnosticOpen(true)
    requestAnimationFrame(() => document.getElementById('diagnostico')?.scrollIntoView({ block: 'start' }))
  }

  function openGoal() {
    setToolsOpen(true)
    requestAnimationFrame(() => document.getElementById('objetivo-editar')?.focus({ preventScroll: false }))
  }

  return <article className="journey journey-dashboard" data-still={still} style={themeStyle(careerTheme(area?.id), dark)}>
    <JourneyOverview still={still} vocational={vocational} area={area} course={data.course} recent={recent} subjects={subjects}
      institution={data.institution} offer={data.offer} target={data.target} grade={projection?.current ?? personalGrade}
      done={data.autoDone ?? []} onArea={(id) => {
        setProjection(undefined)
        setData((previous) => ({ ...previous, areaId: id, course: '', institution: '', campus: '', offer: undefined }))
      }} onCourse={(course) => {
        setProjection(undefined)
        setData((previous) => ({ ...previous, course, institution: '', campus: '', offer: undefined }))
      }} onSelect={(offer) => setData((previous) => ({ ...previous, offer, institution: offer.name, campus: offer.campus ?? '' }))}
      onToggle={(id) => setData((previous) => {
        const done = previous.autoDone ?? []
        return { ...previous, autoDone: done.includes(id) ? done.filter((item) => item !== id) : [...done, id] }
      })} onDiagnostic={openDiagnostic} onGoal={openGoal} />

    <details className="journey-disclosure journey-card glass-card" open={diagnosticOpen}
      id="diagnostico" onToggle={(event) => setDiagnosticOpen(event.currentTarget.open)}>
      <summary>Avaliação diagnóstica</summary>
      <p>Questões autorais do ensino médio. Os acertos deste diagnóstico não equivalem a uma nota do ENEM.</p>
      <label>Disciplina <select value={discipline} onChange={(event) => { setSurvey(undefined); setDiscipline(event.target.value) }}>
        <option value="">Todas as disciplinas</option>{(survey?.disciplines ?? []).map((item) => <option key={item}>{item}</option>)}</select></label>
      {error && <p role="alert">{error} <button className="secondary" type="button" onClick={() => setLoadAttempt((n) => n + 1)}>Tentar novamente</button></p>}
      {diagnosticOpen && !survey && !error && <p className="journey-skeleton" role="status">Carregando questões…</p>}
      {survey && <form onSubmit={submit} className="academic-survey">
        {survey.questions.map((item) => <fieldset key={item.id}><legend>{item.prompt}</legend>
          {item.choices.map((choice, index) => <label className="selection" key={choice}>
            <input type="radio" name={item.id} required checked={answers[item.id] === index}
              onChange={() => setAnswers({ ...answers, [item.id]: index })} />{choice}</label>)}
        </fieldset>)}
        <button className="primary" disabled={saving || Object.keys(answers).length !== survey.questions.length} type="submit">Corrigir diagnóstico</button>
      </form>}
    </details>

    <details className="journey-disclosure journey-card glass-card" open={toolsOpen} onToggle={(event) => setToolsOpen(event.currentTarget.open)}>
      <summary id="objetivo-editar" tabIndex={0}>Ferramentas da jornada e histórico</summary>
    <GlassCard className="dimension-panel" id="escolher"><h2>Escolher um objetivo</h2>
      <div className="journey-fields">
        {([['institution','Instituição'], ['campus','Campus'], ['selection','Processo seletivo'], ['edition','Edição ou modalidade'], ['target','Meta pessoal de nota'], ['referenceGrade','Nota de referência informada (0–1000)']] as const)
          .map(([field, label]) => <label key={field}>{label}<input value={data[field]} maxLength={100}
            onChange={(event) => {
              setProjection(undefined)
              setData({ ...data, [field]: event.target.value, ...(field === 'institution' ? { offer: undefined } : {}) })
            }} /></label>)}
      </div>
      {!!subjects.length && <p>Conhecimentos escolares para explorar: {subjects.join(', ')}.</p>}
      <h3>Comparar cursos</h3>
      <div className="journey-fields">{[0, 1, 2].map((index) => <label key={index}>Curso {index + 1}
        <select value={compare[index] ?? ''} onChange={(event) => setCompare((current) => {
          const next = [...current]; next[index] = event.target.value; return next
        })}><option value="">Selecione</option>{courses.map((course) => <option key={course}>{course}</option>)}</select>
      </label>)}</div>
      <div className="trail-content">{[...new Set(compare.filter(Boolean))].map((course) => {
        const trail = trails.find((item) => (item.courses as readonly string[]).includes(course))!
        return <section className="courses" key={course}><h3>{course}</h3><p>{trail.name}</p><p>{careerContext[trail.id].routine}</p>
          <p>Possíveis ambientes: {careerContext[trail.id].settings}</p>
          <p>Conhecimentos para explorar: {careerContext[trail.id].study}</p>
          <p>Confira duração, matriz curricular e oferta no cadastro e no projeto pedagógico da instituição.</p>
          <p><a href={'#/trilhas/' + trail.id}>Conhecer a trilha</a> · <a href="https://www.gov.br/mec/pt-br/politica-regulacao-supervisao-educacao-superior/cadastro-nacional-de-cursos-e-ies" target="_blank" rel="noreferrer">Consultar no e-MEC</a></p>
          <button type="button" className="secondary" aria-pressed={data.favorites.includes(course)} onClick={() => setData({
            ...data, favorites: data.favorites.includes(course) ? data.favorites.filter((item) => item !== course) : [...data.favorites, course],
          })}>{data.favorites.includes(course) ? 'Remover favorito' : 'Salvar favorito'}</button>
        </section>
      })}</div>
      {!!data.favorites.length && <p>Favoritos: {data.favorites.join(', ')}.</p>}
    </GlassCard>
    <GlassCard className="dimension-panel" id="evoluir"><h2>Rumo à Universidade</h2>
      {intro && <section className="academic-intro"><h3>Seu caminho até a universidade</h3><p>Seu próximo passo começa agora.{data.course && " Seu objetivo é " + data.course + "."}</p>
        <button className="secondary" type="button" onClick={() => setIntro(false)}>Pular apresentação</button></section>}
      {recent ? <>
        {!intro && <button className="secondary" type="button" onClick={() => setIntro(true)}>Rever apresentação acadêmica</button>}
        <h3>Desempenho observado</h3>
        <p>{recent.correct} acertos em {recent.answered} questões.</p>
        <ul>{recent.breakdown.map((item) => <li key={item.discipline}>{item.discipline === 'Redação' ? 'Redação (questões objetivas)' : item.discipline}: {item.category}
          {item.answered > 0 ? ' (' + item.correct + '/' + item.answered + ')' : ''}</li>)}</ul>
        <details><summary>Feedback por questão</summary><ul>{recent.feedback.map((item) =>
          <li key={item.id}>{item.discipline} · {item.topic} · {item.correct ? 'Acerto' : 'Revisar'}. {item.explanation}</li>)}</ul></details>
        {comparable.length > 1 && <section aria-label="Evolução em avaliações comparáveis">
          <h4>Evolução em atividades equivalentes</h4>
          {comparable.map(({ date, report }, index) => <div key={date + index} className="academic-meter">
            <span>{new Date(date).toLocaleDateString('pt-BR')} · {report.correct}/{report.answered}</span>
            <meter min={0} max={report.answered || 1} value={report.correct} aria-label={'Acertos no registro ' + (index + 1)} />
          </div>)}
        </section>}
        <details><summary>Histórico de avaliações internas</summary><ol>{data.history.map(({ date, report }, index) =>
          <li key={date + index}>{new Date(date).toLocaleDateString('pt-BR')} · {report.correct}/{report.answered} acertos · {report.version}</li>)}</ol></details>
      </> : <p>O histórico aparecerá depois da primeira avaliação.</p>}
      <h3>Notas informadas pelo estudante</h3>
      <form className="journey-fields" onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const weight = String(form.get('weight') ?? '').trim()
        const grade = { edition: String(form.get('record-edition')).trim(), weight: weight ? Number(weight) : undefined, origin: String(form.get('origin')), label: String(form.get('label')).trim(), score: Number(form.get('score')) }
        if (!grade.label || !Number.isFinite(grade.score) || grade.score < 0 || grade.score > 1000) return
        setProjection(undefined)
        setData({ ...data, grades: [...data.grades, grade] })
        event.currentTarget.reset()
      }}>
        <label>Origem <select name="origin"><option>ENEM informado</option><option>Simulado externo</option><option>Redação externa</option></select></label>
        <label>Disciplina ou identificação <input name="label" required maxLength={70} /></label>
        <label>Nota (0–1000) <input name="score" type="number" min="0" max="1000" step="0.01" required /></label>
        <label>Edição ou referência do registro <input name="record-edition" required maxLength={70} /></label>
        <label>Peso publicado (opcional) <input name="weight" type="number" min="0" max="1000" step="0.01" /></label>
        <button className="secondary" type="submit">Registrar nota</button>
      </form>
      {!!data.grades.length && <ul>{data.grades.map((grade, index) => <li key={index}>{grade.origin}{grade.edition ? ' · ' + grade.edition : ''} · {grade.label}: {grade.score}</li>)}</ul>}
      {data.grades.filter((grade) => grade.edition).length >= 2 && <form className="result-actions" onSubmit={async (event) => {
        event.preventDefault()
        const origin = String(new FormData(event.currentTarget).get('projection-origin'))
        const selected = data.grades.filter((grade) => grade.edition && JSON.stringify([grade.origin, grade.edition]) === origin)
        const target = Number(data.target.replace(',', '.'))
        if (selected.length < 2 || !data.target.trim() || !Number.isFinite(target) || target < 0 || target > 1000) {
          setProjection({ current: null, gap: null, reason: 'Registre ao menos duas notas da mesma origem e edição e uma meta numérica válida.' })
          return
        }
        try {
          const response = await fetch('/api/academic/projection', { method: 'POST',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
              target, grades: selected.slice(-12).map(({ score, weight }) => ({ score, weight })),
            }) })
          if (!response.ok) throw new Error()
          setProjection(await response.json())
        } catch { setProjection({ current: null, gap: null, reason: 'A estimativa não pôde ser calculada.' }) }
      }}>
        <label>Registros para a simulação <select name="projection-origin">
          {[...new Set(data.grades.filter(({ edition }) => edition).map(({ origin, edition }) => JSON.stringify([origin, edition])))].map((entry) =>
            <option key={entry} value={entry}>{(JSON.parse(entry) as string[]).join(' · ')}</option>)}</select></label>
        <button className="secondary" type="submit">Calcular média ponderada</button>
      </form>}
      {projection && <p role="status">{projection.reason ?? ('Média ponderada: ' + projection.current
        + '. Diferença até a meta: ' + projection.gap + ' pontos. Estimativa com os pesos ou valores informados.')}</p>}
      <h3>Plano de estudos</h3>
      <fieldset className="area-selection"><legend>Dias disponíveis</legend>{days.map((day) => <label className="selection" key={day}>
        <input type="checkbox" checked={selectedDays.includes(day)} onChange={(event) => setSelectedDays(event.target.checked
          ? [...selectedDays, day] : selectedDays.filter((item) => item !== day))} />{day}</label>)}</fieldset>
      <div className="journey-fields"><label>Minutos por dia <input type="number" min="10" max="180" value={minutes}
        onChange={(event) => setMinutes(event.target.valueAsNumber || 0)} /></label>
      <label>Prioridade escolhida <select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="">Aplicar diagnóstico e objetivo</option>
        {survey?.disciplines.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Data prevista da prova <input type="date" value={data.examDate ?? ''} onChange={(event) => setData({ ...data, examDate: event.target.value })} /></label></div>
      <button type="button" className="primary" disabled={!selectedDays.length || minutes < 10 || minutes > 180} onClick={createPlan}>Gerar plano de estudos</button>
      {data.examDate && <p>Referência escolhida: {data.examDate.split('-').reverse().join('/')}.</p>}
      {!!data.plan.length && <><p>{completed} de {data.plan.length} atividades concluídas. Reserve tempo para pausas e descanso.</p>
        <ul className="plan-list">{data.plan.map((item, index) => <li key={index}>
          <label className="selection"><input type="checkbox" checked={item.done} onChange={(event) =>
            setData({ ...data, plan: data.plan.map((block, position) => position === index ? { ...block, done: event.target.checked } : block) })} />
            {item.discipline} · {item.topic} · {item.minutes} min</label>
          <label>Dia <select value={item.day} onChange={(event) =>
            setData({ ...data, plan: data.plan.map((block, position) => position === index ? { ...block, day: event.target.value } : block) })}>
            {days.map((day) => <option key={day}>{day}</option>)}</select></label>
        </li>)}</ul></>}
    </GlassCard>
    <GlassCard className="dimension-panel" id="conquistar"><h2>Conquistar seu próximo passo</h2>
      <p>Confira os editais de cada processo seletivo e as exigências de documentação. Instituições também podem ter vestibulares próprios.</p>
      <ul>{entrance.map(([name, summary, url]) => <li key={name}><a href={url} target="_blank" rel="noreferrer">{name}</a> — {summary}</li>)}</ul>
      <p>Fontes oficiais consultadas em 1º de dezembro de 2026.</p>
      {vocational && <section className="report-summary">
        <h3>Resumo vocacional para o relatório</h3>
        <p>Avaliação {vocational.version} · algoritmo {vocational.scoring_version} · {vocational.answered} respostas pontuadas.</p>
        <ul>{vocational.dimensions.map(({ label, score }) => <li key={label}>{label}: {score?.toFixed(1) ?? 'evidência insuficiente'}</li>)}</ul>
        {vocational.recommendations.length ? <ol>{vocational.recommendations.map(({ id, score, evidence }) => {
          const trail = trails.find((item) => item.id === id)
          if (!trail) return null
          return <li key={id}><strong>{trail.name} · {score.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}/100</strong>
            <p>Cursos para explorar: {trail.courses.join(', ')}.</p>
            <p>{evidence.slice(0, 2).map(({ prompt }) => prompt).join(' ')}</p></li>
        })}</ol> : <p>Sem recomendação principal.</p>}
        {!!vocational.exploration?.length && <p>Áreas para explorar: {vocational.exploration.map(({ id }) =>
          trails.find((item) => item.id === id)?.name ?? id).join(', ')}.</p>}
        <p>Índices experimentais de interesse. Os resultados acadêmicos são registros separados, sem equivalência com o ENEM.</p>
      </section>}
      <div className="result-actions">
        <button type="button" className="secondary" onClick={() => window.print()}>Imprimir ou salvar relatório em PDF</button>
        <button type="button" className="secondary" onClick={() => { if (window.confirm('Apagar os dados acadêmicos desta aba?')) {
          setData(empty); setAnswers({}); setDiagnosticOpen(false); setIntro(false); setSelectedDays([]); setCompare([]); setPriority(''); setProjection(undefined)
        } }}>Apagar dados acadêmicos desta aba</button>
      </div>
    </GlassCard>
    </details>
  </article>
}
