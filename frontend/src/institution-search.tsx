import { useEffect, useRef, useState } from 'react'
import { Building2, ChevronDown, Compass, Globe2, Heart, MapPin } from 'lucide-react'
import { InterestCounter } from './career-horizon'
import { uniriosOffer, verifiedInstitutions } from './verified-institutions'
import { GlassCard } from './visuals'

export type Institution = {
  id: string; name: string; course: string; city: string | null; state: string | null
  category: string | null; modality: string | null; degree: string | null; campus: string | null
  status: string | null; admission: string | null; cutoff: number | null; cutoff_edition: string | null
  cutoff_category: string | null; cutoff_source: string | null; website: string | null
  ies_code?: string; course_code?: string; acronym?: string | null; city_code?: string | null; campus_code?: string | null
  headquarters_city?: string | null; headquarters_state?: string | null; duration?: string | null
  vacancies_in_census?: number | null
  catalogSource?: Source
}
type Source = { label: string; url: string; year?: string; imported_at?: string; states_covered?: string }
type SearchResult = { status: 'ready' | 'unavailable'; items: Institution[]; total: number; page_size: number; institution_total?: number
  source: Source; suggestions?: string[] }
type Location = { code: string; name: string; region?: number | null }
type Geography = { status: 'ready' | 'unavailable'; states: Location[]; cities: Location[] }
type Admission = { ies_code: string; campus_code: string | null; edition: string; process: string; source: string;
  competition_category: string; cutoff: number | null; enem_weights: Record<string, number> }
type Picture = { photo?: string; logo?: string; credit: string; source: string; license: string }
export const favoritesKey = 'proficiencia:universidades-favoritas'
const destinations = [
  { id: 'regional', label: 'Na minha região', Icon: MapPin },
  { id: 'other', label: 'Em outra cidade ou estado', Icon: Compass },
  { id: 'national', label: 'Em qualquer lugar do Brasil', Icon: Globe2 },
] as const
type Destination = typeof destinations[number]['id']
type Filters = typeof initialFilters
type Failure = 'communication' | 'temporary'
const initialFilters = { title: '', state: '', city: '', name: '', category: '', modality: '', admission: '', cutoff: '', order: 'institution' }
const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PI PR RJ RN RO RR RS SC SE SP TO'.split(' ')
const official = 'https://emec.mec.gov.br/'
const missing = 'Não informado pela fonte'
const pageSize = 9
const universitySource: Source = { label: 'Páginas oficiais dos cursos', url: official }
const censusSource: Source = { label: 'Inep — Censo da Educação Superior',
  url: 'https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/censo-da-educacao-superior' }

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function courseKey(text: string) {
  const key = normalize(text)
  return key === 'sistema de informacao' ? 'sistemas de informacao' : key
}

function matchingReferences(course: string, filters: Filters, city: Location | undefined, offers: Institution[]) {
  const term = courseKey(course)
  return offers.filter((item) => courseKey(item.course) === term &&
    (!filters.state || item.state === filters.state)
    && normalize(item.city ?? '').includes(normalize(city?.name ?? filters.city))
    && normalize(item.name).includes(normalize(filters.name))
    && (!filters.category || item.category === filters.category)
    && (!filters.modality || item.modality === filters.modality)
    && normalize(item.admission ?? '').includes(normalize(filters.admission))
    && filters.cutoff !== 'available')
    .sort((a, b) => filters.order === 'city' ? (a.city ?? '').localeCompare(b.city ?? '', 'pt-BR')
      : a.name.localeCompare(b.name, 'pt-BR'))
}

function place(item: Institution) {
  return [item.city, item.state].filter(Boolean).join(' · ') || missing
}

function Asset({ path, className }: { path?: string; className: string }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!path || !/^\/university-media\/[a-z0-9-]+\.(webp|jpg|png)$/i.test(path) || failed) return null
  return <img className={className} src={path} loading="lazy" decoding="async" alt="" data-loaded={loaded}
    onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
}

