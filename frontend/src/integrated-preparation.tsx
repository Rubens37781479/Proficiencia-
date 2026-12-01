import { useId, useRef } from 'react'
import { useInView } from 'motion/react'
import * as m from 'motion/react-m'
import { BookOpen, Calculator, FlaskConical, Landmark, PenLine, Target } from 'lucide-react'
import type { AcademicReport, StudyArea } from './assessment-api'
import { formatIndex, InterestCounter } from './career-horizon'
import { GlassCard } from './visuals'

const icons = { matematica: Calculator, natureza: FlaskConical, linguagens: BookOpen, humanas: Landmark, redacao: PenLine }
const materials = 'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacoes-e-exames-educacionais/enem/provas-e-gabaritos'

function Ipu({ score, still }: { score: number | null; still: boolean }) {
  const view = useRef<HTMLDivElement>(null)
  const visible = useInView(view, { once: true })
  const gradient = useId()
  return <div className="ipu-gauge" ref={view}>
    {score == null ? <p>IPU indisponível com as respostas atuais.</p> : <>
      <svg viewBox="0 0 112 112" aria-hidden="true">
        <defs><linearGradient id={gradient}><stop stopColor="var(--trail, #526be2)" />
          <stop offset="1" stopColor="var(--career-secondary, #834de4)" /></linearGradient></defs>
        <circle cx="56" cy="56" r="46" fill="none" stroke="var(--border)" strokeWidth="9" />
        <m.circle cx="56" cy="56" r="46" fill="none" stroke={'url(#' + gradient + ')'} strokeWidth="9"
          strokeLinecap="round" transform="rotate(-90 56 56)" initial={false}
          animate={{ pathLength: still || visible ? score / 100 : 0 }} transition={{ duration: still ? 0 : .85, ease: 'easeOut' }} />
      </svg>
      <div><strong><InterestCounter score={score} still={still || !visible} /></strong><span>IPU / 100</span></div>
    </>}
  </div>
}

export function IntegratedPreparation({ report, still, adjusted, weighted, pedagogical, course, affinity, summary }: {
  report: AcademicReport; still: boolean; adjusted?: StudyArea[]; weighted?: boolean; pedagogical?: boolean
  course?: string; affinity?: string; summary?: boolean
}) {
  const areas = adjusted?.map((row) => {
    const original = report.areas.find(({ id }) => id === row.id)
    return original ? { ...original, ...row } : undefined
  }).filter((item) => item !== undefined) ?? report.areas
  const focus = areas.filter(({ topics, priority }) => topics.length && priority != null && priority > 0).slice(0, 2)
  const topics = [...new Set(focus.flatMap((area) => area.topics.slice(0, 2)))]
  const strongest = areas.filter(({ strengths, score }) => score != null && score >= 80 && strengths.length)
  const intro = course ? 'Para explorar ' + course + ', ' : affinity ? 'Na sua exploração de ' + affinity + ', ' : ''
  const nextStep = topics.length
    ? intro + 'comece revisando ' + topics.join(', ').toLocaleLowerCase('pt-BR') + '. Esses conteúdos apareceram em questões com respostas incorretas.'
    : intro + 'use os materiais do Inep para ampliar sua prática. A avaliação atual não aponta conteúdos específicos para reforço prioritário.'

  return <section className="integrated-prep" data-still={still} aria-label="Sua preparação universitária">
    <GlassCard className="journey-card ipu-summary">
      <Ipu score={report.ipu} still={still} />
      <div><h2>Sua preparação universitária</h2>
        <p>{report.answered} de {report.total} questões acadêmicas avaliadas</p>
        {report.status !== 'complete' && <p>{report.status === 'partial' ? 'Avaliação parcial' : 'Dados insuficientes para o IPU'}</p>}
        <p>{strongest.length ? 'Bom desempenho observado em ' + strongest.map(({ label }) => label).join(', ') + '.' :
          'A avaliação ainda não destacou uma área como ponto forte.'}</p>
        {!!focus.length && <p>Áreas para priorizar: {focus.map(({ label }) => label).join(', ')}.</p>}
        <p className="journey-muted">Indicador experimental desta avaliação. A escala não corresponde à nota do ENEM. As questões de redação avaliam competências em itens objetivos.</p>
        {summary && <a className="secondary action-link" href="#/jornada">Ver prioridades na Minha Jornada</a>}
      </div>
    </GlassCard>
    {!summary && <>
      <section className="prep-section" aria-label="O que você precisa desenvolver">
        <h2>O que você precisa desenvolver</h2>
        <p className="journey-muted ipu-weight-note">{weighted
          ? 'Prioridades ajustadas pelos pesos oficiais da referência escolhida.'
          : pedagogical ? 'Prioridades ajustadas com sugestões pedagógicas para seu objetivo.'
          : 'Prioridades calculadas com pesos iguais.'}</p>
        <div className="prep-priorities">{areas.map((area) => {
          const Icon = icons[area.id as keyof typeof icons] ?? Target
          return <GlassCard className="journey-card prep-priority" data-priority={area.classification === 'Prioridade alta'} key={area.id}>
            <h3><Icon size={19} aria-hidden="true" /> {area.label}</h3>
            <p className="prep-priority-label">{area.classification}</p>
            <p>{area.correct} acertos em {area.answered} respostas válidas · {area.total} questões na área</p>
            {area.score != null && <>
              <p className="prep-number">{formatIndex(area.score)}%</p>
              <div className="prep-area-track" role="meter" aria-label={area.label} aria-valuemin={0} aria-valuemax={100}
                aria-valuenow={area.score}><m.span initial={still ? false : { scaleX: 0 }}
                  whileInView={{ scaleX: area.score / 100 }} viewport={{ once: true }}
                  animate={still ? { scaleX: area.score / 100 } : undefined} transition={{ duration: still ? 0 : .65 }} /></div>
            </>}
            <details className="journey-disclosure"><summary>Conteúdos e respostas</summary>
              <p>{area.topics.length ? 'Para revisar: ' + area.topics.join(', ') + '.' :
                'Sugestão geral: pratique com as questões dessa área no acervo do Inep.'}</p>
              {!!area.strengths.length && <p>Acertos observados em {area.strengths.join(', ')}.</p>}
              {area.relative_weight != null && <p>Peso relativo na prioridade: {formatIndex(area.relative_weight * 100)}%.</p>}
              <ul className="ipu-feedback">{report.feedback.filter((item) => item.area === area.id && item.answered).map((item) =>
                <li key={item.id}><strong>{item.prompt}</strong><p>{item.correct ? 'Acerto' : 'Para revisar'} · {item.expected}</p>
                  <p>{item.explanation}</p></li>)}</ul>
            </details>
          </GlassCard>
        })}</div>
      </section>
      <GlassCard className="journey-card prep-next">
        <Target size={24} aria-hidden="true" />
        <div><h2>Seu próximo passo</h2><p>{nextStep.charAt(0).toUpperCase() + nextStep.slice(1)}</p>
          {report.declared && <p>Você relatou querer praticar {report.declared}. Essa percepção complementa o resultado das questões.</p>}
          {!!report.habits.length && <ul className="ipu-feedback">{report.habits.map((tip) => <li key={tip}>{tip}</li>)}</ul>}
          <a href={materials} target="_blank" rel="noreferrer">Provas e gabaritos do Inep</a>
        </div>
      </GlassCard>
    </>}
  </section>
}
