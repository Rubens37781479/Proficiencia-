import { BookOpen, ChartNoAxesColumnIncreasing, Compass, GraduationCap, Sparkles, Target } from 'lucide-react'
import type { GeneralResult } from './assessment-api'
import { careerContext } from './career-context'
import { CareerOrbit, formatIndex, IndexBar, InterestCounter } from './career-horizon'
import { InstitutionSearch, type Institution } from './institution-search'
import { trails, type Trail } from './trails'
import { GlassCard } from './visuals'
import type { Report } from './academic-journey'

const axes = [
  ['Matemática e suas Tecnologias', ['Matemática']],
  ['Ciências da Natureza e suas Tecnologias', ['Biologia', 'Física', 'Química']],
  ['Ciências Humanas e suas Tecnologias', ['Ciências Humanas']],
  ['Linguagens, Códigos e suas Tecnologias', ['Linguagens']],
] as const

export function studyPriorities(report?: Report, subjects: string[] = []) {
  if (!report) return []
  const strength = new Map(report.breakdown.filter((value) => value.answered >= 2)
    .map((value) => [value.discipline, value.correct / value.answered]))
  const observed = report.feedback.filter((item) => !item.correct && strength.has(item.discipline))
  const order = (item: typeof observed[number]) => (strength.get(item.discipline) ?? 1) - (subjects.includes(item.discipline) ? .15 : 0)
  return [...new Map(observed.sort((a, b) => order(b) - order(a)).map((item) =>
    [item.discipline + ':' + item.topic, item])).entries()].reverse()
}