function OfferCard({ item, source, selected, compared, canCompare, onSelect, onCompare, favorite, onFavorite, picture }: {
  item: Institution; source: Source; selected: boolean; compared: boolean; canCompare: boolean
  favorite: boolean; onFavorite: () => void; picture?: Picture; onSelect: () => void; onCompare: () => void
}) {
  const location = [item.headquarters_city, item.headquarters_state].filter(Boolean).join(' · ')
  const hasCutoff = item.cutoff != null && item.cutoff_edition && item.cutoff_category && item.cutoff_source
  return <article className="journey-university">
    <div className="university-art" aria-hidden="true">
      <Building2 size={34} strokeWidth={1.35} /><span>{item.acronym || item.name}</span>
      <Asset key={picture?.photo} path={picture?.photo} className="university-photo" />
      <Asset key={picture?.logo} path={picture?.logo} className="university-logo" />
    </div>
    <header><h3>{item.name}</h3><p>{item.course}</p>
      <p className="journey-muted"><MapPin size={14} aria-hidden="true" /> {place(item)}</p></header>
    <p>{[item.category, item.modality, item.degree].filter(Boolean).join(' · ') || missing}</p>
    <p className="journey-muted">Fonte <a href={source === universitySource ? item.website ?? source.url : source.url}
      target="_blank" rel="noreferrer">{source.label}{source.year && ' ' + source.year}</a></p>
    <details className="journey-disclosure">
      <summary>Ver detalhes do curso</summary>
      <dl className="institution-facts">
        <div><dt>Local de oferta</dt><dd>{item.campus ?? place(item)}</dd></div>
        {location && <div><dt>Sede da instituição</dt><dd>{location}</dd></div>}
        <div><dt>Duração</dt><dd>{item.duration ?? missing}</dd></div>
        <div><dt>Situação cadastral</dt><dd>{item.status ?? missing}</dd></div>
        {item.course_code && <div><dt>Código do curso</dt><dd>{item.course_code}</dd></div>}
        {item.ies_code && <div><dt>Código da instituição</dt><dd>{item.ies_code}</dd></div>}
        {item.vacancies_in_census != null && <div><dt>Vagas registradas no Censo {source.year}</dt><dd>{item.vacancies_in_census}</dd></div>}
      </dl>
      {picture && <p className="journey-muted">Mídia: <a href={picture.source} target="_blank" rel="noreferrer">{picture.credit}</a>
        {' · '}<a href={picture.license} target="_blank" rel="noreferrer">Licença</a></p>}
    </details>
    <details className="journey-disclosure">
      <summary>Consultar formas de ingresso</summary>
      <p>Forma de ingresso · {item.admission ?? missing}</p>
      {hasCutoff ? <p>Nota de corte histórica · {item.cutoff} · {item.cutoff_edition} · {item.cutoff_category}
        {' · '}<a href={item.cutoff_source!}>Fonte</a>. A nota é uma referência da edição indicada.</p>
        : <p>Nota de corte histórica · {missing}</p>}
      {item.website && <p>Consulte os editais e a disponibilidade de vagas no site oficial.</p>}
    </details>
    <div className="institution-card-actions">
      {item.website && <a href={item.website} target="_blank" rel="noreferrer">Conhecer a instituição</a>}
      <button type="button" className="secondary" aria-pressed={selected} onClick={onSelect}>
        {selected ? 'Universidade escolhida' : 'Escolher como meu objetivo'}
      </button>
      <button type="button" className="secondary university-favorite" aria-pressed={favorite} onClick={onFavorite}>
        <Heart size={16} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" /> {favorite ? 'Desfavoritar' : 'Favoritar'}
      </button>
      <button type="button" className="secondary" aria-pressed={compared} disabled={!compared && !canCompare}
        onClick={onCompare}>{compared ? 'Remover da comparação' : 'Comparar instituição'}</button>
    </div>
  </article>
}

