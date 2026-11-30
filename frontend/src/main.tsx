import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Compass, Moon, Sun, Search, Pause, Play, CircleCheck } from 'lucide-react'
import { trails, type Trail } from './trails'
import { careerDetails } from './career-details'
import { api, isGeneralResult, isSupplementResult, type AreaMetadata, type GeneralResult, type SupplementResult } from './assessment-api'
import { Assessment } from './assessment'
import { AnimatedBackground, AnimatedButton, GlassCard } from './visuals'
import './style.css'

type Session = {
  general?: { name: string; result: GeneralResult; choices: string[] }
  supplements: Record<string, SupplementResult>
  queue: string[]
}

const sessionKey = 'proficiencia:avaliacao-v2'

function loadSession(): Session {
  try {
    const stored = sessionStorage.getItem(sessionKey)
    if (stored) {
      const session: Session = JSON.parse(stored)
      if (session && Array.isArray(session.queue) && session.queue.every((id) => typeof id === 'string')
          && session.supplements && Object.values(session.supplements).every(isSupplementResult)
          && (!session.general || (typeof session.general.name === 'string'
            && Array.isArray(session.general.choices) && isGeneralResult(session.general.result)))) return session
    }
  } catch {
    // Results remain available in memory if storage is unavailable.
  }
  return { supplements: {}, queue: [] }
}

function TrailArt({ trail }: { trail: Trail }) {
  return <div className="art" aria-hidden="true">
    {trail.icons.map((Icon, index) => <Icon key={index} strokeWidth={1.15} />)}
  </div>
}

