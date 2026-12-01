import { useId, useRef } from 'react'
import { ArrowUpRight, BookOpen, Calculator, Compass, FlaskConical, GraduationCap, Landmark, LogOut, PenLine, Target } from 'lucide-react'
import { useInView } from 'motion/react'
import * as m from 'motion/react-m'
import type { GeneralResult, StudyArea } from './assessment-api'
import { IntegratedPreparation } from './integrated-preparation'
import { careerContext } from './career-context'
import { CareerOrbit, formatIndex, InterestCounter } from './career-horizon'
import { InstitutionSearch, type Institution } from './institution-search'
import { ObjectivePicker, areaOptions, courseOptions } from './objective-picker'
import { trails, type Trail } from './trails'
import { AnimatedButton, GlassCard } from './visuals'

export const enemAreas = [
  { id: 'matematica', label: 'Matemática e suas Tecnologias', short: 'Matemática', Icon: Calculator, topics: 'Porcentagem, funções e leitura de gráficos.' },
  { id: 'natureza', label: 'Ciências da Natureza e suas Tecnologias', short: 'Ciências da Natureza', Icon: FlaskConical, topics: 'Energia, ecologia e transformações químicas.' },
  { id: 'linguagens', label: 'Linguagens, Códigos e suas Tecnologias', short: 'Linguagens', Icon: BookOpen, topics: 'Interpretação de textos, gêneros e recursos argumentativos.' },
  { id: 'humanas', label: 'Ciências Humanas e suas Tecnologias', short: 'Ciências Humanas', Icon: Landmark, topics: 'Fontes históricas, cidadania e leitura de mapas.' },
  { id: 'redacao', label: 'Redação', short: 'Redação', Icon: PenLine, topics: 'Tese, repertório, coesão e proposta de intervenção.' },
] as const
export type AreaId = typeof enemAreas[number]['id']
type Scores = Partial<Record<AreaId, number>>
type AcademicRecord = { origin: 'enem' | 'simulado'; scores: Scores }
type Selection = { process: string; edition: string; competition_category: string; shift: string | null;
  source: string; cutoff: number | null; enem_weights?: Partial<Record<AreaId, number>> }
export type Preparation = {
  current: number | null; target: number | null; gap: number | null; method: 'simple' | 'weighted'
  priorities: AreaId[]; areas: { id: AreaId; score: number | null; weight: number | null; minimum: number | null;
    below_minimum: boolean; possible_gain: number | null }[]
  references: Selection[]; reference: number | null
  study_areas?: StudyArea[]
  weight_basis?: 'official' | 'pedagogical' | 'equal'
}

function Gauge({ preparation, still }: { preparation?: Preparation; still: boolean }) {
  const view = useRef<HTMLDivElement>(null)
  const visible = useInView(view, { once: true, amount: .25 })
  const gradient = useId()
  const target = preparation?.target
  const current = preparation?.current
  const ratio = current != null && target != null && target > 0 ? current / target : undefined
  const percent = ratio === undefined ? undefined : Math.round(ratio * 100)
  const arc = 'M 26 112 A 80 80 0 0 1 186 112'

  return <div className="prep-gauge" ref={view}>
    <svg viewBox="0 0 212 124" aria-hidden="true">
      <defs><linearGradient id={gradient}><stop stopColor="var(--prep-start)" /><stop offset="1" stopColor="var(--prep-end)" /></linearGradient></defs>
      <path d={arc} className="prep-gauge-track" />
      {ratio !== undefined && <m.path d={arc} className="prep-gauge-fill" stroke={'url(#' + gradient + ')'}
        initial={false} animate={{ pathLength: still || visible ? Math.min(1, ratio) : 0 }}
        transition={{ duration: still ? 0 : .85, ease: 'easeOut' }} />}
      {target != null && <circle cx="186" cy="112" r="5" className="prep-gauge-marker" />}
    </svg>
    <div className="prep-gauge-value">
      <strong>{percent === undefined ? '—' : visible || still ? <><InterestCounter score={percent} still={still} />%</> : '0%'}</strong>
      <span>{percent === undefined ? 'Sua preparação' : 'da meta de nota'}</span>
    </div>
  </div>
}

