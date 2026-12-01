export const impactTiming = {
  converge: 2880,
  retreat: 3750,
  approach: 4750,
  burst: 5320,
  result: 6400,
  end: 8700,
  still: 1350,
  particleLifetime: 1300,
} as const

export const impactStages = ['orbit', 'converge', 'retreat', 'approach', 'burst', 'result'] as const
export type ImpactStage = typeof impactStages[number]

// The last symbol is still visible as the orbit begins to converge.
export const iconIntervals = [375, 345, 320, 295, 267, 240, 217, 193, 165, 148, 125, 105]
export const impactParticles = { desktop: 88, compact: 42, maxPixels: 2_300_000, maxDpr: 1.5 }
export const revealSymbolLayout = (id: string) => 'impact-symbol-' + id
