import { useEffect, useState, type CSSProperties } from 'react'
import { Building2, ChevronDown, GraduationCap, MapPin } from 'lucide-react'
import { uniriosOffer, verifiedInstitutions } from './verified-institutions'
import { GlassCard } from './visuals'
import type { Trail } from './trails'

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
type Source = { label: string; url: string; year?: string; imported_at?: string; states_covered?: string; availability?: string }
type Entry = { id: string; name: string }
type Location = { code: string; name: string }
type Geography = { status: 'ready' | 'unavailable'; cities: Location[] }
type SearchResult = { status: 'ready' | 'unavailable'; items: Entry[]; total: number; page_size: number; source: Source }

export const favoritesKey = 'proficiencia:universidades-favoritas'
const pageSize = 12
const states = [
  ['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'], ['AM', 'Amazonas'], ['BA', 'Bahia'],
  ['CE', 'Ceará'], ['DF', 'Distrito Federal'], ['ES', 'Espírito Santo'], ['GO', 'Goiás'],
  ['MA', 'Maranhão'], ['MT', 'Mato Grosso'], ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'],
  ['PA', 'Pará'], ['PB', 'Paraíba'], ['PR', 'Paraná'], ['PE', 'Pernambuco'], ['PI', 'Piauí'],
  ['RJ', 'Rio de Janeiro'], ['RN', 'Rio Grande do Norte'], ['RS', 'Rio Grande do Sul'],
  ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'], ['SP', 'São Paulo'],
  ['SE', 'Sergipe'], ['TO', 'Tocantins'],
]
const referenceOffers = [uniriosOffer, ...verifiedInstitutions]
const official = 'https://emec.mec.gov.br/'

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

function courseKey(text: string) {
  const key = normalize(text)
  return key === 'sistema de informacao' ? 'sistemas de informacao' : key
}

function useCatalog<T>(path: string, retry: number, validate: (data: T) => boolean) {
  const [request, setRequest] = useState<{ path: string; retry: number; data?: T; failure?: 'connection' | 'catalog' }>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      controller.abort()
      setRequest({ path, retry, failure: 'connection' })
    }, 12000)
    fetch('/api/institutions' + path, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 503) {
          if (!controller.signal.aborted) setRequest({ path, retry, failure: 'catalog' })
          return
        }
        if (!response.ok) throw new Error(String(response.status))
        const data: T = await response.json()
        if (!validate(data)) throw new Error('Resposta inválida')
        if (!controller.signal.aborted) setRequest({ path, retry, data })
      })
      .catch(() => { if (!controller.signal.aborted) setRequest({ path, retry, failure: 'connection' }) })
      .finally(() => window.clearTimeout(timeout))
    return () => { window.clearTimeout(timeout); controller.abort() }
  }, [path, retry, validate])
  return request?.path === path && request.retry === retry ? request : undefined
}

function validGeography(data: Geography) {
  return ['ready', 'unavailable'].includes(data?.status) && Array.isArray(data.cities)
}

function validResults(data: SearchResult) {
  return ['ready', 'unavailable'].includes(data?.status) && Array.isArray(data.items)
}

function validLocations(data: { items: Location[] }) {
  return Array.isArray(data?.items)
}

