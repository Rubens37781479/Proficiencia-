import assert from 'node:assert/strict'
import test from 'node:test'
import { trails } from '../frontend/src/trails.ts'
import { verifiedInstitutions } from '../frontend/src/verified-institutions.ts'

test('cada graduação da Jornada tem pelo menos uma oferta com fonte oficial', () => {
  for (const course of new Set(trails.flatMap((trail) => [...trail.courses]))) {
    const offers = verifiedInstitutions.filter((offer) => offer.course === course)
    assert.ok(offers.length, course)
    for (const offer of offers) assert.match(new URL(offer.website).hostname, /(^|\.)(ufmg|ufsc|usp|unb)\.br$/)
  }
})