function ScoreForm({ record, onRecord }: { record?: AcademicRecord; onRecord: (record?: AcademicRecord) => void }) {
  return <details className="journey-disclosure prep-score-form">
    <summary>{record ? 'Editar minhas notas' : 'Informar minhas notas'}</summary>
    <form key={JSON.stringify(record)} onSubmit={(event) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      onRecord({ origin: form.get('origin') === 'simulado' ? 'simulado' : 'enem',
        scores: Object.fromEntries(enemAreas.map(({ id }) => [id, Number(form.get(id))])) })
      event.currentTarget.closest('details')?.removeAttribute('open')
    }}>
      <p>Use as cinco notas da mesma prova.</p>
      <div className="journey-fields">
        <label>Origem<select name="origin" defaultValue={record?.origin ?? 'enem'}>
          <option value="enem">ENEM informado</option><option value="simulado">Simulado externo</option>
        </select></label>
        {enemAreas.map(({ id, label }) => <label key={id}>{label}
          <input name={id} type="number" min="0" max="1000" step=".01" defaultValue={record?.scores[id]} required />
        </label>)}
      </div>
      <div className="result-actions">
        <AnimatedButton type="submit" className="primary">Salvar notas</AnimatedButton>
        {record && <AnimatedButton type="button" className="secondary" onClick={() => onRecord()}>Remover notas</AnimatedButton>}
      </div>
    </form>
  </details>
}

