import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Compass, Moon, Sun, Search, Pause, Play, CircleCheck, Check } from 'lucide-react'
import { trails, type Trail } from './trails'
import { careerDetails } from './career-details'
import { questions, choices, scoreInterests } from './interests'
import { AnimatePresence, domAnimation, LazyMotion, useReducedMotion } from 'motion/react'
import { AnimatedBackground, AnimatedButton, AnimatedProgressBar, GlassCard, PageTransition } from './visuals'
import './style.css'

function TrailArt({ trail }: { trail: Trail }) {
  return <div className="art" aria-hidden="true">
    {trail.icons.map((Icon, index) => <Icon key={index} strokeWidth={1.15} />)}
  </div>
}

function color(trail: Trail): CSSProperties {
  return { '--trail': trail.color } as CSSProperties
}

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

function TrailContent({ trail }: { trail: Trail }) {
  const details = careerDetails[trail.id]
  const sections = [
    { label: 'Cursos para explorar', items: trail.courses },
    { label: 'Carreiras relacionadas', items: details.careers },
    { label: 'Atividades da área', items: details.activities },
  ]

  return <div className="trail-content">
    {sections.map(({ label, items }) => <section className="courses" key={label}>
      <h2>{label}</h2>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>)}
  </div>
}

function focusQuestion(heading: HTMLHeadingElement | null) {
  heading?.focus()
}