export function InstitutionSearch({ course, area, state, city, onState, onCity }: {
  course: string; area?: Trail; state: string; city: string
  onState: (state: string) => void; onCity: (city: string) => void
}) {
  const [paging, setPaging] = useState({ scope: '', page: 1 })
  const [retry, setRetry] = useState(0)
  const [stateQuery, setStateQuery] = useState('')
  const [cityQuery, setCityQuery] = useState('')
  const CourseIcon = area?.icons[0] ?? GraduationCap
  const searchable = course.trim().length >= 2
  const geography = useCatalog<Geography>(searchable && state
    ? '/geography?' + new URLSearchParams({ course, state }) : '', retry, validGeography)
  const stateList = useCatalog('/states', retry, validLocations)
  const fallbackCities = useCatalog(geography && !geography.data && state
    ? '/municipalities?' + new URLSearchParams({ state }) : '', retry, validLocations)
  const localReferences = referenceOffers.filter((item) => courseKey(item.course) === courseKey(course) && (!state || item.state === state))
  const referenceCities = [...new Map(localReferences.flatMap(({ city, city_code }) => city
    ? [[city_code || city, { code: city_code || city, name: city }] as const] : [])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const cities = geography?.data?.cities.length || geography?.data?.status === 'ready' ? geography.data.cities
    : fallbackCities?.data?.items ?? (geography ? referenceCities : [])
  const selectedCity = cities.find((item) => item.code === city)
  const invalidCity = !!city && (!state || (geography?.data?.status === 'ready' && !selectedCity))
  useEffect(() => {
    if (invalidCity) onCity('')
  }, [invalidCity, onCity])

  const scope = JSON.stringify([course, state, city])
  const page = paging.scope === scope ? paging.page : 1
  const params = new URLSearchParams({ course, state, group_by: 'institution', page: String(page), page_size: String(pageSize) })
  if (selectedCity) {
    params.set('city', selectedCity.name)
    if (/^\d{7}$/.test(selectedCity.code)) params.set('city_code', selectedCity.code)
  } else if (state && city && !invalidCity) {
    params.set(/^\d{7}$/.test(city) ? 'city_code' : 'city', city)
  }
  const search = useCatalog<SearchResult>(searchable && (!city || !state || geography)
    ? '?' + params : '', retry, validResults)
  const catalog = search?.data
  const ready = catalog?.status === 'ready'
  const references = [...new Map(localReferences
    .filter((item) => !city || invalidCity || city === item.city_code || normalize(selectedCity?.name ?? city) === normalize(item.city ?? ''))
    .map(({ id, name }) => [normalize(name), { id, name }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const results = ready ? catalog.items : search ? references : []
  const total = ready ? catalog.total : results.length
  const partial = ready && catalog.source.states_covered != null && Number(catalog.source.states_covered) < states.length
  const stateOptions = stateList?.data?.items ?? states.map(([code, name]) => ({ code, name }))
  const catalogNotice = catalog?.source.availability === 'not_imported' ? 'A base nacional do Inep ainda não foi importada.'
    : search?.failure === 'connection' ? 'Não foi possível conectar ao serviço de universidades.'
      : 'O catálogo nacional está indisponível no momento.'

  useEffect(() => { setCityQuery('') }, [state, course])

  return <GlassCard className="journey-card journey-institutions" id="onde-estudar" tabIndex={-1}>
    <header className="university-search-heading">
      <h2>Onde começa seu futuro?</h2>
      <p>Encontre sua próxima universidade.</p>
    </header>
    {!searchable ? <p className="journey-muted">Escolha uma graduação no seu objetivo profissional para buscar instituições.</p> : <>
      <div className="university-subject">
        <span className="university-subject-icon"><CourseIcon size={21} aria-hidden="true" /></span>
        <div><span>Graduação escolhida</span><h3>{course}</h3></div>
      </div>
      <div className="university-location-filters">
        <div className="university-location-field">
          <label htmlFor="university-state">Em qual estado?</label>
          <input aria-label="Pesquisar estado" placeholder="Pesquisar estado" value={stateQuery}
            onChange={(event) => setStateQuery(event.target.value)} />
          <span className="university-select">
            <MapPin size={17} aria-hidden="true" />
            <select id="university-state" value={state} onChange={(event) => { setStateQuery(''); setPaging({ scope: '', page: 1 }); onState(event.target.value) }}>
              <option value="">Todos os estados</option>
              {stateOptions.filter(({ code, name }) => code === state || normalize(code + ' ' + name).includes(normalize(stateQuery)))
                .map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
        </div>
        <div className="university-location-field">
          <label htmlFor="university-city">Em qual cidade?</label>
          <input aria-label="Pesquisar cidade" placeholder="Pesquisar cidade" disabled={!cities.length} value={cityQuery}
            onChange={(event) => setCityQuery(event.target.value)} />
          <span className="university-select">
            <MapPin size={17} aria-hidden="true" />
            <select id="university-city" value={selectedCity?.code ?? ''} disabled={!cities.length}
              onChange={(event) => { setCityQuery(''); setPaging({ scope: '', page: 1 }); onCity(event.target.value) }}>
              <option value="">{!state ? 'Selecione um estado' : !geography ? 'Carregando cidades…'
                : cities.length ? 'Todas as cidades' : 'Nenhuma cidade disponível'}</option>
              {cities.filter(({ code, name }) => code === city || normalize(name).includes(normalize(cityQuery)))
                .map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
          {state && geography && geography.data?.status !== 'ready' && cities.length > 0 &&
            <small className="journey-muted">Municípios de referência. A oferta do curso depende da consulta ao catálogo.</small>}
        </div>
      </div>

      {search && !ready && <p className="university-note">
        {catalogNotice}{results.length > 0 && ' A lista mostra referências verificadas.'}
        {' '}<button type="button" onClick={() => setRetry((value) => value + 1)}>Tentar novamente</button>
      </p>}
      {partial && <p className="university-note">O catálogo disponível tem cobertura parcial.</p>}
      {state && geography && !geography.data && ready && <p className="university-note">
        As cidades do catálogo estão indisponíveis.{' '}
        <button type="button" onClick={() => setRetry((value) => value + 1)}>Tentar novamente</button>
      </p>}
      <div className="university-results" aria-live="polite" aria-busy={!search}>
        {!search ? <div role="status" className="university-loading">
          <p className="journey-muted">Buscando instituições…</p><div aria-hidden="true"><span /><span /><span /></div>
        </div> : <>
          {(ready || results.length > 0) && <h3>{total.toLocaleString('pt-BR')} {total === 1 ? 'instituição encontrada' : 'instituições encontradas'}</h3>}
          {results.length > 0 && <ul className="university-list" key={scope + ':' + page}>
            {results.map(({ id, name }, index) => <li key={id} style={{ '--row-delay': index * 35 + 'ms' } as CSSProperties}>
              <Building2 size={17} aria-hidden="true" /><span>{name}</span>
            </li>)}
          </ul>}
          {ready && !total && <p className="journey-muted">Nenhuma instituição oferece essa graduação nos filtros consultados no catálogo.</p>}
        </>}
      </div>
      {ready && total > catalog.page_size && <nav className="university-pages" aria-label="Páginas de instituições">
        <button type="button" className="secondary" disabled={page === 1}
          onClick={() => setPaging({ scope, page: page - 1 })}>Anterior</button>
        <span>{page} de {Math.ceil(total / catalog.page_size)}</span>
        <button type="button" className="secondary" disabled={page * catalog.page_size >= total}
          onClick={() => setPaging({ scope, page: page + 1 })}>Próxima</button>
      </nav>}
      <footer className="university-source">
        <a href={ready ? catalog.source.url : official} target="_blank" rel="noreferrer">
          {ready ? 'Censo da Educação Superior' + (catalog.source.year ? ' · ' + catalog.source.year : '') : 'Consultar Cadastro e-MEC'}
        </a>
      </footer>
    </>}
  </GlassCard>
}
