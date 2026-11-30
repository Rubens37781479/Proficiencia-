import { memo } from 'react'
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { useIsPresent } from 'motion/react'
import * as m from 'motion/react-m'
import { trails } from './trails'

const lanes = [4, 91, 19, 76, 9, 85, 24, 70, 1, 95, 31, 64, 13]

export const FloatingCareerIcons = memo(function FloatingCareerIcons() {
  return <div className="floating-items" aria-hidden="true">
    {trails.map(({ id, icons }, index) => {
      const Icon = icons[index % icons.length]
      const style = {
        '--lane': lanes[index] + '%',
        '--size': (32 + index * 17 % 47) + 'px',
        '--speed': (22 + index * 7 % 21) + 's',
        '--delay': -(2 + index * 13 % 32) + 's',
        '--alpha': (19 + index * 7 % 20) / 100,
        '--rotation': (index % 2 ? 22 : -24) + 'deg',
        '--drift': (index % 2 ? -22 : 22) + 'px',
      } as CSSProperties

      return <span className="floating-item" key={id} style={style}>
        <Icon strokeWidth={1.15} />
      </span>
    })}
  </div>
})

export function AuroraBackground() {
  return <div className="aurora" aria-hidden="true">
    <span className="aurora-blue" />
    <span className="aurora-violet" />
    <span className="aurora-cyan" />
  </div>
}

export function AnimatedBackground({ paused }: { paused: boolean }) {
  return <div className="scene-backdrop" data-paused={paused} aria-hidden="true">
    <div className="scene-viewport">
      <AuroraBackground />
      <div className="scene-texture" />
      <FloatingCareerIcons />
    </div>
  </div>
}

export function GlassCard({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={'glass-card ' + className} />
}

export function AnimatedButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={'animated-button ' + className} />
}

export function AnimatedProgressBar({ answered, total }: { answered: number; total: number }) {
  const percentage = Math.round(answered / total * 100)

  return <div className="progress-group">
    <div className="progress-caption"><span>Progresso</span><span>{percentage}%</span></div>
    <div className="progress-track" role="progressbar" aria-label="Perguntas respondidas" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered} aria-valuetext={answered + ' de ' + total + ' perguntas respondidas'}>
      <span className="progress-fill" style={{ transform: 'scaleX(' + answered / total + ')' }} />
    </div>
  </div>
}

export function PageTransition({ children, reducedMotion, direction = 1 }: {
  children: ReactNode
  reducedMotion: boolean
  direction?: number
}) {
  const present = useIsPresent()

  return <m.div
    inert={!present}
    aria-hidden={!present || undefined}
    custom={direction}
    variants={{
      enter: (entryDirection: number) => ({ opacity: 0, x: 15 * entryDirection }),
      active: { opacity: 1, x: 0 },
      leave: (exitDirection: number) => ({ opacity: 0, x: -10 * exitDirection }),
    }}
    initial={reducedMotion ? false : "enter"}
    animate="active"
    exit={reducedMotion ? undefined : "leave"}
    transition={{ duration: reducedMotion ? 0 : .18, ease: 'easeOut' }}
  >{children}</m.div>
}