export function JourneyOverview({ vocational, area, course, recent, subjects, target, institution, offer, done, grade, still,
  onArea, onCourse, onSelect, onToggle, onDiagnostic, onGoal }: {
  vocational?: GeneralResult; area?: Trail; course: string; recent?: Report; subjects: string[]
  target: string; institution: string; offer?: Institution; done: string[]; grade?: number; still: boolean
  onArea: (id: string) => void; onCourse: (course: string) => void; onSelect: (institution: Institution) => void
  onToggle: (id: string) => void; onDiagnostic: () => void; onGoal: () => void
}) {
  const recommended = vocational?.recommendations ?? []
  const recommendation = recommended.find(({ id }) => id === area?.id)
  const leaders = recommended.filter(({ rank }) => rank === 1)
  const Icon = area?.icons[0] ?? Compass
  const priorities = studyPriorities(recent, subjects)
  const goal = target.trim() ? Number(target.replace(',', '.')) : undefined
  const comparable = goal !== undefined && Number.isFinite(goal) && goal > 0 && goal <= 1000 && grade !== undefined

  return <>
    <header className="journey-intro horizon-entry">
      <p className="horizon-kicker">Seu futuro, um passo de cada vez</p>
      <h1>Vamos construir seu futuro?</h1>
      <p>{vocational ? 'Preparamos um caminho com base nos seus resultados.' : 'Explore graduações e comece sua preparação no seu ritmo.'}</p>
    </header>
    <section className="horizon-hero journey-hero horizon-entry">
      <div className="horizon-hero-copy">
        <p className="horizon-kicker">{recommendation?.rank === 1
          ? (leaders.length > 1 ? 'Uma das suas maiores afinidades' : 'Sua maior afinidade')
          : recommendation ? 'Afinidade recomendada' : 'Escolha uma área para explorar'}</p>
        <h2>{area?.name ?? 'Descubra suas possibilidades'}</h2>
        <p>{area?.summary ?? (vocational ? 'Nenhuma área atingiu o limite nesta avaliação. Escolha uma trilha para conhecer seus cursos.'
          : 'Faça a avaliação vocacional para receber recomendações ou explore uma área agora.')}</p>
        {recommendation && <>
          <div className="horizon-score"><strong><InterestCounter score={recommendation.score} still={still} /></strong><span>/ 100</span></div>
          <p className="horizon-score-label">Índice de interesse</p>
          {!!recommendation.evidence.length && <details className="journey-hero-evidence">
            <summary>Por que essa área apareceu?</summary><ul>{[...recommendation.evidence].sort((a, b) => b.value - a.value).slice(0, 3)
              .map(({ id, prompt, value }) => <li key={id}>{prompt} <strong>{['Nenhum interesse', 'Pouco interesse', 'Interesse moderado', 'Muito interesse', 'Interesse muito alto'][value]}</strong></li>)}</ul>
          </details>}
        </>}
        <div className="journey-pickers">
          <label>Área profissional <select value={area?.id ?? ''} onChange={(event) => onArea(event.target.value)}>
            <option value="">Selecione uma área</option>
            {!!recommended.length && <optgroup label="Áreas recomendadas">{recommended.map(({ id }) => {
              const trail = trails.find((item) => item.id === id)
              return trail && <option value={id} key={id}>{trail.name}</option>
            })}</optgroup>}
            <optgroup label="Explorar outras áreas">{trails.filter((trail) => !recommended.some(({ id }) => id === trail.id))
              .map((trail) => <option key={trail.id} value={trail.id}>{trail.name}</option>)}</optgroup>
          </select></label>
          <label>Graduação <select value={course} disabled={!area} onChange={(event) => onCourse(event.target.value)}>
            <option value="">Escolha uma graduação</option>{area?.courses.map((name) => <option key={name}>{name}</option>)}
          </select></label>
        </div>
        {!vocational && <a className="horizon-cta" href="#">Fazer avaliação vocacional</a>}
      </div>
      {area ? <CareerOrbit trail={area} /> : <span className="journey-hero-symbol"><Icon size={92} strokeWidth={1} aria-hidden="true" /></span>}
    </section>

    <div className="journey-grid">
      <GlassCard className="journey-card" id="desenvolver">
        <div className="journey-card-heading"><ChartNoAxesColumnIncreasing aria-hidden="true" /><h2>O que você precisa desenvolver</h2></div>
        {recent ? <>
          <p>Veja o desempenho observado no diagnóstico e os conteúdos que merecem atenção.</p>
          <div className="journey-bars">{axes.map(([label, disciplines]) => {
            const parts = recent.breakdown.filter(({ discipline }) => (disciplines as readonly string[]).includes(discipline))
            const answered = parts.reduce((sum, item) => sum + item.answered, 0)
            const correct = parts.reduce((sum, item) => sum + item.correct, 0)
            return answered >= 2 ? <div key={label} data-performance={correct === answered ? "strong" : correct === 0 ? "review" : "building"}><IndexBar label={label} score={100 * correct / answered} /></div>
              : <p key={label}><strong>{label}</strong><br />{answered ? 'Evidência insuficiente' : 'Não avaliada neste diagnóstico'}</p>
          })}</div>
          <p><strong>Redação</strong><br />Produção textual não avaliada. Questões objetivas de argumentação e coesão não geram nota de redação.</p>
          {!!priorities.length && <div className="journey-notice"><strong>Sua prioridade: {priorities[0][1].discipline}</strong>
            <p>Para revisar: {priorities.filter(([, item]) => item.discipline === priorities[0][1].discipline).map(([, item]) => item.topic).join(', ')}.</p></div>}
        </> : <p>Faça a avaliação acadêmica para saber quais conteúdos revisar. Você já pode explorar cursos e instituições.</p>}
        <button type="button" className="secondary" onClick={onDiagnostic}>{recent ? 'Refazer diagnóstico' : 'Começar diagnóstico acadêmico'}</button>
      </GlassCard>

      <GlassCard className="journey-card" id="plano">
        <div className="journey-card-heading"><BookOpen aria-hidden="true" /><h2>Seu caminho até a faculdade</h2></div>
        {priorities.length ? <ol className="journey-priorities">{priorities.map(([id, item]) => <li key={id}>
          <label className="selection"><input type="checkbox" checked={done.includes(id)} onChange={() => onToggle(id)} />
            <span><strong>{item.topic}</strong><br />{item.discipline}</span></label>
          <p>{item.explanation}</p>
        </li>)}</ol> : <p>{recent ? 'As respostas com evidência suficiente ainda não apontam um conteúdo prioritário para revisão.' :
          'Seu plano aparecerá depois do diagnóstico, a partir dos conteúdos em que você precisou de reforço.'}</p>}
        {!!priorities.length && <p>{priorities.filter(([id]) => done.includes(id)).length} de {priorities.length} atividades concluídas.</p>}
        {area && <p>Para {course || area.name}, vale conhecer: {careerContext[area.id].study}</p>}
        <a href="https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos" target="_blank" rel="noreferrer">Provas e gabaritos do Inep</a>
      </GlassCard>
    </div>

    <InstitutionSearch key={course} course={course} selected={offer?.id} onSelect={onSelect} />

    <GlassCard className="journey-card" id="meta">
      <div className="journey-card-heading"><Target aria-hidden="true" /><h2>Sua meta universitária</h2></div>
      <p><GraduationCap size={16} aria-hidden="true" /> {course || 'Graduação a escolher'}</p>
      <p>{institution || 'Escolha uma instituição para orientar sua pesquisa.'}</p>
      {offer?.cutoff != null && offer.cutoff_edition && offer.cutoff_category && offer.cutoff_source
        ? <p>Referência histórica: {offer.cutoff} · {offer.cutoff_edition} · {offer.cutoff_category} · <a href={offer.cutoff_source}>Fonte</a></p>
        : <p>Nota de corte histórica indisponível. Você pode definir uma meta pessoal.</p>}
      {comparable ? <><p>Nota de referência informada: {formatIndex(grade!)} · Meta pessoal: {formatIndex(goal!)}.</p>
        <p>{grade! >= goal! ? 'Você alcançou a referência pessoal nos dados informados.' :
          'Faltam ' + formatIndex(goal! - grade!) + ' pontos para sua meta pessoal.'}</p>
        <IndexBar label="Progresso até a meta pessoal" score={Math.min(100, 100 * grade! / goal!)} /></>
        : <p><Sparkles size={16} aria-hidden="true" /> Registre uma nota de referência para acompanhar a distância até a meta.</p>}
      <button type="button" className="secondary" onClick={onGoal}>Ajustar objetivo e notas</button>
    </GlassCard>
  </>
}