function Comparison({ item, remove }: { item: Institution; remove: () => void }) {
  const [admissions, setAdmissions] = useState<Admission[]>([])
  useEffect(() => {
    if (!item.course_code || item.id.startsWith('official-')) return
    const controller = new AbortController()
    fetch('/api/institutions/courses/' + encodeURIComponent(item.course_code), { signal: controller.signal })
      .then((response) => response.ok ? response.json() : undefined)
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.admissions)) {
          setAdmissions(data.admissions.filter((ref: Admission) => ref.ies_code === item.ies_code && ref.campus_code === (item.campus_code ?? null)))
        }
      }).catch(() => {})
    return () => controller.abort()
  }, [item])
  return <div>
    <strong>{item.name}</strong><p>{item.course} · {place(item)}</p>
    <p>{[item.category, item.modality, item.degree, item.duration].filter(Boolean).join(' · ') || missing}</p>
    {item.campus && <p>Campus: {item.campus}</p>}
    {admissions.length ? admissions.map((ref, index) => <p key={index}>
      <a href={ref.source} target="_blank" rel="noreferrer">{ref.process} · {ref.edition}</a> · {ref.competition_category}
      {ref.cutoff != null && <> · Corte histórico {ref.cutoff}</>}
      {!!Object.keys(ref.enem_weights).length && <> · Pesos ENEM {Object.entries(ref.enem_weights)
        .map(([area, value]) => area + ' ' + value).join(', ')}</>}
    </p>) : <p>Ingresso: {item.admission ?? missing}{item.cutoff != null && item.cutoff_edition && <> · Corte histórico {item.cutoff} ({item.cutoff_edition})</>}</p>}
    <button type="button" className="secondary" onClick={remove}
      aria-label={'Remover ' + item.name + ' da comparação'}>Remover</button>
  </div>
}

function useLocations(path?: string) {
  const [options, setOptions] = useState<{ path: string; items: Location[] | null }>()
  useEffect(() => {
    if (!path) return
    const control = new AbortController()
    fetch('/api/institutions/' + path, { signal: control.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!control.signal.aborted) setOptions({ path, items: Array.isArray(data?.items) ? data.items : null })
      }).catch(() => { if (!control.signal.aborted) setOptions({ path, items: null }) })
    return () => control.abort()
  }, [path])
  return options?.path === path ? options?.items : undefined
}

