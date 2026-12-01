import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, GraduationCap } from 'lucide-react'
import { themeStyle, careerTheme } from './career-themes'
import { trails, type Trail } from './trails'
import type { GeneralResult } from './assessment-api'

export type OptionGroup = { title?: string; items: { value: string; label: string; trail?: Trail }[] }
const folded = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function areaOptions(result?: GeneralResult): OptionGroup[] {
  const item = (trail: Trail) => ({ value: trail.id, label: trail.name, trail })
  const suggested = result?.recommendations.flatMap(({ id }) => trails.filter((trail) => trail.id === id)) ?? []
  return [
    ...(suggested.length ? [{ title: 'Áreas recomendadas para você', items: suggested.map(item) }] : []),
    { title: 'Todas as áreas profissionais', items: trails.map(item) },
  ]
}

export function courseOptions(area?: Trail, selected?: string): OptionGroup[] {
  const groups: OptionGroup[] = (area ? [area] : trails).map((trail) => ({
    title: trail.name, items: trail.courses.map((course) => ({ value: course, label: course, trail })),
  }))
  if (selected && !groups.some(({ items }) => items.some(({ value }) => value === selected))) {
    groups.unshift({ title: 'Graduação selecionada', items: [{ value: selected, label: selected, trail: area }] })
  }
  return groups
}

export function ObjectivePicker({ label, value, groups, onSelect, placeholder, searchCatalog = false }: {
  label: string; value: string; groups: OptionGroup[]; onSelect: (value: string, areaId?: string) => void; placeholder: string
  searchCatalog?: boolean
}) {
  const details = useRef<HTMLDetailsElement>(null)
  const summary = useRef<HTMLElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const closing = useRef<Animation | null>(null)
  const valueId = useId()
  const [query, setQuery] = useState('')
  const [catalog, setCatalog] = useState<{ query: string; items: string[] }>()
  useEffect(() => {
    if (!searchCatalog || query.trim().length < 2) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch('/api/institutions/courses?' + new URLSearchParams({ q: query.trim() }), { signal: controller.signal })
        .then((response) => response.ok ? response.json() : null)
        .then((data) => {
          if (!controller.signal.aborted && Array.isArray(data?.items)) {
            const items = data.items.flatMap((item: { course?: string }) => typeof item.course === 'string' ? [item.course] : [])
            setCatalog({ query, items: [...new Set<string>(items)] })
          }
        }).catch(() => {})
    }, 160)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [searchCatalog, query])
  const selected = groups.flatMap(({ items }) => items).find((item) => item.value === value)
  const Icon = selected?.trail?.icons[0] ?? GraduationCap
  const found = groups.map((group) => ({ ...group, items: group.items.filter(({ label }) => folded(label).includes(folded(query.trim()))) }))
    .filter(({ items }) => items.length)
  if (query && catalog?.query === query) {
    const seen = new Set(groups.flatMap(({ items }) => items.map(({ label }) => folded(label))))
    const extra = catalog.items.filter((item) => !seen.has(folded(item)))
    if (extra.length) found.push({ title: 'Catálogo nacional', items: extra.map((item) => ({ value: item, label: item })) })
  }
  useEffect(() => () => closing.current?.cancel(), [])

  function close(restoreFocus = true) {
    const element = details.current
    if (!element?.open || closing.current) return
    const complete = () => {
      const restore = restoreFocus && element.contains(document.activeElement)
      element.open = false
      closing.current = null
      if (restore) summary.current?.focus()
    }
    if (!menu.current?.animate || element.closest('[data-animations-paused="true"]')
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      complete()
      return
    }
    const animation = menu.current.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-3px)' }],
      { duration: 120, easing: 'ease-in', fill: 'forwards' })
    closing.current = animation
    animation.finished.then(() => { complete(); animation.cancel() }).catch(() => {})
  }
  return <details className="objective-picker" ref={details} onToggle={(event) => {
    if (event.currentTarget.open) search.current?.focus()
    else setQuery('')
  }} onBlur={(event) => {
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) close(false)
  }} onKeyDown={(event) => {
    if (event.key === 'Escape' && details.current?.open) { event.preventDefault(); event.stopPropagation(); close() }
    if (details.current?.open && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      const items = [...details.current.querySelectorAll<HTMLButtonElement>('.objective-options button')]
      if (!items.length) return
      event.preventDefault()
      const index = items.indexOf(document.activeElement as HTMLButtonElement)
      const next = event.key === 'ArrowDown' ? (index + 1) % items.length : index <= 0 ? items.length - 1 : index - 1
      items[next]?.focus()
    }
  }}>
    <summary ref={summary} aria-label={label} aria-describedby={valueId} onClick={(event) => {
      if (details.current?.open) { event.preventDefault(); close() }
    }}><Icon size={20} aria-hidden="true" />
      <span><small>{label}</small><strong id={valueId}>{selected?.label ?? placeholder}</strong></span><ChevronDown size={17} aria-hidden="true" />
    </summary>
    <div className="objective-menu" ref={menu}>
      <input ref={search} aria-label={'Pesquisar ' + label.toLowerCase()} placeholder="Pesquisar" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="objective-options">
        {found.map(({ title, items }, index) => <div key={title ?? index}>
          {title && <p>{title}</p>}
          {items.map((item) => {
            const ItemIcon = item.trail?.icons[0] ?? GraduationCap
            return <button key={item.value} type="button" aria-pressed={item.value === value}
              onClick={() => { onSelect(item.value, item.trail?.id); close() }}>
              <ItemIcon size={17} aria-hidden="true" />{item.label}{item.value === value && <Check size={17} aria-hidden="true" />}
            </button>
          })}
        </div>)}
        {!found.length && <p role="status">Nenhuma opção encontrada.</p>}
      </div>
    </div>
  </details>
}

export function ObjectiveDialog({ result, areaId, course, dark, onCancel, onConfirm }: {
  result?: GeneralResult; areaId?: string; course: string; dark: boolean; onCancel: () => void
  onConfirm: (areaId: string, course: string) => void
}) {
  const [area, setArea] = useState(areaId ?? '')
  const [degree, setDegree] = useState(course)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    const trigger = document.activeElement
    element?.showModal()
    return () => { element?.close(); if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus() }
  }, [])
  return <dialog ref={dialog} aria-labelledby="objective-dialog-title" className="objective-dialog"
    style={themeStyle(careerTheme(area), dark)} onCancel={(e) => { e.preventDefault(); onCancel() }}>
    <h2 id="objective-dialog-title">Escolha seu objetivo profissional</h2>
    <div className="objective-dialog-fields">
      <ObjectivePicker label="Área profissional" value={area} groups={areaOptions(result)} placeholder="Escolha uma área"
        onSelect={(id) => { setArea(id); setDegree('') }} />
      <ObjectivePicker label="Graduação" value={degree} groups={courseOptions(trails.find(({ id }) => id === area), degree)}
        placeholder="Escolha uma graduação" onSelect={(value, id) => { setDegree(value); if (id) setArea(id) }} />
    </div>
    <div className="result-actions">
      <button className="secondary" type="button" onClick={onCancel}>Cancelar</button>
      <button className="primary" type="button" disabled={!area || !degree} onClick={() => onConfirm(area, degree)}>Confirmar objetivo</button>
    </div>
  </dialog>
}
