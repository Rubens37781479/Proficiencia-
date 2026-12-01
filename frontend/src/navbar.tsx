import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChartColumn, Compass, GraduationCap, House, Menu, Moon, Pause, Play, Sun, X } from 'lucide-react'
import { domMax, LazyMotion, MotionConfig, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { AnimatedButton } from './visuals'

export type PageSection = 'home' | 'trails' | 'result' | 'assessment' | 'journey'

export function Navbar({ active, hasResult, dark, paused, route, onTheme, onPause }: {
  active: PageSection
  hasResult: boolean
  dark: boolean
  paused: boolean
  route: string
  onTheme: () => void
  onPause: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => window.scrollY > 12)
  const reduced = useReducedMotion()
  const menuButton = useRef<HTMLButtonElement>(null)

  useEffect(() => setMenuOpen(false), [route])
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  const links = [
    { id: 'home', label: 'Início', href: '#', Icon: House },
    { id: 'trails', label: 'Trilhas profissionais', href: '#/trilhas', Icon: BookOpen },
    { id: 'journey', label: 'Minha Jornada', href: '#/jornada', Icon: GraduationCap },
    ...(hasResult ? [{ id: 'result', label: 'Meu resultado', href: '#/resultado', Icon: ChartColumn }] : []),
  ]

  return <LazyMotion features={domMax} strict><MotionConfig reducedMotion="user"
    transition={{ type: 'spring', stiffness: 390, damping: 35 }}>
    <m.header layout={!reduced} layoutDependency={String(menuOpen) + String(hasResult)}
      initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ opacity: { duration: .22 } }}
      className="top" data-scrolled={scrolled} data-menu-open={menuOpen} onKeyDown={(event) => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
        menuButton.current?.focus()
      }
    }}>
      <m.a layout={reduced ? false : "position"} className="brand" href="#" onClick={() => setMenuOpen(false)}>
        <span className="mark"><Compass size={22} aria-hidden="true" /></span>Proficiência
      </m.a>
      <m.button layout={reduced ? false : "position"} className="toggle menu-toggle" ref={menuButton} type="button" aria-expanded={menuOpen}
        aria-controls="main-navigation" aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} onClick={() => setMenuOpen(!menuOpen)}>
        {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
      </m.button>
      <m.nav layout={reduced ? false : "position"} className="nav-links" id="main-navigation" aria-label="Navegação principal">

          {links.map(({ id, label, href, Icon }) => <a key={id} href={href}
            aria-current={active === id ? (route === href || (id === 'home' && !route) ? 'page' : 'location') : undefined}
            onClick={() => setMenuOpen(false)}>
            {active === id && <m.span layoutId={reduced ? undefined : "active-navigation"} className="nav-indicator" aria-hidden="true" />}
            <Icon size={17} aria-hidden="true" />{label}
          </a>)}

      </m.nav>
      <m.div layout={reduced ? false : "position"} className="top-actions">
        <AnimatedButton className="toggle" type="button" aria-label="Pausar animações de fundo"
          title={paused ? 'Retomar animações de fundo' : 'Pausar animações de fundo'} aria-pressed={paused} onClick={onPause}>
          {paused ? <Play size={19} aria-hidden="true" /> : <Pause size={19} aria-hidden="true" />}
        </AnimatedButton>
        <AnimatedButton className="toggle" type="button" aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'} onClick={onTheme}>
          {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
        </AnimatedButton>
      </m.div>
    </m.header>
  </MotionConfig></LazyMotion>
}
