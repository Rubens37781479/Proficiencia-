import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Compass } from 'lucide-react'
import { LazyMotion, domAnimation } from 'motion/react'
import * as m from 'motion/react-m'
import { trails, type Trail } from './trails'
import { careerTheme } from './career-themes'
import { CareerBurst } from './career-burst'

const timing = { orbit: 380, burst: 2270, reveal: 3060, end: 4650, still: 1350 }

export type Leader = { trail: Trail; score: number }

export function CareerRevealAnimation({ leaders, simplified, dark, onWave, onComplete }: {
  leaders: Leader[]
  simplified: boolean
  dark: boolean
  onWave: () => void
  onComplete: () => void
}) {
  const orbit = useRef<HTMLDivElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const [burst, setBurst] = useState(false)
  const [visible, setVisible] = useState(simplified)
  const brief = leaders.length > 1 ? 'Suas maiores afinidades profissionais'
    : leaders.length ? 'Sua maior afinidade profissional' : 'Há muitos caminhos para explorar'

  useEffect(() => {
    skip.current?.focus({ preventScroll: true })
    const stopIfHidden = () => { if (document.hidden) onComplete() }
    document.addEventListener('visibilitychange', stopIfHidden)
    const timers = simplified ? [window.setTimeout(onComplete, timing.still)] : [
      window.setTimeout(() => setBurst(true), timing.burst),
      window.setTimeout(() => { setVisible(true); onWave() }, timing.reveal),
      window.setTimeout(onComplete, timing.end),
    ]
    stopIfHidden()
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', stopIfHidden)
    }
  }, [simplified, onComplete, onWave])

  const showLeaders = simplified || visible
  return <section className="career-reveal" aria-label="Revelação vocacional" data-stage={showLeaders ? 'result' : burst ? 'burst' : 'orbit'}>
    <p className="reveal-status" role="status">{showLeaders ? [brief, ...leaders.map(({ trail }) => trail.name)].join(". ") : "Descobrindo suas afinidades"}</p>
    {!simplified && <>
      <div className="reveal-orbit" ref={orbit} aria-hidden="true" style={{
        '--orbit-delay': timing.orbit + 'ms', '--orbit-duration': timing.burst - timing.orbit + 'ms',
      } as CSSProperties}>
        {trails.map((trail, index) => {
          const theme = careerTheme(trail.id)
          const Icon = trail.icons[0]
          return <span key={trail.id} data-orbit-icon style={{
            '--turn': 360 / trails.length * index + 'deg',
            color: dark ? theme?.accent : theme?.primary,
          } as CSSProperties}><Icon size={26} strokeWidth={1.6} /></span>
        })}
      </div>
      {burst && orbit.current && <>
        <CareerBurst roots={orbit.current} dark={dark} />
        <div className="reveal-pulse" aria-hidden="true" />
      </>}
    </>}
    {!showLeaders ? <div className="reveal-mark">
      <span className="mark"><Compass size={35} aria-hidden="true" /></span>
      <h1>Descobrindo suas afinidades...</h1>
    </div> : <LazyMotion features={domAnimation} strict>
      <m.div className="reveal-outcome" initial={simplified ? false : { scale: .84, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 235, damping: 22 }}>
        <h1>{brief}</h1>
        {leaders.length ? <ul className="reveal-leaders">{leaders.map(({ trail, score }) => {
          const Icon = trail.icons[0]
          const theme = careerTheme(trail.id)
          return <li key={trail.id}>
            <span className="reveal-emblem" style={{ color: dark ? theme?.accent : theme?.primary }}>
              <Icon size={31} aria-hidden="true" />
            </span>
            <strong>{trail.name}</strong>
            <span>{score.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} / 100</span>
          </li>
        })}</ul> : <p>Você pode explorar as trilhas no seu ritmo e descobrir atividades que despertem sua curiosidade.</p>}
      </m.div>
    </LazyMotion>}
    <button className="secondary reveal-skip" ref={skip} type="button" onClick={onComplete}>Pular animação</button>
  </section>
}
