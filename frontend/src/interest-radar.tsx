import type { Dimension } from './assessment-api'

export function InterestRadar({ dimensions }: { dimensions: Dimension[] }) {
  const point = (index: number, score: number) => {
    const angle = -Math.PI / 2 + 2 * Math.PI * index / dimensions.length
    return [130 + Math.cos(angle) * score, 130 + Math.sin(angle) * score]
  }
  const polygon = (radius: number) => dimensions.map((_, index) => point(index, radius).join(',')).join(' ')
  return <svg className="interest-radar" viewBox="0 0 260 260" role="img"
    aria-label={dimensions.map(({ label, score }) => label + ': ' + (score ?? 'evidência insuficiente')).join('; ')}>
    {[25, 50, 75, 100].map((radius) => <polygon key={radius} points={polygon(radius)} className="radar-grid" />)}
    {dimensions.map(({ id, score }, index) => {
      const [x, y] = point(index, 100)
      const [labelX, labelY] = point(index, 118)
      const [scoreX, scoreY] = point(index, score ?? 0)
      return <g key={id}>
        <line className="radar-grid" x1="130" y1="130" x2={x} y2={y} />
        <text x={labelX} y={labelY} dominantBaseline="middle" textAnchor="middle" fill="currentColor">{id}</text>
        {score !== null && <circle cx={scoreX} cy={scoreY} r="4" fill="currentColor" />}
      </g>
    })}
    {!!dimensions.length && dimensions.every(({ score }) => score !== null) &&
      <polygon points={dimensions.map(({ score }, index) => point(index, score!).join(',')).join(' ')} className="radar-score" />}
  </svg>
}