export function InstitutionSearch({ course, selected, onSelect, still }: {
  course: string; selected?: string; still: boolean; onSelect: (institution: Institution) => void
}) {
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [data, setData] = useState<SearchResult>()
  const [error, setError] = useState<Failure>()
  const [comparison, setComparison] = useState<Institution[]>([])
  const [favoriteOnly, setFavoriteOnly] = useState(false)
  const [favorites, setFavorites] = useState<Institution[]>(() => {
    try {
      const list = JSON.parse(sessionStorage.getItem(favoritesKey) || '[]')
      return Array.isArray(list) ? list : []
    } catch { return [] }
  })
  const [destination, setDestination] = useState<Destination>('national')
  const [photos, setPhotos] = useState<Record<string, Picture>>({})
  const [geography, setGeography] = useState<{ key: string; course: string; result?: Geography }>()
  const lastCourse = useRef(course)
  const coursePicker = useRef<HTMLInputElement>(null)
  const statePicker = useRef<HTMLSelectElement>(null)
  const cityPicker = useRef<HTMLSelectElement>(null)
  const stateOptions = useLocations('states')
  const searchedCourse = filters.title.trim() || course
  const searchable = searchedCourse.length >= 2
  const geographyKey = new URLSearchParams({ course: searchedCourse, state: filters.state }).toString()
  const places = geography?.key === geographyKey ? geography.result : undefined
  const useIbge = geography?.key === geographyKey && places?.status !== 'ready'
  const municipalities = useLocations(useIbge && filters.state ? 'municipalities?state=' + filters.state : undefined)
  const sameCoursePlaces = geography?.course === searchedCourse ? geography.result : undefined
  const visibleStates = sameCoursePlaces?.status === 'ready' ? sameCoursePlaces.states
    : (stateOptions ?? states.map((code) => ({ code, name: code })))
  const visibleCities = places?.status === 'ready' ? places.cities : municipalities
  const city = visibleCities?.find((item) => item.code === filters.city)

  useEffect(() => {
    const previous = lastCourse.current
    if (previous === course) return
    lastCourse.current = course
    if (courseKey(course) === courseKey(filters.title || previous)) return
    setFilters(initialFilters)
    setPage(1)
    setData(undefined)
    setError(undefined)
    setDestination('national')
  }, [course, filters.title])

  useEffect(() => {
    try {
      if (favorites.length) sessionStorage.setItem(favoritesKey, JSON.stringify(favorites))
      else sessionStorage.removeItem(favoritesKey)
    } catch { /* Session storage may be unavailable. */ }
  }, [favorites])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/university-media/index.json', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : {})
      .then((manifest) => {
        if (!controller.signal.aborted && manifest && typeof manifest === 'object' && !Array.isArray(manifest)) {
          setPhotos(manifest as Record<string, Picture>)
        }
      }).catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (searchedCourse.length < 2) return
    const controller = new AbortController()
    fetch('/api/institutions/geography?' + geographyKey, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : undefined)
      .then((result) => {
        if (!controller.signal.aborted) setGeography({ key: geographyKey, course: searchedCourse, result })
      }).catch(() => { if (!controller.signal.aborted) setGeography({ key: geographyKey, course: searchedCourse }) })
    return () => controller.abort()
  }, [geographyKey, searchedCourse])

  useEffect(() => {
    if (!searchable) return
    const control = new AbortController()
    const timer = window.setTimeout(async () => {
      setError(undefined)
      setData(undefined)
      try {
        const params = new URLSearchParams({ course: searchedCourse, page: String(page) })
        for (const [key, value] of Object.entries(filters)) if (key !== 'title' && value.trim()) params.set(key, value.trim())
        if (city) {
          params.set('city', city.name)
          if (/^\d{7}$/.test(city.code)) params.set('city_code', city.code)
        }
        const response = await fetch('/api/institutions?' + params, { signal: control.signal })
        if (response.status === 503) {
          if (!control.signal.aborted) setError('temporary')
          return
        }
        if (!response.ok) throw new Error()
        const result: SearchResult = await response.json()
        if (!['ready', 'unavailable'].includes(result.status) || !Array.isArray(result.items)) throw new Error()
        if (!control.signal.aborted) setData(result)
      } catch {
        if (!control.signal.aborted) setError('communication')
      }
    }, 180)
    return () => { clearTimeout(timer); control.abort() }
  }, [searchable, searchedCourse, filters, page, retry, city])

  function change(key: keyof Filters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value,
      ...(key === 'state' || key === 'title' ? { city: '' } : {}), ...(key === 'title' ? { state: '' } : {}) }))
    setData(undefined)
    setError(undefined)
    setPage(1)
  }

  function setPageNumber(next: number) {
    setData(undefined)
    setError(undefined)
    setPage(next)
  }

  function chooseDestination(next: Destination) {
    setDestination(next)
    if (next === 'national') {
      change('state', '')
    } else if (statePicker.current?.disabled) {
      coursePicker.current?.focus()
    } else if (next === 'regional' && filters.state && !cityPicker.current?.disabled) {
      cityPicker.current?.focus()
    } else {
      statePicker.current?.focus()
    }
  }

  function toggleComparison(item: Institution) {
    setComparison((items) => items.some(({ id }) => id === item.id)
      ? items.filter(({ id }) => id !== item.id)
      : items.length < 3 ? [...items, item] : items)
  }

  const unavailable = data?.status === 'unavailable'
  const ready = data?.status === 'ready'
  const hasFilters = Object.entries(filters).some(([key, value]) => key !== 'order' && value.trim())
  const partial = unavailable || !!error
  const references = partial ? matchingReferences(searchedCourse, filters, city, [uniriosOffer, ...verifiedInstitutions])
    : ready && !data.total ? matchingReferences(searchedCourse, filters, city, [uniriosOffer]) : []
  const total = ready && data.total ? data.total : references.length
  const size = ready && data.total ? data.page_size : pageSize
  const results = ready && data.total ? data.items : references.slice((page - 1) * size, page * size)
  const source = ready && data.total ? data.source : universitySource
  const institutionCount = ready && data.total ? data.institution_total ?? data.total :
    new Set(references.map((item) => item.ies_code || normalize(item.name))).size
  const nearby = city?.region != null ? (visibleCities ?? []).filter((item) => item.code !== city.code && item.region === city.region) : []
  const shown = favoriteOnly ? favorites : results

  return <GlassCard className="journey-card journey-institutions" id="onde-estudar" tabIndex={-1}>
    <div className="journey-card-heading"><Building2 aria-hidden="true" /><h2>Onde você quer construir seu futuro?</h2></div>
    <p>Descubra as instituições que oferecem a graduação que combina com você.</p>
    <div className="university-destinations">
      {destinations.map(({ id, label, Icon }) => <button className="secondary" type="button" key={id}
        aria-pressed={destination === id} onClick={() => chooseDestination(id)}>
        <Icon size={22} aria-hidden="true" />{label}
      </button>)}
    </div>
    {destination === 'regional' && <p className="journey-muted">Escolha seu estado e sua cidade para explorar a região.</p>}
    {searchedCourse && <h3>{'Onde estudar ' + searchedCourse + '?'}</h3>}
    <div className="journey-fields university-location-filters">
      <label>Qual graduação você deseja cursar?
        <input ref={coursePicker} value={filters.title} placeholder={course || 'Ex.: Psicologia'} maxLength={120} onChange={(e) => change('title', e.target.value)} />
      </label>
      <label>Em qual estado você deseja estudar?
        <select ref={statePicker} value={filters.state} disabled={!searchable || geography?.course !== searchedCourse} onChange={(e) => {
          if (destination === 'national' && e.target.value) setDestination('other')
          change('state', e.target.value)
        }}><option value="">Todo o Brasil</option>
          {visibleStates.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}</select>
      </label>
      <label>Em qual cidade você deseja estudar?
        <select ref={cityPicker} value={filters.city} disabled={!filters.state || !visibleCities} onChange={(e) => change('city', e.target.value)}>
          <option value="">{filters.state && visibleCities === undefined ? 'Carregando cidades…' : 'Todas as cidades'}</option>
          {visibleCities?.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}</select>
      </label>
    </div>
    {(favorites.length > 0 || favoriteOnly) && <button type="button" className="secondary university-favorites-toggle" aria-pressed={favoriteOnly}
      onClick={() => setFavoriteOnly(!favoriteOnly)}>{favoriteOnly ? 'Voltar aos resultados' : 'Ver favoritas (' + favorites.length + ')'}</button>}
    {!searchable && !favoriteOnly ? <p>Escolha uma graduação para consultar as instituições.</p> : <>
      <details className="journey-disclosure"><summary>Filtros de instituições <ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="journey-fields">
          <label>Nome da instituição<input value={filters.name} maxLength={150} onChange={(e) => change('name', e.target.value)} /></label>
          <label>Categoria<select value={filters.category} onChange={(e) => change('category', e.target.value)}><option value="">Todas</option><option>Pública</option><option>Privada</option></select></label>
          <label>Modalidade<select value={filters.modality} onChange={(e) => change('modality', e.target.value)}><option value="">Todas</option><option>Presencial</option><option>A distância</option><option>Semipresencial</option></select></label>
          <label>Forma de ingresso<input value={filters.admission} maxLength={60} onChange={(e) => change('admission', e.target.value)} /></label>
          <label>Nota de corte<select value={filters.cutoff} onChange={(e) => change('cutoff', e.target.value)}>
            <option value="">Qualquer disponibilidade</option><option value="available">Com referência</option><option value="unavailable">Sem referência</option></select></label>
          <label>Ordenar por<select value={filters.order} onChange={(e) => change('order', e.target.value)}>
            <option value="institution">Instituição</option><option value="city">Cidade</option></select></label>
        </div>
      </details>
      {comparison.length > 0 && <section className="institution-comparison" aria-label="Comparação de instituições">
        <h3>Comparação de instituições ({comparison.length}/3)</h3>
        <div className="journey-universities">{comparison.map((item) => <Comparison key={item.id} item={item} remove={() => toggleComparison(item)} />)}</div>
      </section>}
      {error && <div className="journey-notice" role="alert">
        {error === 'temporary' ? 'O catálogo está temporariamente indisponível.' : 'Falha de comunicação com o catálogo.'}
        {' '}<button className="secondary" type="button" onClick={() => setRetry((n) => n + 1)}>Tentar novamente</button>
      </div>}
      {unavailable && <p className="journey-notice">A base nacional do Inep ainda não foi importada nesta instalação.</p>}
      {references.length > 0 && <p className="journey-notice">Lista parcial de referências complementares verificadas nas páginas oficiais das instituições.</p>}
      {ready && data.source.states_covered != null && Number(data.source.states_covered) < 27 &&
        <p className="journey-notice">Cobertura incompleta. A importação contém locais identificados em {data.source.states_covered} de 27 UFs.</p>}
      {ready && !!data.source.year && Number(data.source.year) < new Date().getFullYear() - 1 &&
        <p className="journey-notice">Base histórica de {data.source.year}. Confira alterações e ofertas recentes no Cadastro e-MEC.</p>}
      {ready && <p className="journey-muted">O Censo registra dados do ano de referência. Consulte a instituição para confirmar locais de oferta e vagas atuais.</p>}
      {!favoriteOnly && !error && !data ? <div className="institution-loading" role="status">Consultando as instituições…
        <div className="journey-universities" aria-hidden="true">{[1, 2, 3].map((n) => <div key={n} className="journey-skeleton" />)}</div>
      </div> : shown.length === 0 ? <div className="journey-notice">
        {favoriteOnly ? <p>Nenhuma universidade favoritada.</p> : ready && city
          ? <p>Não encontramos instituições com essa graduação na cidade selecionada. Que tal explorar outras cidades próximas?</p>
          : ready ? <p>Nenhuma oferta encontrada com estes filtros.</p> : <p>Nenhuma referência complementar localizada para esta busca.</p>}
        {!favoriteOnly && <div className="result-actions">
          {filters.state && <button className="secondary" type="button" onClick={() => change('city', '')}>Pesquisar em todo o estado</button>}
          {nearby.map((item) => <button key={item.code} className="secondary" type="button" onClick={() => change('city', item.code)}>{item.name}</button>)}
          <button className="secondary" type="button" onClick={() => statePicker.current?.focus()}>Selecionar outro estado</button>
          <button className="secondary" type="button" onClick={() => {
            setFilters((previous) => ({ ...previous, city: '', state: '', modality: 'A distância' })); setDestination('national'); setPageNumber(1)
          }}>Consultar cursos EAD</button>
          {hasFilters && <button className="secondary" type="button" onClick={() => {
            setFilters({ ...initialFilters, title: filters.title }); setDestination('national'); setPageNumber(1)
          }}>Limpar filtros</button>}
        </div>}
        {!!data?.suggestions?.length && <div>
          <p>Títulos próximos no Censo</p>
          <div className="result-actions">{data.suggestions.map((title) => <button className="secondary" type="button" key={title}
            onClick={() => change('title', title)}>{title}</button>)}</div>
        </div>}
      </div> : <>
        {!favoriteOnly && <p className="journey-muted" aria-live="polite"><InterestCounter score={institutionCount} still={still} />
          {institutionCount === 1 ? ' instituição' : ' instituições'} · {total} {source === universitySource
            ? (total === 1 ? 'referência' : 'referências') : (total === 1 ? 'registro' : 'registros')} · {source.label} {source.year}
          {source.imported_at && ' · Importação ' + source.imported_at.split('-').reverse().join('/')}</p>}
        <div className="journey-universities">{shown.map((item) => <OfferCard key={item.id} item={item}
          source={!favoriteOnly ? source : item.id.startsWith('official-') ? universitySource : item.catalogSource ?? censusSource}
          picture={photos[item.ies_code + ':' + item.city_code] ?? photos[item.ies_code + ':' + normalize(item.city ?? '')]}
          selected={selected === item.id} compared={comparison.some(({ id }) => id === item.id)} canCompare={comparison.length < 3}
          favorite={favorites.some(({ id }) => id === item.id)} onFavorite={() => setFavorites((items) =>
            items.some(({ id }) => id === item.id) ? items.filter(({ id }) => id !== item.id) : [...items, { ...item, catalogSource: source }])}
          onSelect={() => onSelect(item)} onCompare={() => toggleComparison(item)} />)}</div>
        {!favoriteOnly && total > size && <div className="result-actions">
          <button className="secondary" disabled={page === 1} onClick={() => setPageNumber(page - 1)}>Anterior</button>
          <span>Página {page} de {Math.ceil(total / size)}</span>
          <button className="secondary" disabled={page * size >= total} onClick={() => setPageNumber(page + 1)}>Próxima</button>
        </div>}
      </>}
      <p><a href={official} target="_blank" rel="noreferrer">Consultar o Cadastro e-MEC</a></p>
    </>}
  </GlassCard>
}
