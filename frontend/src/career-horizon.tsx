import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import { ArrowUpRight, Compass } from 'lucide-react'
import * as m from 'motion/react-m'
import { revealSymbolLayout } from './career-impact-timing'
import { careerTheme, themeStyle } from './career-themes'
import { InterestRadar } from './interest-radar'
import type { GeneralResult, Recommendation } from './assessment-api'
import { trails, type Trail } from './trails'
import { AnimatedButton, GlassCard } from './visuals'

export const formatIndex = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

export function IndexBar({ label, score }: { label: string; score: number | null }) {
  const display = score === null ? 'Evidência insuficiente' : formatIndex(score) + ' / 100'

  return <div className="index">
    <div className="progress-caption"><span>{label}</span><strong>{display}</strong></div>
    {score !== null && <div className="progress-track index-track" role="meter" aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-valuetext={display}>
      <span className="progress-fill index-fill" style={{ '--index': score / 100 } as CSSProperties} />
    </div>}
  </div>
}

export type RankedTrail = Recommendation & { trail: Trail }

export function InterestCounter({ score, still }: { score: number; still: boolean }) {
  const [value, setValue] = useState(still ? score : 0)
  useEffect(() => {
    if (still || document.hidden) { setValue(score); return }
    let frame = 0
    const started = performance.now()
    const tick = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - started - 200) / 720))
      setValue(progress === 1 ? score : score * (1 - (1 - progress) ** 3))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [score, still])
  return <><span aria-hidden="true">{formatIndex(still ? score : value)}</span><span className="horizon-sr">{formatIndex(score)}</span></>
}

export function CareerOrbit({ trail, transfer = false }: { trail: Trail; transfer?: boolean }) {
  const Icon = trail.icons[0]
  return <div className="horizon-orbit" aria-hidden="true">
    <div className="horizon-ring ring-outer"><i /><i /></div>
    <div className="horizon-ring ring-middle"><i /></div>
    <div className="horizon-ring ring-inner"><i /></div>
    <m.span className="horizon-core" layoutId={transfer ? revealSymbolLayout(trail.id) : undefined}
      transition={{ layout: { type: 'spring', stiffness: 230, damping: 26 } }}><Icon strokeWidth={1.2} /></m.span>
  </div>
}

const dimensions: Record<string, string> = {
  R: 'Montar, testar ou trabalhar com ferramentas e materiais.',
  I: 'Pesquisar, analisar evidências e investigar problemas.',
  A: 'Criar, experimentar e expressar ideias.',
  S: 'Ajudar, ensinar e trabalhar com pessoas.',
  E: 'Liderar, negociar e mobilizar pessoas em torno de objetivos.',
  C: 'Organizar informações, seguir processos e acompanhar detalhes.',
}

