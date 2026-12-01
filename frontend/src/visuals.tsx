import { memo } from 'react'
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { AnimatePresence, LazyMotion, domAnimation, useIsPresent, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { trails } from './trails'
import { particle, useParticleCount } from './particles'
import { careerTheme, themeStyle, type CareerThemeConfig } from './career-themes'

const groups = trails.map((trail) => careerTheme(trail.id)?.icons ?? trail.icons)
const institutionalIcons = Array.from({ length: Math.max(...groups.map((icons) => icons.length)) },
  (_, round) => groups.map((icons) => icons[round % icons.length])).flat()

export const FloatingCareerIcons = memo(function FloatingCareerIcons({ icons = institutionalIcons, richer }: {
  icons?: CareerThemeConfig['icons']
  richer?: boolean
}) {
  const baseCount = useParticleCount()
  const count = richer && baseCount >= 70 ? Math.min(152, baseCount + 8) : baseCount
  return <div className="floating-items" aria-hidden="true">
    {Array.from({ length: count }, (_, index) => {
      const Icon = icons[(index + (icons === institutionalIcons ? 0 : Math.floor(index / icons.length))) % icons.length]
      return <span className="floating-item" key={index} style={particle(index, count) as CSSProperties}>
        <Icon strokeWidth={1.2} />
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

export function AnimatedBackground({ paused, theme, dark, dimmed, wave, richer }: {
  paused: boolean; theme?: CareerThemeConfig; dark: boolean; dimmed?: boolean; wave?: boolean; richer?: boolean
}) {
  const reduced = useReducedMotion() || paused
  return <div className="scene-backdrop" data-paused={paused} data-dimmed={dimmed} aria-hidden="true">
    <div className="scene-viewport">
      <LazyMotion features={domAnimation} strict>
        <AnimatePresence initial={false} custom={wave}>
          <m.div className="scene-layer" key={(theme?.id ?? 'institutional') + dark}
            style={themeStyle(theme, dark)} data-theme-layer={theme?.id ?? 'institutional'} data-color-mode={dark ? 'dark' : 'light'}
            initial={reduced ? false : wave ? { clipPath: 'inset(100% 0 0 0)' } : { opacity: 0 }}
            animate={{ opacity: 1, clipPath: 'inset(0% 0 0 0)' }}
            variants={{ leave: (sweeping: boolean) => ({ opacity: 0, transition: { duration: reduced ? 0 : .36, delay: !reduced && sweeping ? .9 : 0 } }) }}
            exit="leave" transition={{ duration: reduced ? 0 : wave ? .9 : .36, ease: 'easeInOut' }}>
            <AuroraBackground />
            <div className="scene-texture" />

          </m.div>
        </AnimatePresence>
        <AnimatePresence initial={false}>
          <m.div className="scene-icons" key={theme?.id ?? 'institutional'}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : .3 }}>
            <FloatingCareerIcons icons={theme?.icons} richer={richer} />
          </m.div>
        </AnimatePresence>
      </LazyMotion>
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
