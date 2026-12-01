import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Compass, Search, ChevronRight } from 'lucide-react'
import { trails, type Trail } from './trails'
import { careerDetails } from './career-details'
import { api, isGeneralResult, isSupplementResult, type AreaMetadata, type GeneralResult, type SupplementResult } from './assessment-api'
import { Assessment } from './assessment'
import { AnimatedBackground, AnimatedButton, GlassCard } from './visuals'
import { careerTheme, themeStyle } from './career-themes'
import { Navbar, type PageSection } from './navbar'
import { AnimatePresence, domMax, LazyMotion, LayoutGroup, MotionConfig, useReducedMotion } from 'motion/react'
import { AssessmentExit } from './assessment-exit'
import { CareerRevealAnimation } from './career-reveal'
import { AcademicJourney, journeyKey, readJourney, saveObjective } from './academic-journey'
import { ObjectiveDialog } from './objective-picker'
import { IntegratedPreparation } from './integrated-preparation'
import { favoritesKey } from './institution-search'
import { EndingGlow, JourneyFarewell } from './journey-farewell'
import { CareerPractice } from './career-practice'
import { CareerHorizon, IndexBar } from './career-horizon'
import { HorizonDetails } from './horizon-details'
import './style.css'
import './career-horizon.css'

type Session = {
  general?: { name: string; result: GeneralResult; choices: string[] }
  active?: { route: '#/questionario'; name: string } | { route: `#/aprofundar/${string}` }
  supplements: Record<string, SupplementResult>
  queue: string[]
}

const sessionKey = 'proficiencia:avaliacao-v2'
const draftPrefix = 'proficiencia:rascunho:'

function isCompletedRoute(route: string) {
  return route === '#/jornada' || route === '#/resultado' || route.startsWith('#/resultado/')
    || route === '#/trilhas' || trails.some(({ id }) => ['#/trilhas/', '#/aprofundar/', '#/aprofundamento/']
      .some((prefix) => route === prefix + id))
}

function clearAssessmentDraft(area = 'geral') {
  try { sessionStorage.removeItem(draftPrefix + area) } catch { /* Optional draft. */ }
}

function loadSession(): Session {
  try {
    const stored = sessionStorage.getItem(sessionKey)
    if (stored) {
      const session: Session = JSON.parse(stored)
      if (session && Array.isArray(session.queue) && session.queue.every((id) => typeof id === 'string')
          && session.supplements && Object.values(session.supplements).every(isSupplementResult)
          && (!session.general || (typeof session.general.name === 'string'
            && Array.isArray(session.general.choices) && isGeneralResult(session.general.result)))) {
        const active = session.active
        if (active?.route === '#/questionario' && typeof active.name === 'string' && active.name.trim()) {
          delete session.general
        } else if (!trails.some(({ id }) => active?.route === '#/aprofundar/' + id)) {
          delete session.active
        }
        return session
      }
    }
  } catch {
    // Results remain available in memory if storage is unavailable.
  }
  const session: Session = { supplements: {}, queue: [] }
  try {
    const name = sessionStorage.getItem('proficiencia:rascunho-nome')?.trim()
    if (name && sessionStorage.getItem(draftPrefix + 'geral')) session.active = { route: '#/questionario', name }
  } catch { /* Optional legacy draft. */ }
  return session
}

function TrailArt({ trail }: { trail: Trail }) {
  return <div className="art" aria-hidden="true">
    {(careerTheme(trail.id)?.icons ?? trail.icons).slice(0, 4).map((Icon, index) => <Icon key={index} strokeWidth={1.15} />)}
  </div>
}

function CareerSymbol({ trail }: { trail: Trail }) {
  const Icon = trail.icons[0]
  return <span className="career-symbol" aria-hidden="true"><Icon size={27} /></span>
}

