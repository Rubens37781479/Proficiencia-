import { useState } from 'react'
import type { RefObject } from 'react'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import * as m from 'motion/react-m'
import type { AreaMetadata, GeneralResult } from './assessment-api'
import { careerDetails } from './career-details'
import { careerContext } from './career-context'
import { CareerPractice } from './career-practice'
import { IndexBar, formatIndex, type RankedTrail } from './career-horizon'

const tabs = ['Visão geral', 'Cursos superiores', 'Carreiras', 'Especializações', 'Atividades', 'Habilidades', 'Preparação universitária']

function Entries({ items }: { items: readonly string[] }) {
  return items.length ? <ul className="horizon-entries">{items.map((item) => <li key={item}>{item}</li>)}</ul>
    : <p>Essas informações estão indisponíveis no momento.</p>
}

export function HorizonDetails({ item, result, choices, metadata, heading, still, supplement }: {
  item: RankedTrail; result: GeneralResult; choices: string[]; metadata?: AreaMetadata
  heading: RefObject<HTMLHeadingElement | null>; still: boolean; supplement: boolean
}) {
  const [active, setActive] = useState(0)
  const { trail, evidence } = item
  const Icon = trail.icons[0]
  const details = careerDetails[trail.id]
  const context = careerContext[trail.id]

  return <div className="horizon-details" data-still={still}>
    <a className="horizon-back" href="#/resultado"><ArrowLeft size={18} aria-hidden="true" /> Voltar aos resultados</a>
    <m.div layoutId={still ? undefined : 'horizon-' + trail.id} className="horizon-detail-shell">
      <header className="horizon-detail-heading">
        <span className="horizon-token"><Icon size={32} aria-hidden="true" /></span>
        <div><p className="horizon-kicker">{item.rank}º lugar · Índice de interesse</p>
          <h1 ref={heading} tabIndex={-1}>{trail.name}</h1></div>
        <strong className="horizon-detail-score">{formatIndex(item.score)} <small>/ 100</small></strong>
      </header>
      <div className="horizon-tab-scroll">
        <div className="horizon-tabs" role="tablist" aria-label="Detalhes da área">
          {tabs.map((label, index) => <button key={label} id={'horizon-tab-' + index}
            role="tab" type="button" aria-selected={index === active} aria-controls="horizon-tab-panel"
            tabIndex={index === active ? 0 : -1} onClick={() => setActive(index)} onKeyDown={(event) => {
              const selected = event.key === 'ArrowRight' ? (index + 1) % tabs.length
                : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
                : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : undefined
              if (selected === undefined) return
              event.preventDefault()
              setActive(selected)
              document.getElementById('horizon-tab-' + selected)?.focus()
            }}>{label}</button>)}
        </div>
      </div>
      <div id="horizon-tab-panel" role="tabpanel" aria-labelledby={'horizon-tab-' + active} tabIndex={0}>
        <m.div className="horizon-panel-content" key={active} initial={still ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }} transition={{ duration: still ? 0 : .22 }}>
          {active === 0 && <>
            <p>{trail.summary}</p><h2>Por que esta área apareceu?</h2>
            <p>O índice combina os interesses que você declarou nas atividades desta área com as dimensões RIASEC relacionadas.</p>
            {!!item.dimensions.length && <p>Dimensões consideradas: {item.dimensions.map((id) =>
              result.dimensions.find((dimension) => dimension.id === id)?.label ?? id).join(', ')}.</p>}
            <div className="horizon-summary-bars">
              <IndexBar label="Atividades da área" score={item.direct_score} />
              <IndexBar label="Perfil relacionado" score={item.profile_score} />
            </div>
            {!!evidence.length && <ul className="horizon-entries">{evidence.map(({ id, prompt, value }) =>
              <li key={id}>{prompt} <strong>{choices[value]}</strong></li>)}</ul>}
          </>}
          {active === 1 && <><h2>Cursos superiores</h2><Entries items={trail.courses} /></>}
          {active === 2 && <><h2>Carreiras relacionadas</h2><p>{context.routine}</p><p>{context.settings}</p><Entries items={details.careers} /></>}
          {active === 3 && <><h2>Especializações e campos de atuação</h2><Entries items={metadata?.specialties ?? []} /></>}
          {active === 4 && <><h2>Atividades da área</h2><Entries items={details.activities} /><CareerPractice key={trail.id} trail={trail} /></>}
          {active === 5 && <><h2>Habilidades associadas à área</h2><Entries items={metadata?.skills ?? []} /></>}
          {active === 6 && <><h2>Preparação universitária</h2><p>{context.study}</p>
            <a className="primary action-link" href="#/jornada">Abrir Minha Jornada <ArrowUpRight size={16} aria-hidden="true" /></a></>}
        </m.div>
      </div>
      <div className="horizon-detail-actions">
        <a className="primary action-link" href={'#/aprofundar/' + trail.id}>Aprofundar em {trail.name}</a>
        {supplement && <a className="secondary action-link" href={'#/aprofundamento/' + trail.id}>Ver aprofundamento</a>}
        <a className="secondary action-link" href={'#/trilhas/' + trail.id}>Conhecer a trilha</a>
      </div>
    </m.div>
  </div>
}