export function JourneyOverview({ vocational, name, area, course, target, institution, offer, record, preparation, failure, still,
  objectiveChosen, state, city, onState, onCity, onExplore, updating,
  onArea, onCourse, onTarget, onRecord, onReference, onRetry, onFinish }: {
  vocational?: GeneralResult; name?: string; area?: Trail; course: string; target: string; institution?: string; offer?: Institution
  record?: AcademicRecord; preparation?: Preparation; failure?: string; still: boolean
  objectiveChosen: boolean; updating: boolean; state: string; city: string; onState: (value: string) => void; onCity: (value: string) => void
  onExplore: () => void; onArea: (id: string) => void; onCourse: (course: string, areaId?: string) => void
  onTarget: (target: string) => void; onRecord: (record?: AcademicRecord) => void; onReference: (reference?: number) => void
  onRetry: () => void; onFinish?: () => void
}) {
  const recommended = vocational?.recommendations ?? []
  const report = vocational?.academic
  const recommendation = recommended.find(({ id }) => id === area?.id)
  const leaders = recommended.filter(({ rank }) => rank === 1)
  const initialAffinity = leaders.flatMap(({ id }) => trails.filter((trail) => trail.id === id)).map(({ name }) => name)
  const chosenCourse = offer?.course || course
  const reference = preparation?.references[preparation.reference ?? -1]
  const score = preparation?.current
  const gap = preparation?.gap
  const goal = preparation?.target ?? (target ? Number(target.replace(',', '.')) : undefined)
  const priorities = preparation?.priorities ?? []
  const priorityNames = priorities.map((id) => enemAreas.find((item) => item.id === id)?.short).filter(Boolean)

  return <>
    <header className="journey-intro prep-intro">
      <p className="horizon-kicker">SEU PRÓXIMO CAPÍTULO</p>
      <h1>{report ? 'Seu futuro começa agora.' : 'Vamos construir seu futuro.'}</h1>
      <p>{name ? name + ', este é seu caminho até a universidade.' : 'Um caminho personalizado até a universidade.'}</p>
    </header>
    <section className="horizon-hero journey-hero prep-hero">
      <div className="horizon-hero-copy">
        <p className="horizon-kicker">{objectiveChosen ? 'Seu objetivo profissional' : recommendation?.rank === 1 ? 'Sua maior afinidade' : 'Explore uma área profissional'}</p>
        <h2>{chosenCourse || area?.name || 'Descubra suas possibilidades'}</h2>
        {chosenCourse && area && <p className="prep-area-name">{area.name}</p>}
        {objectiveChosen && initialAffinity.length > 0 && !leaders.some(({ id }) => id === area?.id) &&
          <p>Maior afinidade na avaliação: {initialAffinity.join(' e ')}.</p>}
        <p>{area?.summary ?? 'Explore uma das 13 áreas, conheça seus cursos e encontre uma universidade.'}</p>
        {chosenCourse && area && <p>{careerContext[area.id].study}</p>}
        {recommendation && <div className="prep-affinity"><strong><InterestCounter score={recommendation.score} still={still} /> / 100</strong>
          <span>Índice de interesse na área</span></div>}
        {report && recommendation && area && <p>Graduações para explorar: {area.courses.join(', ')}.</p>}
        {vocational && !recommended.length && <p>Nenhuma área atingiu o limite experimental de afinidade. Você pode explorar todas as trilhas.</p>}
        <div className="journey-pickers">
          <ObjectivePicker label="Área profissional" value={area?.id ?? ''} groups={areaOptions(vocational)}
            placeholder="Escolha uma área" onSelect={onArea} />
          <ObjectivePicker label="Graduação" value={course} groups={courseOptions(area, course)}
            placeholder="Escolha uma graduação" onSelect={onCourse} searchCatalog />
        </div>
        <button className="secondary objective-edit" type="button" onClick={onExplore}>{objectiveChosen ? 'Alterar objetivo' : 'Quero explorar outra carreira'}</button>
        {course && <a className="horizon-cta" href="#onde-estudar" onClick={(event) => {
          event.preventDefault()
          const catalog = document.getElementById('onde-estudar')
          catalog?.focus({ preventScroll: true })
          catalog?.scrollIntoView({ block: 'start', behavior: still ? 'instant' : 'smooth' })
        }}>Encontre sua universidade <ArrowUpRight size={16} aria-hidden="true" /></a>}
        {!vocational && <a className="horizon-cta" href="#">Fazer avaliação vocacional</a>}
      </div>
      {area ? <CareerOrbit key={area.id} trail={area} /> : <Compass className="journey-hero-symbol" size={92} aria-hidden="true" />}
    </section>

    {failure && <div className="journey-notice" role="alert">{failure}
      {' '}<button type="button" className="secondary" onClick={onRetry}>Tentar novamente</button></div>}
    {report ? <>
      {updating && <p className="journey-muted" role="status">Atualizando prioridades para seu objetivo…</p>}
      <IntegratedPreparation report={report} still={still} course={chosenCourse} affinity={recommendation ? area?.name : undefined}
        adjusted={preparation?.study_areas} weighted={preparation?.method === 'weighted'} pedagogical={preparation?.weight_basis === 'pedagogical'} />
      {institution && <GlassCard className="journey-card prep-section" id="meta">
        <h2>Referência de ingresso</h2>
        <p>{institution} · {chosenCourse}{offer?.campus && ' · ' + offer.campus}</p>
        {(preparation?.references.length ?? 0) > 1 && <label>Selecione o processo seletivo<select
          value={preparation?.reference ?? ''} onChange={(event) => onReference(event.target.value === '' ? undefined : Number(event.target.value))}>
          <option value="">Escolha uma referência</option>{preparation?.references.map((item, index) =>
            <option key={index} value={index}>{item.process} · {item.edition} · {item.competition_category}{item.shift && ' · ' + item.shift}</option>)}
        </select></label>}
        {reference ? <p>{reference.process} · {reference.edition} · {reference.competition_category}
          {reference.shift && ' · ' + reference.shift}{reference.cutoff != null && ' · Nota de corte histórica: ' + formatIndex(reference.cutoff)}
          {' · '}<a href={reference.source} target="_blank" rel="noreferrer">Fonte oficial</a></p>
          : <p className="journey-muted">Referência oficial de ingresso indisponível ou ainda sem seleção.</p>}
        {reference?.enem_weights && <dl className="institution-facts">
          {enemAreas.map(({ id, label }) => reference.enem_weights?.[id] != null &&
            <div key={id}><dt>Peso oficial em {label}</dt><dd>{reference.enem_weights[id]}</dd></div>)}
        </dl>}
      </GlassCard>}
    </> : <>
    <section className="prep-section" aria-labelledby="prep-title">
      <h2 id="prep-title">Seu caminho até a universidade</h2>
      <div className="prep-grid">
        <GlassCard className="journey-card prep-goal" id="meta">
          <h3><Target size={19} aria-hidden="true" /> Meta universitária</h3>
          <p className="prep-number">{goal != null && Number.isFinite(goal) ? <>{formatIndex(goal)} <small>pontos</small></> : 'A definir'}</p>
          {goal != null && <p className="journey-muted">{target ? 'Meta pessoal' : 'Referência histórica de ingresso'}</p>}
          <p>{chosenCourse || 'Graduação a escolher'}{institution && <> · {institution}</>}</p>
          {reference ? <>
            <p>{reference.process} · {reference.edition} · {reference.competition_category}{reference.shift && ' · ' + reference.shift}</p>
            <p>{reference.cutoff != null && <>Nota de corte histórica: {formatIndex(reference.cutoff)} · </>}<a href={reference.source} target="_blank" rel="noreferrer">Fonte oficial</a></p>
          </> : <p className="journey-muted">Referência oficial de ingresso indisponível.</p>}
          {(preparation?.references.length ?? 0) > 1 && <label>Referência de ingresso<select value={preparation?.reference ?? ''}
            onChange={(event) => onReference(event.target.value ? Number(event.target.value) : undefined)}>
            <option value="">Escolha uma referência</option>
            {preparation?.references.map((item, index) => <option key={index} value={index}>
              {item.process} · {item.edition} · {item.competition_category}{item.shift && ' · ' + item.shift}
            </option>)}
          </select></label>}
          <details className="journey-disclosure"><summary>{target ? 'Editar meta pessoal' : 'Definir meta pessoal'}</summary>
            <form className="result-actions" key={target} onSubmit={(event) => {
              event.preventDefault()
              onTarget(String(new FormData(event.currentTarget).get('target') ?? ''))
              event.currentTarget.closest('details')?.removeAttribute('open')
            }}>
              <label>Meta em pontos<input name="target" type="number" min=".01" max="1000" step=".01" defaultValue={target} required /></label>
              <AnimatedButton className="secondary" type="submit">Salvar meta</AnimatedButton>
              {target && <AnimatedButton className="secondary" type="button" onClick={() => onTarget('')}>Remover meta</AnimatedButton>}
            </form>
          </details>
        </GlassCard>
        <GlassCard className="journey-card prep-performance">
          <h3><GraduationCap size={19} aria-hidden="true" /> Desempenho acadêmico atual</h3>
          {score != null ? <>
            <p className="prep-number"><InterestCounter score={score} still={still} /> <small>pontos</small></p>
            <p>{preparation?.method === 'weighted' ? 'Média ponderada com pesos do processo' : 'Média simples das cinco áreas'}</p>
          </> : <p>{record ? 'Média acadêmica indisponível.' : 'Informe suas notas para acompanhar seu desempenho, se quiser.'}</p>}
          {record && <p className="journey-muted">{record.origin === 'enem' ? 'ENEM informado pelo estudante' : 'Simulado externo informado pelo estudante'}</p>}
          <ScoreForm record={record} onRecord={onRecord} />
        </GlassCard>
        <GlassCard className="journey-card prep-speed">
          <h3>Preparação para a meta</h3>
          <Gauge preparation={preparation} still={still} />
          <p>{gap == null ? 'Defina uma meta e informe as notas para comparar.' : gap > 0
            ? formatIndex(gap) + ' pontos até sua meta.' : 'Meta de nota atingida.'}</p>
          <p className="journey-muted">Proporção da meta de nota. A aprovação depende do processo seletivo.</p>
        </GlassCard>
      </div>
    </section>

    <section className="prep-section" aria-labelledby="priority-title">
      <h2 id="priority-title">O que você precisa desenvolver</h2>
      <div className="prep-priorities">
        {enemAreas.map(({ id, label, Icon, topics }) => {
          const detail = preparation?.areas.find((item) => item.id === id)
          const grade = detail?.score ?? record?.scores[id]
          const high = priorities.includes(id)
          return <GlassCard className="journey-card prep-priority" key={id} data-priority={high}>
            <h3><Icon size={19} aria-hidden="true" /> {label}</h3>
            <p className="prep-number">{grade == null ? '—' : <>{formatIndex(grade)} <small>pontos</small></>}</p>
            {grade != null && <div className="prep-area-track" role="meter" aria-label={label} aria-valuemin={0}
              aria-valuemax={1000} aria-valuenow={grade}><m.span initial={still ? false : { scaleX: 0 }}
                whileInView={{ scaleX: grade / 1000 }} viewport={{ once: true }} animate={still ? { scaleX: grade / 1000 } : undefined}
                transition={{ duration: still ? 0 : .65 }} /></div>}
            <p className="prep-priority-label">{detail?.below_minimum ? 'Abaixo do mínimo informado' :
              high ? 'Prioridade de estudo' : grade == null ? 'Preparação geral' : 'Manter a prática'}</p>
            <details className="journey-disclosure"><summary>Sugestões de estudo</summary>
              <p>Conteúdos gerais: {topics}</p>
              {detail?.weight != null && <p>Peso no processo: {formatIndex(detail.weight)}</p>}
              {detail?.minimum != null && <p>Nota mínima da área: {formatIndex(detail.minimum)}</p>}
              {detail?.possible_gain != null && <p>Uma melhora de até 50 pontos nesta área acrescentaria {formatIndex(detail.possible_gain)} à média, mantendo as demais notas.</p>}
            </details>
          </GlassCard>
        })}
      </div>
    </section>

    <GlassCard className="journey-card prep-next">
      <Compass size={25} aria-hidden="true" />
      <div><h2>Seu próximo passo</h2>
        <p>{chosenCourse ? 'Para explorar ' + chosenCourse + ', ' : ''}{priorityNames.length
          ? 'concentre parte da prática em ' + priorityNames.join(' e ') + '. Essa sugestão considera suas notas e ' + (preparation?.method === 'weighted' ? 'os pesos ou critérios oficiais disponíveis.' : 'o efeito estimado na sua média.')
          : gap != null && gap <= 0 ? 'sua média já alcança a meta escolhida. Continue praticando e confira os critérios do edital.'
          : 'use as sugestões gerais para organizar sua preparação. Os dados disponíveis não identificam dificuldades individuais por assunto.'}</p>
        {area && <p>{careerContext[area.id].study}</p>}
      </div>
    </GlassCard>
    </>}

    <InstitutionSearch course={course} area={area} state={state} city={city} onState={onState} onCity={onCity} />
    {onFinish && <footer className="prep-footer"><AnimatedButton type="button" className="secondary" onClick={onFinish}>
      <LogOut size={18} aria-hidden="true" /> Finalizar jornada
    </AnimatedButton></footer>}
  </>
}