function normalize(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

function TrailContent({ trail, metadata }: { trail: Trail; metadata?: AreaMetadata }) {
  const details = careerDetails[trail.id]
  const sections: { label: string; items: readonly string[] }[] = [
    { label: 'Cursos para explorar', items: trail.courses },
    { label: 'Carreiras relacionadas', items: details.careers },
    { label: 'Atividades da área', items: details.activities },
  ]
  if (metadata) sections.push(
    { label: 'Especializações e campos de atuação', items: metadata.specialties },
    { label: 'Habilidades associadas à área', items: metadata.skills },
  )

  return <div className="trail-content">
    {sections.map(({ label, items }) => <section className="courses" key={label}>
      <h3>{label}</h3>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>)}
  </div>
}

function App() {
  const [requestedRoute, setRequestedRoute] = useState(location.hash)
  const [revealPhase, setRevealPhase] = useState<"opening" | "wave">()
  const finishReveal = useCallback(() => setRevealPhase(undefined), [])
  const beginWave = useCallback(() => setRevealPhase("wave"), [])
  const reducedMotion = useReducedMotion()
  const [journeyTheme, setJourneyTheme] = useState<string>()
  const [journeyVersion, setJourneyVersion] = useState(0)
  const [objectiveOpen, setObjectiveOpen] = useState(false)
  const [farewell, setFarewell] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [ending, setEnding] = useState<{ trail?: Trail; dark: boolean }>()
  const [query, setQuery] = useState('')
  const [session, setSession] = useState(loadSession)
  const [name, setName] = useState('')
  const [progress, setProgress] = useState<{ answered: number; total: number }>()
  const [selection, setSelection] = useState<string[]>([])
  const [metadata, setMetadata] = useState<Record<string, AreaMetadata>>({})
  const [dark, setDark] = useState(() => localStorage.getItem('proficiencia:tema') === 'escuro')
  const [paused, setPaused] = useState(() => localStorage.getItem('proficiencia:animacoes') === 'pausadas')
  const heading = useRef<HTMLHeadingElement>(null)
  const resultScroll = useRef<number>(0)

  const route = session.active?.route ?? (
    revealPhase || (session.general && !isCompletedRoute(requestedRoute)) ? '#/resultado'
      : requestedRoute === '#/questionario' ? '' : requestedRoute
  )
  const trail = trails.find((item) => route === '#/trilhas/' + item.id)
  const supplementTrail = trails.find((item) => route === '#/aprofundar/' + item.id)
  const supplementResultTrail = trails.find((item) => route === '#/aprofundamento/' + item.id)
  const supplement = supplementResultTrail && session.supplements[supplementResultTrail.id]
  const resultRoute = route === '#/resultado' || route.startsWith('#/resultado/')
  const general = resultRoute ? session.general : undefined
  const showCatalog = route === '#/trilhas'
  const generalDraft = session.active?.route === '#/questionario' ? session.active : undefined
  const showQuestions = !!generalDraft
  const showJourney = route === '#/jornada'
  const section: PageSection = showJourney ? 'journey' : trail || showCatalog ? 'trails'
    : general || supplement ? 'result'
    : showQuestions || supplementTrail ? 'assessment' : 'home'
  const missingResult = (resultRoute && !general) || (!!supplementResultTrail && !supplement)
  const visible = trails.filter((item) => normalize([item.name, ...item.courses].join(' ')).includes(normalize(query.trim())))
  const nextArea = trails.find(({ id }) => id === session.queue[0])
  const recommendations = general?.result.recommendations.flatMap((item) => {
    const recommended = trails.find(({ id }) => id === item.id)
    return recommended ? [{ ...item, trail: recommended }] : []
  }) ?? []
  const leaders = recommendations.filter(({ rank }) => rank === 1)
  const resultDetail = route.startsWith('#/resultado/')
    ? recommendations.find(({ id }) => route === '#/resultado/' + id) : undefined
  const revealing = !!general && !!revealPhase
  const simplified = paused || reducedMotion === true
  const resultTheme = leaders.length === 1 && (!revealing || simplified || revealPhase === 'wave')
    ? leaders[0].id : undefined
  const pageTheme = careerTheme((showJourney ? journeyTheme : undefined) ?? resultDetail?.id ?? trail?.id ?? supplementTrail?.id ?? (supplement ? supplementResultTrail?.id : resultTheme))
  const affinityLeaders = session.general?.result.recommendations.filter(({ rank }) => rank === 1)
  const islandTheme = affinityLeaders?.length === 1 && (!revealing || simplified || revealPhase === 'wave')
    ? careerTheme(affinityLeaders[0].id) : undefined
  const farewellJourney = farewell ? readJourney() : undefined
  const farewellTrail = trails.find(({ id }) => id === (farewellJourney?.areaId || affinityLeaders?.[0]?.id))
  const affinity = affinityLeaders?.map(({ id }) => trails.find((trail) => trail.id === id)?.name).filter(Boolean).join(' e ') ?? ''

  useEffect(() => {
    const update = () => setRequestedRoute(location.hash)
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      // A frozen document can predate the cleanup performed in another history entry.
      setSession(loadSession())
      setRequestedRoute(location.hash)
      setName('')
      setFarewell(false)
      setExitOpen(false)
      setEnding(undefined)
      setRevealPhase(undefined)
      setJourneyTheme(undefined)
      setJourneyVersion((version) => version + 1)
    }
    window.addEventListener('hashchange', update)
    window.addEventListener('pageshow', restore)
    return () => {
      window.removeEventListener('hashchange', update)
      window.removeEventListener('pageshow', restore)
    }
  }, [])

  useEffect(() => {
    if (route !== requestedRoute && location.hash === requestedRoute) {
      history.replaceState(history.state, '', route || location.pathname + location.search)
      setRequestedRoute(route)
    }
  }, [route, requestedRoute])

  useEffect(() => {
    if (supplementTrail && !session.active) {
      setSession((current) => ({ ...current, active: { route: `#/aprofundar/${supplementTrail.id}` } }))
    }
  }, [supplementTrail, session.active])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => {
    if (!ending) return
    const timer = window.setTimeout(() => {
      setEnding(undefined)
      document.getElementById('name')?.focus({ preventScroll: true })
    }, 900)
    return () => window.clearTimeout(timer)
  }, [ending])

  useEffect(() => {
    try {
      if (session.active || session.general || Object.keys(session.supplements).length || session.queue.length) {
        sessionStorage.setItem(sessionKey, JSON.stringify(session))
      } else {
        sessionStorage.removeItem(sessionKey)
      }
    } catch {
      // Continue with the current in-memory session.
    }
  }, [session])

  useEffect(() => {
    if (!trail && !general) return
    const controller = new AbortController()
    api.areas(controller.signal).then((data) => {
      if (!controller.signal.aborted) setMetadata(data)
    }).catch(() => {})
    return () => controller.abort()
  }, [trail, general])

  useEffect(() => {
    document.title = (resultDetail?.trail.name ?? trail?.name ?? supplementTrail?.name ?? 'Explore carreiras') + ' | Proficiência'
    window.scrollTo(0, route === '#/resultado' && !revealing ? resultScroll.current : 0)
    heading.current?.focus({ preventScroll: true })
  }, [route, trail, supplementTrail, revealing, resultDetail?.id, resultDetail?.trail.name])

  useEffect(() => {
    const sync = () => document.documentElement.toggleAttribute('data-page-hidden', document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      document.documentElement.removeAttribute('data-page-hidden')
    }
  }, [])

  function toggleAnimations() {
    const nextPaused = !paused
    setPaused(nextPaused)
    localStorage.setItem('proficiencia:animacoes', nextPaused ? 'pausadas' : 'ativas')
  }

  function toggleTheme() {
    setDark(!dark)
    localStorage.setItem('proficiencia:tema', dark ? 'claro' : 'escuro')
  }

  function navigate(hash: string, replace = false) {
    if (replace) history.replaceState(history.state, '', hash ? '#' + hash : location.pathname + location.search)
    else location.hash = hash
    setRequestedRoute(location.hash)
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    clearAssessmentDraft()
    setSession({ active: { route: '#/questionario', name: name.trim() }, supplements: {}, queue: [] })
    setSelection([])
    navigate('/questionario')
  }

  function completeGeneral(result: GeneralResult, choices: string[]) {
    if (!generalDraft) return
    setExitOpen(false)
    resultScroll.current = 0
    setRevealPhase("opening")
    setSession((current) => ({ ...current, active: undefined, general: { name: generalDraft.name, result, choices } }))
    navigate('/resultado', true)
  }

  function completeSupplement(result: SupplementResult) {
    setExitOpen(false)
    setSession((current) => ({
      ...current,
      active: undefined,
      supplements: { ...current.supplements, [result.area]: result },
      queue: current.queue.filter((id) => id !== result.area),
    }))
    navigate('/aprofundamento/' + result.area, true)
  }

  function toggleSelection(id: string, checked: boolean) {
    setSelection((current) => checked ? [...current, id] : current.filter((selected) => selected !== id))
  }

  function startSelection() {
    if (!selection.length) return
    setSession((current) => ({ ...current, queue: selection }))
    setSelection([])
    navigate('/aprofundar/' + selection[0])
  }

  function forget() {
    if (!window.confirm('Encerrar esta avaliação e apagar seus resultados e rascunhos desta aba?')) return
    reset()
  }

  function restart() {
    if (!window.confirm('Reiniciar a avaliação? Seus resultados e rascunhos desta aba serão apagados.')) return
    reset()
  }

  function reset() {
    try {
      for (const storage of [sessionStorage, localStorage]) {
        for (const key of Object.keys(storage)) {
          if (key === sessionKey || key === journeyKey || key === favoritesKey || key.startsWith('proficiencia:rascunho')
              || key.startsWith('proficiencia:pratica:')) storage.removeItem(key)
        }
      }
    } catch { /* Optional draft. */ }
    setName('')
    setQuery('')
    setSelection([])
    setMetadata({})
    setJourneyTheme(undefined)
    setProgress(undefined)
    setRevealPhase(undefined)
    setFarewell(false)
    setExitOpen(false)
    setObjectiveOpen(false)
    resultScroll.current = 0
    setSession({ supplements: {}, queue: [] })
    navigate('', true)
  }

  function endJourney() {
    if (!window.confirm('Encerrar a jornada e apagar os dados deste estudante neste navegador?')) return
    if (!simplified) setEnding({ trail: farewellTrail, dark })
    try {
      localStorage.removeItem('proficiencia:tema')
      localStorage.removeItem('proficiencia:animacoes')
    } catch { /* Optional preferences. */ }
    setDark(false)
    setPaused(false)
    reset()
    if (simplified) requestAnimationFrame(() => document.getElementById('name')?.focus({ preventScroll: true }))
  }

  function saveSummary() {
    if (!session.general) return
    const goal = farewellJourney?.target?.trim()
    const text = [
      'Proficiência · Meu resumo', session.general.name, '',
      ...session.general.result.recommendations.map(({ id, score }) => {
        const name = trails.find((trail) => trail.id === id)?.name
        return name ? name + ' · Índice de interesse ' + score.toLocaleString('pt-BR') + '/100' : ''
      }),
      !session.general.result.recommendations.length ? 'Nenhuma área atingiu o limite experimental de afinidade.' : '',
      farewellJourney?.offer?.course || farewellJourney?.course, farewellJourney?.institution,
      goal ? 'Meta pessoal: ' + goal + ' pontos' : '',
      session.general.result.academic?.ipu != null ? 'IPU experimental: ' + session.general.result.academic.ipu.toLocaleString('pt-BR') + '/100' : '',
      'Próximo passo: consulte a instituição e o edital vigente e explore as áreas que despertaram seu interesse.',
    ].filter(Boolean).join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'meu-resumo-proficiencia.txt'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="app-shell" data-ending={ending ? '' : undefined} data-animations-paused={paused} data-career-theme={pageTheme?.id ?? 'institutional'} style={themeStyle(pageTheme, dark)}>
    <AnimatedBackground paused={paused} theme={pageTheme} dark={dark} richer={!!general || showJourney}
      dimmed={revealing && !simplified && revealPhase === "opening"} wave={!simplified && (!!ending || (revealing && revealPhase === "wave") || !!resultDetail || !!trail || (showJourney && !!journeyTheme))} />
    <Navbar active={section} stage={revealing ? 'reveal' : showQuestions || supplementTrail ? 'assessment' : session.general ? 'result' : 'initial'}
      progress={progress} dark={dark} paused={paused} style={themeStyle(showJourney ? pageTheme : islandTheme, dark)}
      route={route} onTheme={toggleTheme} onPause={toggleAnimations} onAbandon={() => setExitOpen(true)} onFinish={() => setFarewell(true)} />
    <main className={'scene' + (showQuestions || supplementTrail ? ' scene-questionnaire' : '')}>
      <div className="container scene-content">
        {showJourney ? <AcademicJourney key={journeyVersion} vocational={session.general?.result} name={session.general?.name}
          dark={dark} still={simplified} onTheme={setJourneyTheme} onFinish={() => setFarewell(true)}
          onExplore={() => setObjectiveOpen(true)} /> : revealing ? <CareerRevealAnimation leaders={leaders} simplified={simplified} dark={dark}
          onWave={beginWave} onComplete={finishReveal} /> : trail ? <div className="career-page" key={trail.id}>
          <nav className="breadcrumbs" aria-label="Caminho da área profissional">
            <ol>
              <li><a href="#/trilhas">Trilhas profissionais</a></li>
              <li><ChevronRight size={15} aria-hidden="true" /><span aria-current="page">{trail.name}</span></li>
            </ol>
          </nav>
          <section className="banner detail career-hero">
            <TrailArt trail={trail} />
            <div className="copy"><CareerSymbol trail={trail} /><h1 ref={heading} tabIndex={-1}>{trail.name}</h1><p>{trail.summary}</p></div>
          </section>
          <div className="result-actions">
            <a className="primary action-link" href={'#/aprofundar/' + trail.id}>Aprofundar nesta área</a>
            <a className="secondary action-link" href="#/trilhas">Explorar outras áreas</a>
            {session.supplements[trail.id] && <a className="secondary action-link" href={'#/aprofundamento/' + trail.id}>Ver meu aprofundamento</a>}
          </div>
          <TrailContent trail={trail} metadata={metadata[trail.id]} />
          <CareerPractice key={trail.id} trail={trail} />
        </div> : showQuestions || supplementTrail ? <Assessment
          key={supplementTrail?.id ?? 'general'}
          area={supplementTrail}
          mode={supplementTrail ? (session.general?.result.recommendations.some(({ id, band }) =>
            id === supplementTrail.id && band === 'muito-alta') ? 'foco' : 'breve') : undefined}
          name={generalDraft?.name ?? session.general?.name ?? ''}
          still={simplified}
          onProgress={setProgress}
          onGeneral={completeGeneral}
          onSupplement={completeSupplement}
        /> : supplement && supplementResultTrail ? <>
          <section className="banner detail career-hero">
            <TrailArt trail={supplementResultTrail} />
            <div className="copy"><h1 ref={heading} tabIndex={-1}>Aprofundamento em {supplementResultTrail.name}</h1>
              <p>Os índices abaixo representam seu interesse nas atividades específicas desta trilha. O resultado geral permanece separado.</p>
            </div>
          </section>
          <GlassCard className="dimension-panel">
            <h2>Interesses por especialização</h2>
            {supplement.specialties.length ? supplement.specialties.map(({ id, label, score }) =>
              <IndexBar key={id} label={label} score={score} />) : <p>Sem respostas para este aprofundamento.</p>}
          </GlassCard>
          <div className="result-actions">
            {nextArea && <a className="primary action-link" href={'#/aprofundar/' + nextArea.id}>Continuar em {nextArea.name}</a>}
            {session.general && <a className="secondary action-link" href="#/resultado">Voltar ao resultado geral</a>}
            <a className="secondary action-link" href="#/trilhas">Explorar outras áreas profissionais</a>
          </div>
        </> : general && resultDetail ? <HorizonDetails key={resultDetail.id} item={resultDetail} result={general.result}
          choices={general.choices} metadata={metadata[resultDetail.id]} heading={heading}
          still={simplified} supplement={!!session.supplements[resultDetail.id]} />
        : general ? <CareerHorizon result={general.result} items={recommendations} heading={heading}
          dark={dark} still={simplified}
          academicSummary={general.result.academic && <IntegratedPreparation report={general.result.academic} still={simplified} summary />}
          onExplore={() => setObjectiveOpen(true)} onForget={forget} onRestart={restart}
          onOpen={() => { resultScroll.current = window.scrollY }} /> : showCatalog ? <>
          <section className="banner intro">
            <Compass className="hero-icon" aria-hidden="true" strokeWidth={0.65} />
            <div className="copy"><h1 ref={heading} tabIndex={-1}>Explore caminhos profissionais</h1><p>Conheça áreas de atuação e descubra cursos que combinam com o que você gosta de fazer.</p></div>
          </section>
          <section aria-labelledby="catalog">
            <div className="catalog-head"><h2 id="catalog">Trilhas profissionais</h2>
              <label className="search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Buscar por área ou curso" placeholder="Buscar área ou curso" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            </div>
            {visible.length === 0 && <p role="status">Nenhuma trilha encontrada para essa busca.</p>}
            <div className="grid">{visible.map((item) => <a className="card" key={item.id} href={'#/trilhas/' + item.id} style={themeStyle(careerTheme(item.id), dark)}>
              <div className="card-art"><TrailArt trail={item} /></div>
              <div className="card-copy"><h3>{item.name}</h3><p>{item.summary}</p></div>
            </a>)}</div>
          </section>
          <GlassCard className="dimension-panel">
            <h2>Escolher áreas para aprofundar</h2>
            <fieldset className="area-selection" aria-label="Selecione uma ou mais áreas">
              {trails.map((item) => <label key={item.id} className="selection">
                <input type="checkbox" checked={selection.includes(item.id)}
                  onChange={(event) => toggleSelection(item.id, event.target.checked)} /> {item.name}
              </label>)}
            </fieldset>
            <AnimatedButton className="primary" type="button" disabled={!selection.length} onClick={startSelection}>Começar aprofundamento ({selection.length})</AnimatedButton>
          </GlassCard>
        </> : <section className="welcome">
          <GlassCard className="welcome-copy">
            <h1 ref={heading} tabIndex={-1}>Por onde você quer começar?</h1>
            {missingResult && <p role="status">Nenhum resultado disponível nesta aba. Você pode iniciar outra avaliação ou explorar as trilhas.</p>}
            <p>Responda ao questionário e descubra quais áreas profissionais mais despertam sua curiosidade.</p>
            <form onSubmit={start}>
              <label htmlFor="name">Como podemos chamar você?</label>
              <input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="given-name" maxLength={40} required placeholder="Seu primeiro nome ou apelido" />
              <AnimatedButton className="primary" type="submit" disabled={!name.trim()}>Começar questionário</AnimatedButton>
            </form>
            <a href="#/trilhas">Explorar trilhas</a>
            {!session.general && !!Object.keys(session.supplements).length &&
              <div className="result-actions"><AnimatedButton className="secondary" type="button" onClick={forget}>Apagar resultados desta aba</AnimatedButton></div>}
          </GlassCard>
        </section>}
      </div>
    </main>
    {objectiveOpen && (showJourney || !!general) && <ObjectiveDialog result={session.general?.result}
      areaId={readJourney().areaId} course={readJourney().course} dark={dark} onCancel={() => setObjectiveOpen(false)}
      onConfirm={(areaId, course) => {
        saveObjective(areaId, course)
        setObjectiveOpen(false)
        setJourneyVersion((value) => value + 1)
        navigate('/jornada')
      }} />}
    <AnimatePresence>
      {exitOpen && (showQuestions || supplementTrail) && <AssessmentExit still={simplified}
        onContinue={() => setExitOpen(false)} onExit={reset} />}
    </AnimatePresence>
    {farewell && session.general && <JourneyFarewell name={session.general.name} affinity={affinity}
      course={farewellJourney?.offer?.course || farewellJourney?.course || ''} trail={farewellTrail}
      style={themeStyle(careerTheme(farewellTrail?.id), dark)} still={simplified} onSave={saveSummary}
      onBack={() => { setFarewell(false); navigate('/resultado') }} onEnd={endJourney} />}
    {ending && <EndingGlow trail={ending.trail} style={themeStyle(careerTheme(ending.trail?.id), ending.dark)} />}
  </div>
}

createRoot(document.getElementById('root')!).render(
  <LazyMotion features={domMax} strict><MotionConfig reducedMotion="user"><LayoutGroup id="career-horizon">
    <App />
  </LayoutGroup></MotionConfig></LazyMotion>,
)
