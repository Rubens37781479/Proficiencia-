import assert from 'node:assert/strict'
import test from 'node:test'
import { assessmentApi, assessmentProgress, createSubmission } from '../frontend/src/assessment-api.ts'

const survey = {
  version: 'geral-2',
  questions: [{ id: 'a', prompt: 'Teste' }, { id: 'b', prompt: 'Teste 2' }],
  choices: ['0', '1', '2', '3', '4'],
}
const signal = new AbortController().signal

test('progresso identifica respostas válidas, aceita zero e ignora chaves desconhecidas', () => {
  const answers = { a: 0, c: 4 }
  assert.equal(assessmentProgress(survey, answers), 1)
  assert.equal(assessmentProgress(survey, { ...answers, b: 5 }), 1)
  assert.deepEqual(createSubmission(survey, { ...answers, a: 3 }), {
    version: 'geral-2',
    answers: [{ id: 'a', value: 3 }],
  })
  assert.throws(() => createSubmission(survey, { a: -1 }), /resposta inválida/)
})

test('envio usa contrato versionado e recebe resultado vazio válido', async () => {
  const result = {
    version: survey.version, scoring_version: 'riasec-1', answered: 2, total: 2,
    threshold: 75, dimensions: [], recommendations: [], insufficient: ['design'],
  }
  const api = assessmentApi(async (url, init) => {
    assert.equal(url, '/api/evaluations')
    assert.equal(init.method, 'POST')
    assert.equal(init.signal, signal)
    assert.deepEqual(JSON.parse(init.body), createSubmission(survey, { a: 0, b: 0 }))
    return Response.json(result)
  })
  assert.deepEqual(await api.general(survey, { a: 0, b: 0 }, signal), result)
})

test('erros HTTP e formatos incompatíveis geram erros tratáveis', async () => {
  const unavailable = assessmentApi(async () => Response.json({ detail: 'Versão indisponível.' }, { status: 409 }))
  await assert.rejects(unavailable.general(survey, {}, signal), /Versão indisponível/)
  const incompatible = assessmentApi(async () => Response.json({ version: survey.version }))
  await assert.rejects(incompatible.questionnaire(undefined, signal), /dados incompatíveis/)
  await assert.rejects(incompatible.supplement('design', survey, {}, signal), /dados incompatíveis/)
})

test('envia o código do formulário e valida as escolhas específicas de cada pergunta', () => {
  const integrated = { ...survey, version: 'geral-5', form: '30-5-5-0000000000000000',
    questions: [{ id: 'a', prompt: 'Exemplo', choices: ['A', 'B', 'Não sei'] }] }
  assert.equal(assessmentProgress(integrated, { a: 2 }), 1)
  assert.equal(assessmentProgress(integrated, { a: 3 }), 0)
  assert.deepEqual(createSubmission(integrated, { a: 2 }), {
    version: 'geral-5', form: integrated.form, answers: [{ id: 'a', value: 2 }],
  })
})