export function CareerHorizon({ result, items, heading, dark, still, selection, nextArea, academicSummary, onToggle, onStart, onForget, onRestart, onOpen }: {
  result: GeneralResult; items: RankedTrail[]; heading: RefObject<HTMLHeadingElement | null>
  dark: boolean; still: boolean; selection: string[]; nextArea?: Trail
  academicSummary?: ReactNode
  onToggle: (id: string, checked: boolean) => void; onStart: () => void
  onForget: () => void; onRestart: () => void; onOpen: () => void
}) {
  const leaders = items.filter(({ rank }) => rank === 1)
  const rest = items.filter(({ rank }) => rank !== 1)
  const hero = leaders.length === 1 ? leaders[0] : undefined

  function compact(item: RankedTrail, order: number) {
    const Icon = item.trail.icons[0]
    return <m.article key={item.id} layoutId={still ? undefined : 'horizon-' + item.id} className="horizon-card"
      style={{ ...themeStyle(careerTheme(item.id), dark), '--arrival': Math.min(order, 6) * 52 + 'ms' } as CSSProperties}
      onPointerMove={(event) => {
        if (still || event.pointerType !== 'mouse') return
        const box = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty('--spot-x', event.clientX - box.left + 'px')
        event.currentTarget.style.setProperty('--spot-y', event.clientY - box.top + 'px')
      }}>
      <div className="horizon-card-top"><span className="horizon-token"><Icon size={24} aria-hidden="true" /></span>
        <span>{item.rank === 1 ? '1º lugar · Empate' : item.rank + 'º lugar'}</span></div>
      <h3>{item.trail.name}</h3><IndexBar label="Índice de interesse" score={item.score} />
      <a href={'#/resultado/' + item.id} onClick={onOpen} aria-label={'Explorar detalhes de ' + item.trail.name}>Explorar detalhes <ArrowUpRight size={16} aria-hidden="true" /></a>
    </m.article>
  }

  return <div className="career-horizon" data-still={still}>
    <header className="horizon-intro horizon-entry">
      <p className="horizon-kicker">Avaliação concluída</p>
      <h1 ref={heading} tabIndex={-1}>O futuro é feito de escolhas.</h1>
      <p>Explore os caminhos que mais despertam seu interesse.</p>
    </header>
    <section className="horizon-recommendations" aria-labelledby="recommendations">
      <h2 id="recommendations" className="horizon-sr">Áreas recomendadas para você</h2>
      {hero ? <m.article className="horizon-hero horizon-entry" layoutId={still ? undefined : 'horizon-' + hero.id}>
        <div className="horizon-hero-copy">
          <p className="horizon-kicker">01 / Maior afinidade</p>
          <h3>{hero.trail.name}</h3><p>{hero.trail.summary}</p>
          <div className="horizon-score"><strong><InterestCounter score={hero.score} still={still} /></strong><span> / 100</span></div>
          <p className="horizon-score-label">Índice de interesse</p>
          <a className="horizon-cta" href={'#/resultado/' + hero.id} onClick={onOpen}>Explorar meu caminho <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
        <CareerOrbit trail={hero.trail} transfer={!still} />
      </m.article> : leaders.length > 1 && <>
        <h3 className="horizon-subtitle">Maiores afinidades em empate</h3>
        <div className="horizon-grid">{leaders.map(compact)}</div>
      </>}
      {!!rest.length && <><h3 className="horizon-subtitle">Outras áreas recomendadas</h3>
        <div className="horizon-grid">{rest.map(compact)}</div></>}
      {!items.length && <GlassCard className="horizon-empty">
        <Compass size={28} aria-hidden="true" /><h3>Há muitos caminhos para explorar</h3>
        <p>Nenhuma área atingiu o limite experimental nesta avaliação. Conheça outras trilhas para descobrir o que desperta sua curiosidade.</p>
        <a className="primary action-link" href="#/trilhas">Explorar trilhas profissionais</a>
      </GlassCard>}
      {!!result.insufficient.length && <p className="horizon-note">Áreas com evidências insuficientes: {trails.filter(({ id }) =>
        result.insufficient.includes(id)).map(({ name }) => name).join(', ')}.</p>}
    </section>
    {academicSummary}
    <details className="horizon-profile glass-card horizon-entry">
      <summary>Meu perfil de interesses RIASEC</summary>
      <div className="horizon-profile-content">
        <InterestRadar dimensions={result.dimensions} />
        <div>
          <p>O radar mostra seus interesses declarados em seis dimensões. Os índices não avaliam habilidades profissionais.</p>
          {!!result.unknown && <p>{result.unknown} atividades marcadas como desconhecidas ficaram fora do cálculo.</p>}
          <div className="horizon-dimensions">{result.dimensions.map(({ id, label, score }) => <div key={id}>
            <IndexBar label={label} score={score} /><p>{dimensions[id]}</p>
          </div>)}</div>
        </div>
      </div>
    </details>
    {!!result.exploration?.length && <section className="horizon-exploration">
      <h2>Áreas que vale a pena explorar</h2>
      <div className="horizon-grid">{result.exploration.map(({ id, score }) => {
        const trail = trails.find((item) => item.id === id)
        return trail && <GlassCard className="horizon-card" key={id} style={themeStyle(careerTheme(id), dark)}>
          <h3>{trail.name}</h3><IndexBar label="Índice de interesse" score={score} />
          <div className="result-actions"><a href={'#/trilhas/' + id}>Conhecer a trilha</a><a href={'#/aprofundar/' + id}>Aprofundar</a></div>
        </GlassCard>
      })}</div>
    </section>}
    <footer className="horizon-footer horizon-entry">
      {!!items.length && <details className="horizon-profile glass-card">
        <summary>Planejar aprofundamentos{selection.length ? ' (' + selection.length + ')' : ''}</summary>
        <fieldset className="area-selection"><legend>Selecione áreas para aprofundar</legend>
          {items.map(({ id, trail }) => <label className="selection" key={id}><input type="checkbox" checked={selection.includes(id)}
            onChange={(event) => onToggle(id, event.target.checked)} /> Adicionar {trail.name} à seleção de aprofundamento</label>)}
        </fieldset>
        {!!selection.length && <AnimatedButton className="primary" onClick={onStart}>Começar aprofundamento ({selection.length})</AnimatedButton>}
      </details>}
      <div className="result-actions">
        {nextArea && <a className="primary action-link" href={'#/aprofundar/' + nextArea.id}>Continuar em {nextArea.name}</a>}
        <a className="primary action-link" href="#/jornada">Iniciar preparação universitária</a>
        <a className="secondary action-link" href="#/trilhas">Explorar outras áreas profissionais</a>
        <AnimatedButton className="secondary" type="button" onClick={onRestart}>Reiniciar avaliação</AnimatedButton>
        <button className="horizon-link-button" type="button" onClick={onForget}>Apagar resultados desta aba</button>
      </div>
    </footer>
  </div>
}