function App() {
  const [route, setRoute] = useState(location.hash)
  const [query, setQuery] = useState('')
  const [name, setName] = useState('')
  const [answers, setAnswers] = useState<number[]>([])
  const [step, setStep] = useState(0)
  const [dark, setDark] = useState(() => localStorage.getItem('proficiencia:tema') === 'escuro')
  const [paused, setPaused] = useState(() => localStorage.getItem('proficiencia:animacoes') === 'pausadas')
  const [direction, setDirection] = useState(1)
  const reducedMotion = useReducedMotion() === true
  const answered = answers.filter((answer) => answer !== undefined).length
  const heading = useRef<HTMLHeadingElement>(null)

  const trail = trails.find((item) => route === '#/trilhas/' + item.id)
  const ranked = scoreInterests(answers).map((result) => ({
    ...result,
    trail: trails.find((item) => item.id === result.id)!,
  }))
  const showResult = route === '#/resultado' && ranked.length > 0
  const showCatalog = route === '#/trilhas'
  const showQuestions = route === '#/questionario' && name.trim().length > 0
  const question = questions[step]
  const highest = ranked[0]?.score ?? 0
  const highlights = highest > 0 ? ranked.filter((result) => result.score === highest) : []
  const catalog = showResult ? ranked.map((result) => result.trail) : trails
  const visible = catalog.filter((item) => normalize([item.name, ...item.courses].join(' ')).includes(normalize(query.trim())))

  useEffect(() => {
    const update = () => setRoute(location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('proficiencia:tema', dark ? 'escuro' : 'claro')
  }, [dark])

  useEffect(() => {
    document.title = (trail?.name ?? 'Explore carreiras') + ' | Proficiência'
    heading.current?.focus()
  }, [route, trail])

  function toggleAnimations() {
    const nextPaused = !paused
    setPaused(nextPaused)
    localStorage.setItem('proficiencia:animacoes', nextPaused ? 'pausadas' : 'ativas')
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    setName(name.trim())
    setDirection(1)
    setStep(0)
    setAnswers([])
    location.hash = '/questionario'
  }

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (answers[step] === undefined) return
    if (step === questions.length - 1) {
      setQuery('')
      location.hash = '/resultado'
      return
    }
    setDirection(1)
    setStep(step + 1)
  }

  return <>
    <header className="top">
      <div className="container top-inner">
        <a className="brand" href="#"><span className="mark"><Compass size={22} /></span>Proficiência</a>
        <div className="top-actions">
          {ranked.length > 0 && <a href="#/resultado">Meu resultado</a>}
          <a href="#/trilhas">Trilhas</a>
          <AnimatedButton className="toggle" type="button" aria-label="Pausar animações de fundo"
            title={paused ? 'Retomar animações de fundo' : 'Pausar animações de fundo'} aria-pressed={paused} onClick={toggleAnimations}>
            {paused ? <Play size={19} aria-hidden="true" /> : <Pause size={19} aria-hidden="true" />}
          </AnimatedButton>
          <AnimatedButton className="toggle" type="button" aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'} onClick={() => setDark(!dark)}>{dark ? <Sun size={20} /> : <Moon size={20} />}</AnimatedButton>
        </div>
      </div>
    </header>
    <main className={'scene' + (showQuestions ? ' scene-questionnaire' : '')}>
      <AnimatedBackground paused={paused} />
      <div className="container scene-content">
        {trail ? <>
          <a className="back" href={ranked.length ? '#/resultado' : '#/trilhas'}>{ranked.length ? 'Voltar ao resultado' : 'Voltar às trilhas'}</a>
          <section className="banner detail" style={color(trail)}>
            <TrailArt trail={trail} />
            <div className="copy"><h1 ref={heading} tabIndex={-1}>{trail.name}</h1><p>{trail.summary}</p></div>
          </section>
          <TrailContent trail={trail} />
        </> : showQuestions ? <GlassCard className="flow-panel" aria-label="Questionário de interesses">
          <p className="progress-label">Pergunta {step + 1} de {questions.length}</p>
          <AnimatedProgressBar answered={answered} total={questions.length} />
          <LazyMotion features={domAnimation} strict>
            <AnimatePresence initial={false} mode="wait" custom={direction}>
              <PageTransition key={question.id} reducedMotion={reducedMotion} direction={direction}>
                <form onSubmit={next}>
                  <fieldset aria-labelledby="question-title" aria-describedby="question-help">
                    <h1 id="question-title" ref={focusQuestion} tabIndex={-1}>{question.prompt}</h1>
                    <p className="question-help" id="question-help">Quanto essa atividade te interessa, {name}?</p>
                    {choices.map((choice, value) => <label className="answer" key={choice}>
                      <input type="radio" name={question.id} checked={answers[step] === value} onChange={() => setAnswers((current) => {
                        const updated = [...current]
                        updated[step] = value
                        return updated
                      })} />
                      <span>{choice}</span>
                      <Check className="answer-check" size={18} aria-hidden="true" />
                    </label>)}
                  </fieldset>
                  <div className="flow-actions">
                    {step > 0 && <AnimatedButton className="secondary" type="button" onClick={() => {
                      setDirection(-1)
                      setStep(step - 1)
                    }}>Voltar</AnimatedButton>}
                    <AnimatedButton className="primary" type="submit" disabled={answers[step] === undefined}>{step === questions.length - 1 ? 'Ver meu resultado' : 'Próxima pergunta'}</AnimatedButton>
                  </div>
                </form>
              </PageTransition>
            </AnimatePresence>
          </LazyMotion>
        </GlassCard> : showCatalog || showResult ? <>
          {showResult ? <>
            <section className="banner intro">
              <div className="copy">
                <div className="completion"><CircleCheck aria-hidden="true" size={23} /><span>Questionário concluído</span></div>
                <h1 ref={heading} tabIndex={-1}>{name}, veja seus interesses</h1>
                <p>O resultado reflete o interesse que você marcou em uma atividade de cada área. Use-o para decidir quais trilhas explorar primeiro.</p>
              </div>
            </section>
            {highlights.length ? <section className="highlights" aria-labelledby="highlights">
              <h2 id="highlights">{highlights.length === 1 ? 'Sua maior afinidade' : 'Áreas empatadas em primeiro lugar'}</h2>
              {highlights.map(({ trail: item, reason, score }) => <article className="highlight" key={item.id}>
                <div className="banner detail" style={color(item)}>
                  <TrailArt trail={item} />
                  <div className="copy"><h3>{item.name}</h3><p>{item.summary}</p><p>Você marcou <strong>“{choices[score]}”</strong> na atividade “{reason.slice(0, -1)}”.</p></div>
                </div>
                <TrailContent trail={item} />
              </article>)}
            </section> : <p className="no-highlight">Você marcou “Nenhum interesse” em todas as atividades. Explore as trilhas abaixo para conhecer outras possibilidades em cada área.</p>}
          </> : <section className="banner intro">
            <Compass className="hero-icon" aria-hidden="true" strokeWidth={0.65} />
            <div className="copy"><h1 ref={heading} tabIndex={-1}>Explore caminhos profissionais</h1><p>Conheça áreas de atuação e descubra cursos que combinam com o que você gosta de fazer.</p></div>
          </section>}
          <section aria-labelledby="catalog">
            <div className="catalog-head"><h2 id="catalog">{showResult ? 'Todas as trilhas' : 'Trilhas profissionais'}</h2>
              <label className="search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Buscar por área ou curso" placeholder="Buscar área ou curso" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            </div>
            {visible.length === 0 && <p role="status">Nenhuma trilha encontrada para essa busca.</p>}
            <div className="grid">{visible.map((item) => {
              const result = showResult ? ranked.find((entry) => entry.id === item.id) : undefined
              return <a className="card" key={item.id} href={'#/trilhas/' + item.id}>
                <div className="card-art" style={color(item)}><TrailArt trail={item} /></div>
                <div className="card-copy"><h3>{item.name}</h3><p>{item.summary}</p>{result && <p className="interest-level">{choices[result.score]}</p>}</div>
              </a>
            })}</div>
          </section>
        </> : <section className="welcome">
          <GlassCard className="welcome-copy">
            <h1 ref={heading} tabIndex={-1}>Por onde você quer começar?</h1>
            <p>Responda a 13 perguntas e descubra quais áreas profissionais mais despertam sua curiosidade.</p>
            <form onSubmit={start}>
              <label htmlFor="name">Como podemos chamar você?</label>
              <input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="given-name" maxLength={40} required placeholder="Seu primeiro nome ou apelido" />
              <AnimatedButton className="primary" type="submit" disabled={!name.trim()}>Começar questionário</AnimatedButton>
            </form>
            <a href="#/trilhas">Explorar trilhas</a>
          </GlassCard>
        </section>}
      </div>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)




