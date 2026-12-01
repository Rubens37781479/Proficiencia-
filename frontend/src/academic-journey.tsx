import { useEffect, useState } from 'react'
import { isStudyArea, type GeneralResult } from './assessment-api'
import { trails } from './trails'
import { careerTheme, themeStyle } from './career-themes'
import { JourneyOverview, enemAreas, type AreaId, type Preparation } from './journey-overview'
import type { Institution } from './institution-search'
import './journey.css'

export const journeyKey = 'proficiencia:academico'
type Scores = Partial<Record<AreaId, number>>
type AcademicRecord = { origin: 'enem' | 'simulado'; scores: Scores }
type Journey = {
  course: string; institution?: string; areaId?: string; offer?: Institution; target: string
  record?: AcademicRecord; reference?: number
}

export function readJourney(): Journey {
  const empty: Journey = { course: '', target: '' }
  try {
    const saved = JSON.parse(sessionStorage.getItem(journeyKey) ?? '{}')
    const { course, institution, areaId, offer, target, record, grades, reference } = saved
    if (!record && Array.isArray(grades)) {
      const groups = new Map<string, AcademicRecord>()
      for (const grade of grades) {
        const area = enemAreas.find(({ label, short }) => grade.label === label || grade.label === short)
        if (!area || !grade.edition || !['ENEM informado', 'Simulado externo'].includes(grade.origin)
            || !Number.isFinite(grade.score) || grade.score < 0 || grade.score > 1000) continue
        const groupKey = JSON.stringify([grade.origin, grade.edition])
        const group = groups.get(groupKey) ?? { origin: grade.origin === 'ENEM informado' ? 'enem' : 'simulado', scores: {} }
        group.scores[area.id] = grade.score
        groups.set(groupKey, group)
      }
      return { ...empty, course, institution, areaId, offer, target: target ?? '',
        record: [...groups.values()].reverse().find(({ scores }) => Object.keys(scores).length === 5) }
    }
    return { ...empty, ...Object.fromEntries(Object.entries({ course, institution, areaId, offer, target, record, reference })
      .filter(([, value]) => value !== undefined)) }
  } catch {
    return empty
  }
}

export function AcademicJourney({ vocational, name, dark, still, onTheme, onFinish }: {
  vocational?: GeneralResult; name?: string; dark: boolean; still: boolean; onTheme: (id?: string) => void; onFinish: () => void
}) {
  const [data, setData] = useState(readJourney)
  const [calculation, setCalculation] = useState<{ request: string; result?: Preparation; error?: string }>()
  const [retry, setRetry] = useState(0)
  const leaders = vocational?.recommendations.filter(({ rank }) => rank === 1) ?? []
  const area = trails.find((trail) => trail.id === data.areaId)
    ?? trails.find((trail) => (trail.courses as readonly string[]).includes(data.course))
    ?? (data.areaId === undefined && leaders.length === 1 ? trails.find((trail) => trail.id === leaders[0].id) : undefined)
  const target = data.target?.trim() ? Number(data.target.replace(',', '.')) : undefined
  const report = vocational?.academic
  const request = report
    ? data.offer && !data.offer.id.startsWith('official-') ? JSON.stringify({ offer_id: data.offer.id, reference: data.reference,
      observed: Object.fromEntries(report.areas.map(({ id, score }) => [id, score])) }) : null
    : data.offer || data.record ? JSON.stringify({ scores: data.record?.scores ?? {},
      target: target && target > 0 && target <= 1000 ? target : undefined, offer_id: data.offer?.id, reference: data.reference }) : null
  const result = calculation?.request === request ? calculation.result : undefined

  useEffect(() => {
    onTheme(area?.id)
    return () => onTheme(undefined)
  }, [area?.id, onTheme])

  useEffect(() => {
    try { sessionStorage.setItem(journeyKey, JSON.stringify(data)) } catch { /* Optional storage. */ }
  }, [data])

  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    fetch('/api/academic/preparation', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: request, signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) throw new Error('A API conectada não possui o serviço de preparação. Inicie a versão atual do backend.')
        if (!response.ok) throw new Error('Não foi possível consultar a preparação. Os dados salvos foram mantidos.')
        const result = await response.json()
        if (!Array.isArray(result?.references) || (report ? !Array.isArray(result.study_areas) || !result.study_areas.every(isStudyArea)
          : !Array.isArray(result.areas) || !Array.isArray(result.priorities))) {
          throw new Error('A API retornou um formato incompatível de preparação.')
        }
        return result
      })
      .then((result: Preparation) => { if (!controller.signal.aborted) setCalculation({ request, result }) })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setCalculation({ request, error: error instanceof TypeError
          ? 'Não foi possível conectar à API de preparação. Os dados salvos foram mantidos.'
          : error instanceof Error ? error.message : 'Não foi possível consultar a preparação.' })
      })
    return () => controller.abort()
  }, [request, retry, report])

  return <article className="journey journey-dashboard journey-bento" data-still={still} style={themeStyle(careerTheme(area?.id), dark)}>
    <JourneyOverview still={still} vocational={vocational} name={name} area={area} course={data.course} target={data.target || ''}
      institution={data.institution} offer={data.offer} record={data.record} preparation={result}
      failure={calculation?.request === request ? calculation.error : undefined} onRetry={() => setRetry((value) => value + 1)}
      onArea={(areaId) => setData((previous) => ({ ...previous, areaId, course: '', institution: undefined, offer: undefined, reference: undefined }))}
      onCourse={(course) => setData((previous) => ({ ...previous, course, institution: undefined, offer: undefined, reference: undefined }))}
      onSelect={(offer) => setData((previous) => ({ ...previous, course: offer.course, offer, institution: offer.name, reference: undefined }))}
      onRecord={(record) => setData((previous) => ({ ...previous, record }))}
      onTarget={(target) => setData((previous) => ({ ...previous, target }))}
      onReference={(reference) => setData((previous) => ({ ...previous, reference }))}
      onFinish={vocational ? onFinish : undefined} />
  </article>
}
