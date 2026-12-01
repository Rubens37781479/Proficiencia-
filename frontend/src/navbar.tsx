import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { BookOpen, ChartColumn, Compass, GraduationCap, House, LogOut, Menu, Moon, Pause, Play, Sun, X } from 'lucide-react'
import { AnimatePresence, MotionConfig, useIsPresent, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { AnimatedButton } from './visuals'

export type PageSection = 'home' | 'trails' | 'result' | 'assessment' | 'journey'
type Stage = 'initial' | 'assessment' | 'reveal' | 'result'

const publicLinks = [
  { id: 'home', label: 'Início', href: '#', Icon: House },
  { id: 'trails', label: 'Trilhas profissionais', href: '#/trilhas', Icon: BookOpen },
]
const resultLinks = [
  { id: 'journey', label: 'Minha Jornada', href: '#/jornada', Icon: GraduationCap },
  { id: 'result', label: 'Meu resultado', href: '#/resultado', Icon: ChartColumn },
]

function IslandNavigation({ active, route, completed, close, still, open }: {
  active: PageSection
  route: string
  completed: boolean
  close: () => void
  still: boolean
  open: boolean
}) {
  const present = useIsPresent()
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    if (open && present) nav.current?.querySelector('a')?.focus()
  }, [open, present])

  return <nav ref={nav} className="nav-links" id={completed ? 'result-navigation' : 'initial-navigation'}
    aria-label="Navegação principal" inert={!present}>
    {(completed ? resultLinks : publicLinks).map(({ id, label, href, Icon }) => <a key={id} href={href}
      aria-current={active === id ? (route === href || (id === 'home' && !route) ? 'page' : 'location') : undefined}
      onClick={close}>
      {active === id && <m.span layoutId={still ? undefined : 'active-navigation'} className="nav-indicator" aria-hidden="true" />}
      <Icon size={17} aria-hidden="true" />{label}
    </a>)}
  </nav>
}

export function Navbar({ active, stage, progress, dark, paused, route, style, onTheme, onPause, onAbandon, onFinish }: {
  active: PageSection
  stage: Stage
  progress?: { answered: number; total: number }
  dark: boolean
  paused: boolean
  route: string
  style?: CSSProperties
  onTheme: () => void
  onPause: () => void
  onAbandon: () => void
  onFinish: () => void
}) {
  const [openStage, setOpenStage] = useState<Stage>()
  const [scrolled, setScrolled] = useState(() => window.scrollY > 12)
  const reduced = useReducedMotion()
  const still = paused || !!reduced
  const menuButton = useRef<HTMLButtonElement>(null)
  const hasNavigation = stage === 'initial' || stage === 'result'
  const menuOpen = hasNavigation && openStage === stage
  const close = () => setOpenStage(undefined)

  useEffect(() => close(), [route, stage])
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  const layout = still ? false : 'position'
  const fade = { opacity: 0, y: still ? 0 : -4 }
  const fadeTransition = { duration: still ? 0 : .18 }
  const brand = <><span className="mark"><Compass size={22} aria-hidden="true" /></span><span className="brand-name">Proficiência</span></>
  const percentage = progress ? Math.round(progress.answered / progress.total * 100) : undefined

  return <MotionConfig reducedMotion={still ? 'always' : 'user'} transition={{ type: 'spring', stiffness: 390, damping: 35 }}>
    <div className="island-slot" style={style}>
      <m.header layout={!still} className="top" data-stage={stage} data-scrolled={scrolled} data-menu-open={menuOpen}
        data-still={still} aria-label="Proficiência" onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            close()
            menuButton.current?.focus()
          }
        }}>
        {stage === 'initial' ? <m.a layout={layout} className="brand" href="#" onClick={close}>{brand}</m.a>
          : stage !== 'reveal' && <m.span layout={layout} className="brand">{brand}</m.span>}
        <AnimatePresence initial={false} mode="popLayout">
          {hasNavigation && <m.div key={stage} className="island-navigation" layout={layout}
            initial={fade} animate={{ opacity: 1, y: 0 }} exit={fade} transition={fadeTransition}>
            <IslandNavigation active={active} route={route} completed={stage === 'result'} close={close} still={still} open={menuOpen} />
          </m.div>}
          {stage === 'assessment' && <m.div key="assessment" className="island-status" layout={layout}
            initial={fade} animate={{ opacity: 1, y: 0 }} exit={fade} transition={fadeTransition}>
            <span>Descobrindo seu futuro</span>
            {progress && <div className="island-progress">
              <div className="island-track" role="progressbar" aria-label="Progresso da avaliação no cabeçalho"
                aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.answered}
                aria-valuetext={progress.answered + ' de ' + progress.total + ' respostas'}>
                <m.span initial={false} animate={{ scaleX: progress.answered / progress.total }}
                  transition={still ? { duration: 0 } : undefined} />
              </div>
              <span aria-hidden="true">{percentage}%</span>
            </div>}
          </m.div>}
        </AnimatePresence>
        <m.div layout={layout} className="top-actions">
          {stage === 'result' && <AnimatedButton className="toggle island-finish" type="button"
            aria-label="Finalizar jornada" title="Finalizar jornada" onClick={onFinish}><LogOut size={18} aria-hidden="true" />
            <span>Finalizar jornada</span></AnimatedButton>}
          {stage === 'assessment' && <AnimatedButton className="toggle island-abandon" type="button"
            aria-label="Abandonar avaliação" title="Abandonar avaliação" onClick={onAbandon}><LogOut size={18} aria-hidden="true" /></AnimatedButton>}
          <AnimatedButton className="toggle" type="button" aria-label="Pausar animações de fundo"
            title={paused ? 'Retomar animações de fundo' : 'Pausar animações de fundo'} aria-pressed={paused} onClick={onPause}>
            {paused ? <Play size={19} aria-hidden="true" /> : <Pause size={19} aria-hidden="true" />}
          </AnimatedButton>
          <AnimatedButton className="toggle" type="button" aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'} onClick={onTheme}>
            {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </AnimatedButton>
          {hasNavigation && <button className="toggle menu-toggle" ref={menuButton} type="button" aria-expanded={menuOpen}
            aria-controls={stage === 'result' ? 'result-navigation' : 'initial-navigation'}
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} onClick={() => setOpenStage(menuOpen ? undefined : stage)}>
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>}
        </m.div>
      </m.header>
    </div>
  </MotionConfig>
}
