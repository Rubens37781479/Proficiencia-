import assert from 'node:assert/strict'
import test from 'node:test'
import { trails } from '../frontend/src/trails.ts'

test('13 trilhas têm identificadores únicos e fundo próprio', () => {
  assert.equal(trails.length, 13)
  assert.equal(new Set(trails.map((trail) => trail.id)).size, 13)
  assert.equal(new Set(trails.map((trail) => trail.color)).size, 13)
  for (const trail of trails) {
    assert.match(trail.color, /^#[0-9a-f]{6}$/)
    assert.equal(new Set(trail.icons).size, 4)
    assert.ok(trail.courses.length)
  }
})
