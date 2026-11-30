import assert from 'node:assert/strict'
import test from 'node:test'
import { questions, scoreInterests } from '../frontend/src/interests.ts'
import { trails } from '../frontend/src/trails.ts'
import { careerDetails } from '../frontend/src/career-details.ts'

test('todas as trilhas têm uma pergunta e conteúdo de carreira', () => {
  const ids = trails.map(({ id }) => id).sort()
  assert.deepEqual(questions.map(({ id }) => id).sort(), ids)
  assert.deepEqual(Object.keys(careerDetails).sort(), ids)
})

test('qualquer trilha pode liderar e o ranking mantém todas as áreas', () => {
  for (const target of questions) {
    const answers = questions.map(({ id }) => Number(id === target.id) * 4)
    const ranked = scoreInterests(answers)
    assert.equal(ranked[0].id, target.id)
    assert.equal(ranked[0].reason, target.prompt)
    assert.equal(ranked.length, trails.length)
  }
})

test('empates, ausência de interesse e respostas incompletas', () => {
  assert.deepEqual(scoreInterests(questions.map(() => 3)).map(({ score }) => score), questions.map(() => 3))
  assert.equal(scoreInterests(questions.map(() => 0))[0].score, 0)
  assert.deepEqual(scoreInterests([4]), [])
  assert.deepEqual(scoreInterests(questions.map(() => 5)), [])
  assert.deepEqual(scoreInterests(new Array(questions.length)), [])
})
