import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Compass } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { trails, type Trail } from './trails'
import { careerTheme } from './career-themes'
import { CareerBurst } from './career-burst'
import { impactStages, impactTiming, iconIntervals, revealSymbolLayout, type ImpactStage } from './career-impact-timing'
import './career-impact.css'

export type Leader = { trail: Trail; score: number }

function symbolColor(trail: Trail, dark: boolean) {
  const theme = careerTheme(trail.id)
  return dark ? theme?.accent : theme?.primary
}

function Orbit({ root, dark }: { root: React.RefObject<HTMLDivElement | null>; dark: boolean }) {
  return <div className="impact-orbit" ref={root} aria-hidden="true">
    {trails.map((trail, index) => {
      const Icon = trail.icons[0]
      return <span key={trail.id} data-orbit-icon style={{
        '--turn': (360 / trails.length * index + 14) + 'deg',
        '--orbit-scale': .72 + (index * 11 % 9) * .05,
        color: symbolColor(trail, dark),
      } as CSSProperties}><Icon size={29} strokeWidth={1.5} /></span>
    })}
  </div>
}

export function CareerRevealAnimation({ leaders, simplified, dark, onWave, onComplete }: {
  leaders: Leader[]; simplified: boolean; dark: boolean; onWave: () => void; onComplete: () => void
}) {
  const orbit = useRef<HTMLDivElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const [stage, setStage] = useState<ImpactStage>('orbit')
  const [symbol, setSymbol] = useState(0)
  const [calmed, setCalmed] = useState(simplified)
  const still = simplified || calmed
  const winner = leaders.length === 1 ? leaders[0].trail : undefined
  const showResult = still || stage === 'result'
  const launched = stage === 'approach' || stage === 'burst' || stage === 'result'
  const central = showResult || launched ? winner : trails[symbol]
  const Icon = central?.icons[0] ?? Compass
  const brief = leaders.length > 1 ? 'Suas maiores afinidades profissionais'
    : leaders.length ? 'Sua maior afinidade profissional' : 'Há muitos caminhos para explorar'
  const message = showResult ? brief : stage === 'orbit' ? 'Descobrindo suas afinidades...' : 'Seu futuro está tomando forma...'

  useEffect(() => { skip.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    if (simplified) setCalmed(true)
  }, [simplified])

  useEffect(() => {
    const stopIfHidden = () => { if (document.hidden) onComplete() }
    document.addEventListener('visibilitychange', stopIfHidden)
    const timers: number[] = []
    const schedule = (run: () => void, time: number) => timers.push(window.setTimeout(run, time))

    if (still) {
      schedule(onComplete, impactTiming.still)
    } else {
      let cursor = 0
      iconIntervals.forEach((interval, index) => {
        cursor += interval
        schedule(() => setSymbol(index + 1), cursor)
      })
      for (const part of impactStages.slice(1)) {
        schedule(() => {
          setStage(part)
          if (part === 'result' && winner) onWave()
        }, impactTiming[part as Exclude<ImpactStage, 'orbit'>])
      }
      schedule(onComplete, impactTiming.end)
    }
    stopIfHidden()
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      document.removeEventListener('visibilitychange', stopIfHidden)
    }
  }, [still, winner, onComplete, onWave])

  return <section className="career-reveal impact-reveal" aria-label="Revelação vocacional"
    data-stage={showResult ? 'result' : stage} data-still={still} style={{
      '--impact-converge': impactTiming.approach - impactTiming.converge + 'ms',
      '--impact-retreat': impactTiming.approach - impactTiming.retreat + 'ms',
      '--impact-approach': impactTiming.burst - impactTiming.approach + 'ms',
    } as CSSProperties}>
    <p className="reveal-status" role="status">{showResult ? [brief, ...leaders.map(({ trail }) => trail.name)].join('. ') : message}</p>
    {!still && <>
      <Orbit root={orbit} dark={dark} />
      <div className="impact-ambient" aria-hidden="true" />
      <div className="impact-perspective" aria-hidden="true" />
      {(stage === 'burst' || stage === 'result') && orbit.current && <>
        <CareerBurst roots={orbit.current} dark={dark} />
        <div className="impact-shockwaves" aria-hidden="true"><i /><i /><i /></div>
      </>}
    </>}
    <div className="impact-main">
      {(!showResult || winner) && <div className="impact-depth" aria-hidden="true" style={{ color: central ? symbolColor(central, dark) : undefined }}>
        <m.span className="impact-transfer" layoutId={!still && showResult && winner ? revealSymbolLayout(winner.id) : undefined}
          transition={{ layout: { type: 'spring', stiffness: 230, damping: 26 } }}>
          <span className="impact-motion">
            <AnimatePresence initial={false} mode="popLayout">
              <m.span className="impact-icon" key={central?.id ?? 'neutral'} initial={still ? false : { opacity: 0, scale: .73, rotateY: -44, filter: 'blur(5px)' }}
                animate={{ opacity: 1, scale: 1, rotateY: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: .82, rotateY: 37, filter: 'blur(3px)' }}
                transition={{ duration: still ? 0 : stage === 'orbit' ? .12 : .22 }}>
                <Icon strokeWidth={1.28} />
              </m.span>
            </AnimatePresence>
          </span>
        </m.span>
        {showResult && !still && <span className="impact-sparks"><i /><i /><i /></span>}
      </div>}
      <m.div className="impact-copy" key={message} initial={still ? false : { opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: still ? 0 : .3 }}>
        <h1>{message}</h1>
        {showResult && (leaders.length > 0 ? <ul className={'impact-leaders' + (winner ? ' impact-single' : '')}>
          {leaders.map(({ trail, score }) => {
            const Symbol = trail.icons[0]
            return <li key={trail.id}>
              {!winner && <Symbol size={33} strokeWidth={1.35} style={{ color: symbolColor(trail, dark) }} aria-hidden="true" />}
              <strong>{trail.name}</strong>
              <span>{score.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} / 100</span>
            </li>
          })}
        </ul> : <p>Você pode explorar as trilhas no seu ritmo e descobrir atividades que despertem sua curiosidade.</p>)}
      </m.div>
    </div>
    <button className="secondary reveal-skip" ref={skip} type="button" onClick={onComplete}>Pular animação</button>
  </section>
}