function color(trail: Trail): CSSProperties {
  return { '--trail': trail.color } as CSSProperties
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

function IndexBar({ label, score }: { label: string; score: number | null }) {
  const display = score === null ? 'Evidência insuficiente'
    : score.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' / 100'

  return <div className="index">
    <div className="progress-caption"><span>{label}</span><strong>{display}</strong></div>
    {score !== null && <div className="progress-track index-track" role="meter" aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-valuetext={display}>
      <span className="progress-fill index-fill" style={{ '--index': score / 100 } as CSSProperties} />
    </div>}
  </div>
}

function App() {
  const [route, setRoute] = useState(location.hash)
  const [query, setQuery] = useState('')
  const [session, setSession] = useState(loadSession)
  const [name, setName] = useState(() => session.general?.name ?? '')
  const [selection, setSelection] = useState<string[]>([])
  const [metadata, setMetadata] = useState<Record<string, AreaMetadata>>({})
  const [dark, setDark] = useState(() => localStorage.getItem('proficiencia:tema') === 'escuro')
  const [paused, setPaused] = useState(() => localStorage.getItem('proficiencia:animacoes') === 'pausadas')
  const heading = useRef<HTMLHeadingElement>(null)

  const trail = trails.find((item) => route === '#/trilhas/' + item.id)
  const supplementTrail = trails.find((item) => route === '#/aprofundar/' + item.id)
  const supplementResultTrail = trails.find((item) => route === '#/aprofundamento/' + item.id)
  const supplement = supplementResultTrail && session.supplements[supplementResultTrail.id]
  const general = route === '#/resultado' ? session.general : undefined
  const showCatalog = route === '#/trilhas'
  const showQuestions = route === '#/questionario' && name.trim().length > 0
  const missingResult = (route === '#/resultado' && !general) || (!!supplementResultTrail && !supplement)
  const visible = trails.filter((item) => normalize([item.name, ...item.courses].join(' ')).includes(normalize(query.trim())))
  const nextArea = trails.find(({ id }) => id === session.queue[0])
  const recommendations = general?.result.recommendations.flatMap((item) => {
    const recommended = trails.find(({ id }) => id === item.id)
    return recommended ? [{ ...item, trail: recommended }] : []
  }) ?? []
  const tiedFirst = recommendations.filter(({ rank }) => rank === 1).length > 1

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
    try {
      if (session.general || Object.keys(session.supplements).length || session.queue.length) {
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
    document.title = (trail?.name ?? supplementTrail?.name ?? 'Explore carreiras') + ' | Proficiência'
    heading.current?.focus()
  }, [route, trail, supplementTrail])

  function toggleAnimations() {
    const nextPaused = !paused
    setPaused(nextPaused)
    localStorage.setItem('proficiencia:animacoes', nextPaused ? 'pausadas' : 'ativas')
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    setName(name.trim())
    setSession({ supplements: {}, queue: [] })
    setSelection([])
    location.hash = '/questionario'
  }

  function completeGeneral(result: GeneralResult, choices: string[]) {
    setSession((current) => ({ ...current, general: { name: name.trim(), result, choices } }))
    location.hash = '/resultado'
  }

  function completeSupplement(result: SupplementResult) {
    setSession((current) => ({
      ...current,
      supplements: { ...current.supplements, [result.area]: result },
      queue: current.queue.filter((id) => id !== result.area),
    }))
    location.hash = '/aprofundamento/' + result.area
  }

  function toggleSelection(id: string, checked: boolean) {
    setSelection((current) => checked ? [...current, id] : current.filter((selected) => selected !== id))
  }

  function startSelection() {
    if (!selection.length) return
    setSession((current) => ({ ...current, queue: selection }))
    setSelection([])
    location.hash = '/aprofundar/' + selection[0]
  }

  function forget() {
    setName('')
    setSelection([])
    setSession({ supplements: {}, queue: [] })
    location.hash = ''
  }

  return <>
    <header className="top">
      <div className="container top-inner">
        <a className="brand" href="#"><span className="mark"><Compass size={22} /></span>Proficiência</a>
        <div className="top-actions">
          {session.general && <a href="#/resultado">Meu resultado</a>}
          <a href="#/trilhas">Trilhas</a>
          <AnimatedButton className="toggle" type="button" aria-label="Pausar animações de fundo"
            title={paused ? 'Retomar animações de fundo' : 'Pausar animações de fundo'} aria-pressed={paused} onClick={toggleAnimations}>
            {paused ? <Play size={19} aria-hidden="true" /> : <Pause size={19} aria-hidden="true" />}
          </AnimatedButton>
          <AnimatedButton className="toggle" type="button" aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'} onClick={() => setDark(!dark)}>{dark ? <Sun size={20} /> : <Moon size={20} />}</AnimatedButton>
        </div>
      </div>
    </header>
    <main className={'scene' + (showQuestions || supplementTrail ? ' scene-questionnaire' : '')}>
      <AnimatedBackground paused={paused} />
      <div className="container scene-content">
        {trail ? <>
          <a className="back" href="#/trilhas">Voltar às trilhas</a>
          <section className="banner detail" style={color(trail)}>
            <TrailArt trail={trail} />
            <div className="copy"><h1 ref={heading} tabIndex={-1}>{trail.name}</h1><p>{trail.summary}</p></div>
          </section>
          <TrailContent trail={trail} metadata={metadata[trail.id]} />
          <div className="result-actions">
            <a className="primary action-link" href={'#/aprofundar/' + trail.id}>Aprofundar nesta área</a>
            {session.supplements[trail.id] && <a className="secondary action-link" href={'#/aprofundamento/' + trail.id}>Ver meu aprofundamento</a>}
          </div>
        </> : showQuestions || supplementTrail ? <Assessment
          key={supplementTrail?.id ?? 'general'}
          area={supplementTrail}
          name={supplementTrail ? session.general?.name ?? '' : name}
          onGeneral={completeGeneral}
          onSupplement={completeSupplement}
        /> : supplement && supplementResultTrail ? <>
          <section className="banner detail" style={color(supplementResultTrail)}>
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
        </> : general ? <>
          <section className="banner intro">
            <div className="copy">
              <div className="completion"><CircleCheck aria-hidden="true" size={23} /><span>Avaliação geral concluída</span></div>
              <h1 ref={heading} tabIndex={-1}>{general.name}, veja seus interesses</h1>
              <p>Os índices refletem os interesses que você declarou nas atividades. A avaliação de habilidades práticas fica para uma etapa futura.</p>
            </div>
          </section>
          <GlassCard className="dimension-panel">
            <h2>Seu perfil de interesses RIASEC</h2>
            <div className="dimensions">
              {general.result.dimensions.map(({ id, label, score }) => <IndexBar key={id} label={label} score={score} />)}
            </div>
          </GlassCard>
          <section className="highlights" aria-labelledby="recommendations">
            <h2 id="recommendations">Áreas recomendadas para você</h2>
            {recommendations.length ? <>
              <p className="question-help">Áreas com índice a partir de {general.result.threshold.toLocaleString('pt-BR')} / 100.</p>
              {recommendations.map(({ trail: item, rank, score, evidence, dimensions, direct_score, profile_score }) => <article className={rank === 1 ? "highlight top-recommendation" : "highlight"} key={item.id}>
                <div className="banner detail" style={color(item)}>
                  <TrailArt trail={item} />
                  <div className="copy">
                    <p className="rank-label">{rank === 1 ? (tiedFirst ? 'Empate na maior afinidade' : 'Maior afinidade') : rank + 'º lugar no ranking'}</p>
                    <h3>{item.name}</h3><p>{item.summary}</p>
                  </div>
                </div>
                <GlassCard className="recommendation-reason">
                  <IndexBar label="Índice de interesse" score={score} />
                  <h4>Por que esta área apareceu?</h4>
                  <p>O cálculo considera suas respostas sobre a área e as dimensões RIASEC relacionadas: {dimensions.map((id) =>
                    general.result.dimensions.find((dimension) => dimension.id === id)?.label ?? id).join(', ')}.</p>
                  <p>Atividades da área: {direct_score.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} / 100. Perfil relacionado: {profile_score.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} / 100.</p>
                  <ul>{evidence.map(({ id, prompt, value }) => <li key={id}>{prompt} <strong>{general.choices[value]}</strong></li>)}</ul>
                  <div className="result-actions">
                    <a className="primary action-link" href={'#/aprofundar/' + item.id}>Aprofundar em {item.name}</a>
                    {session.supplements[item.id] && <a className="secondary action-link" href={'#/aprofundamento/' + item.id}>Ver aprofundamento</a>}
                    <label className="selection"><input type="checkbox" checked={selection.includes(item.id)} onChange={(event) => toggleSelection(item.id, event.target.checked)} /> Adicionar {item.name} à seleção de aprofundamento</label>
                  </div>
                </GlassCard>
                <TrailContent trail={item} metadata={metadata[item.id]} />
              </article>)}
            </> : <GlassCard className="recommendation-reason">
              <p>Nenhuma área atingiu o limite experimental nesta avaliação. Você pode explorar as trilhas com calma ou responder a um aprofundamento sobre alguma atividade que despertou sua curiosidade.</p>
            </GlassCard>}
            {!!general.result.insufficient.length && <p className="question-help">Áreas com evidências insuficientes: {trails.filter(({ id }) =>
              general.result.insufficient.includes(id)).map(({ name: label }) => label).join(', ')}.</p>}
          </section>
          <div className="result-actions">
            {!!selection.length && <AnimatedButton type="button" className="primary" onClick={startSelection}>
              Começar aprofundamento ({selection.length})
            </AnimatedButton>}
            {nextArea && <a className="primary action-link" href={'#/aprofundar/' + nextArea.id}>Continuar em {nextArea.name}</a>}
            <a className="secondary action-link" href="#/trilhas">Explorar outras áreas profissionais</a>
            <a className="secondary action-link" href="#">Reavaliar meus interesses</a>
            <AnimatedButton className="secondary" type="button" onClick={forget}>Apagar resultados desta aba</AnimatedButton>
          </div>
        </> : showCatalog ? <>
          <section className="banner intro">
            <Compass className="hero-icon" aria-hidden="true" strokeWidth={0.65} />
            <div className="copy"><h1 ref={heading} tabIndex={-1}>Explore caminhos profissionais</h1><p>Conheça áreas de atuação e descubra cursos que combinam com o que você gosta de fazer.</p></div>
          </section>
          <section aria-labelledby="catalog">
            <div className="catalog-head"><h2 id="catalog">Trilhas profissionais</h2>
              <label className="search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Buscar por área ou curso" placeholder="Buscar área ou curso" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            </div>
            {visible.length === 0 && <p role="status">Nenhuma trilha encontrada para essa busca.</p>}
            <div className="grid">{visible.map((item) => <a className="card" key={item.id} href={'#/trilhas/' + item.id}>
              <div className="card-art" style={color(item)}><TrailArt trail={item} /></div>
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
  </>
}

createRoot(document.getElementById('root')!).render(<App />)



