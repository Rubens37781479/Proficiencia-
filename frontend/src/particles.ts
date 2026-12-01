import { useEffect, useState } from 'react'

const density = [
  { query: '(min-width: 2300px)', count: 144 },
  { query: '(min-width: 1600px)', count: 108 },
  { query: '(min-width: 1050px)', count: 78 },
  { query: '(min-width: 700px)', count: 48 },
] as const

const depth = [
  { size: [17, 31], opacity: [.05, .12], speed: [49, 65] },
  { size: [27, 49], opacity: [.12, .22], speed: [36, 49] },
  { size: [42, 69], opacity: [.18, .30], speed: [27, 39] },
] as const

export function useParticleCount() {
  function count() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 26
    const regular = density.find(({ query }) => matchMedia(query).matches)?.count ?? 32
    const modestHardware = navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4
    return modestHardware ? Math.min(regular, 54) : regular
  }

  const [value, setValue] = useState(count)
  useEffect(() => {
    const media = [...density.map(({ query }) => matchMedia(query)), matchMedia('(prefers-reduced-motion: reduce)')]
    const update = () => setValue(count())
    for (const query of media) query.addEventListener('change', update)
    return () => {
      for (const query of media) query.removeEventListener('change', update)
    }
  }, [])
  return value
}

function sample(index: number, salt: number) {
  const angle = (index + 1) * 12.9898 + salt * 78.233
  const value = Math.sin(angle) * 43758.5453
  return value - Math.floor(value)
}

export function particle(index: number, count: number) {
  const layer = index % depth.length
  const config = depth[layer]
  const spread = ([from, to]: readonly [number, number], salt: number) => from + (to - from) * sample(index, salt)
  const seconds = spread(config.speed, 3)
  return {
    '--lane': (1 + (index + sample(index, 1)) / count * 95).toFixed(2) + '%',
    '--size': spread(config.size, 2).toFixed(1) + 'px',
    '--speed': seconds.toFixed(1) + 's',
    '--delay': (-seconds * ((index * .61803398875 + .34) % 1)).toFixed(2) + 's',
    '--alpha': spread(config.opacity, 5).toFixed(3),
    '--rotation': spread([-33, 33], 6).toFixed(1) + 'deg',
    '--drift': spread([-29, 29], 7).toFixed(1) + 'px',
    '--still-y': (2 + ((index * .61803398875 + .34) % 1) * 94).toFixed(1) + '%',
    zIndex: layer,
  }
}
