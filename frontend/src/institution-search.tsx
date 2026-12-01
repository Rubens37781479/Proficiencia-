import { useEffect, useState } from 'react'
import { Building2, ChevronDown, MapPin } from 'lucide-react'
import { verifiedInstitutions } from './verified-institutions'
import { GlassCard } from './visuals'

export type Institution = {
  id: string; name: string; course: string; city: string | null; state: string | null
  category: string | null; modality: string | null; degree: string | null; campus: string | null
  status: string | null; admission: string | null; cutoff: number | null; cutoff_edition: string | null
  cutoff_category: string | null; cutoff_source: string | null; website: string | null
}
type SearchResult = { status: 'ready' | 'unavailable' | 'partial'; items: Institution[]; total: number; page_size: number
  source: { label: string; url: string; year?: string; imported_at?: string } }
const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
const official = 'https://www.gov.br/mec/pt-br/politica-regulacao-supervisao-educacao-superior/cadastro-nacional-de-cursos-e-ies'

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()
}

function verifiedOffers(course: string, filters: {
  state: string; city: string; name: string; category: string; modality: string; admission: string; cutoff: string
}, page: number): SearchResult | undefined {
  const term = normalize(course)
  const offers = verifiedInstitutions.filter((item) => normalize(item.course) === term)
  if (!offers.length) return
  const matching = offers.filter((item) =>
    (!filters.state || item.state === filters.state)
    && normalize(item.city ?? '').includes(normalize(filters.city))
    && normalize(item.name).includes(normalize(filters.name))
    && (!filters.category || item.category === filters.category)
    && (!filters.modality || item.modality === filters.modality)
    && normalize(item.admission ?? '').includes(normalize(filters.admission))
    && filters.cutoff !== 'available')
  return { status: 'partial', items: matching.slice((page - 1) * 9, page * 9), total: matching.length,
    page_size: 9, source: { label: 'Páginas oficiais dos cursos', url: official } }
}

export function InstitutionSearch({ course, selected, onSelect }: {
  course: string; selected?: string; onSelect: (institution: Institution) => void
}) {
  const [filters, setFilters] = useState({ state: '', city: '', name: '', category: '', modality: '', admission: '', cutoff: '' })
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [data, setData] = useState<SearchResult>()
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!course) return
    const control = new AbortController()
    const timer = window.setTimeout(async () => {
      setError(false)
      setData(undefined)
      const verified = verifiedOffers(course, filters, page)
      try {
        const params = new URLSearchParams({ course, page: String(page) })
        for (const [key, value] of Object.entries(filters)) if (value.trim()) params.set(key, value.trim())
        const response = await fetch('/api/institutions?' + params, { signal: control.signal })
        if (!response.ok) throw new Error()
        const result: SearchResult = await response.json()
        if (!control.signal.aborted) setData(result.status === "unavailable" ? verified ?? result : result)
      } catch {
        if (control.signal.aborted) return
        if (verified) setData(verified)
        else setError(true)
      }
    }, 180)
    return () => { clearTimeout(timer); control.abort() }
  }, [course, filters, page, retry])

  function change(key: keyof typeof filters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }))
    setPage(1)
  }

  const unavailable = data?.status === 'unavailable'
  return <GlassCard className="journey-card journey-institutions" id="onde-estudar">
    <div className="journey-card-heading"><Building2 aria-hidden="true" /><h2>{course ? 'Onde estudar ' + course + '?' : 'Onde você pode estudar?'}</h2></div>
    {!course ? <p>Escolha uma graduação para consultar as instituições.</p> : <>
      {!unavailable && <details className="journey-disclosure"><summary>Filtros de instituições <ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="journey-fields">
          <label>Nome da instituição<input value={filters.name} maxLength={150} onChange={(e) => change('name', e.target.value)} /></label>
          <label>Estado<select value={filters.state} onChange={(e) => change('state', e.target.value)}><option value="">Todos</option>{states.map((uf) => <option key={uf}>{uf}</option>)}</select></label>
          <label>Município<input value={filters.city} maxLength={100} onChange={(e) => change('city', e.target.value)} /></label>
          <label>Categoria<select value={filters.category} onChange={(e) => change('category', e.target.value)}><option value="">Todas</option><option>Pública</option><option>Privada</option></select></label>
          <label>Modalidade<select value={filters.modality} onChange={(e) => change('modality', e.target.value)}><option value="">Todas</option><option>Presencial</option><option>A distância</option></select></label>
          <label>Forma de ingresso<input value={filters.admission} maxLength={60} onChange={(e) => change('admission', e.target.value)} /></label>
          <label>Nota de corte<select value={filters.cutoff} onChange={(e) => change('cutoff', e.target.value)}>
            <option value="">Qualquer disponibilidade</option><option value="available">Com referência</option><option value="unavailable">Sem referência</option></select></label>
        </div>
      </details>}
      {data?.status === "partial" && <p className="journey-notice">Lista parcial, verificada nas páginas oficiais das universidades. Consulte o e-MEC para ampliar a busca.</p>}
      {error ? <div className="journey-notice" role="alert">Não foi possível consultar o catálogo nesta tentativa. <button className="secondary" type="button" onClick={() => setRetry((n) => n + 1)}>Tentar novamente</button></div>
        : !data ? <div className="journey-skeleton" role="status">Consultando as instituições…</div>
        : unavailable ? <p className="journey-notice">O catálogo oficial ainda não está disponível nesta instalação. Você pode pesquisar o curso no Cadastro e-MEC.</p>
        : !data.total ? <p className="journey-notice">Nenhuma oferta encontrada com estes filtros.</p>
        : <>
          <p className="journey-muted">{data.total} ofertas · {data.source.label} {data.source.year}
            {data.source.imported_at && ' · Importação: ' + data.source.imported_at.split('-').reverse().join('/')}</p>
          <div className="journey-universities">{data.items.map((item) => <details className="journey-university" key={item.id}>
            <summary><strong>{item.name}</strong><span><MapPin size={14} aria-hidden="true" />{[item.city, item.state].filter(Boolean).join(' · ') || 'Local não informado'}</span></summary>
            <p>{item.course}{item.degree ? " · " + item.degree : ""} · {item.modality ?? 'Modalidade não informada'}</p>
            <p>{item.category ?? 'Categoria não informada'} · {item.status ?? 'Situação não informada'}</p>
            <p>Campus: {item.campus ?? 'Informação não disponível'} · Ingresso: {item.admission ?? 'Informação não disponível'}</p>
            {item.cutoff !== null && item.cutoff_edition && item.cutoff_category && item.cutoff_source
              ? <p>Referência histórica: {item.cutoff} · {item.cutoff_edition} · {item.cutoff_category} · <a href={item.cutoff_source}>Fonte</a></p>
              : <p>Nota de corte histórica não disponível.</p>}
            {item.website && <p><a href={item.website} target="_blank" rel="noreferrer">Página oficial da instituição</a></p>}
            <button type="button" className="secondary" aria-pressed={selected === item.id} onClick={() => onSelect(item)}>
              {selected === item.id ? 'Instituição no seu objetivo' : 'Usar no meu objetivo'}
            </button>
          </details>)}</div>
          <div className="result-actions"><button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <span>Página {page} de {Math.ceil(data.total / data.page_size)}</span>
            <button className="secondary" disabled={page * data.page_size >= data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>
        </>}
      <p><a href={official} target="_blank" rel="noreferrer">Consultar o Cadastro e-MEC</a></p>
    </>}
  </GlassCard>
}
