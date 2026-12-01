import { expect, test, type Page } from '@playwright/test'
import { chooseObjectiveOption } from './objective-tools'

test.beforeEach(async ({ page }, info) => {
  if (info.title.startsWith('4.0')) return
  await page.route('**/api/questionnaire?*', (route) => {
    const url = new URL(route.request().url())
    if (url.searchParams.get('version') === 'geral-5') {
      url.searchParams.set('version', info.title.startsWith('3.0 retoma') ? 'geral-4' : 'geral-3')
    }
    return route.continue({ url: url.toString() })
  })
  await page.route('**/api/areas/*/questionnaire?mode=*', (route) =>
    route.continue({ url: route.request().url().split('?')[0] }))
})

async function start(page: Page) {
  await page.goto('/')
  await page.getByLabel('Como podemos chamar você?').fill('Estudante de teste')
  await page.getByRole('button', { name: 'Começar questionário' }).click()
}

async function answer(page: Page, index: number, final = false) {
  const options = page.locator('.flow-assessment fieldset:enabled')
  await expect(options).toBeVisible()
  const prompt = await page.locator('#question-title').textContent()
  await options.getByRole('radio').nth(index).check()
  await page.getByRole('button', { name: final ? 'Ver meu resultado' : 'Próxima pergunta' }).click()
  if (!final) await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(prompt!)
}

test('fluxo real, edição, progresso, erro, envio único, resultados e aprofundamento múltiplo', async ({ page, request }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  const surveyResponse = await request.get('/api/questionnaire?version=geral-3')
  expect(surveyResponse.ok()).toBeTruthy()
  const survey: { version: string; questions: { id: string; prompt: string }[] } = await surveyResponse.json()
  expect(survey.questions).toHaveLength(10)

  await start(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(survey.questions[0].prompt)
  await expect(page.getByRole('button', { name: 'Próxima pergunta' })).toBeDisabled()
  await answer(page, 2)
  await expect(page.locator('main').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '10')
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  await expect(page.getByRole('radio').nth(2)).toBeChecked()
  await answer(page, 0)

  const highInterest = new Set(['inicio-2', 'inicio-3', 'inicio-4', 'inicio-5'])
  for (const question of survey.questions.slice(1, -1)) {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(question.prompt)
    await answer(page, highInterest.has(question.id) ? 4 : 0)
  }

  let submissions = 0
  await page.route('**/api/evaluations', async (route) => {
    submissions += 1
    const payload = route.request().postDataJSON()
    expect(payload.version).toBe(survey.version)
    expect(payload.answers).toEqual(survey.questions.map(({ id }) => ({
      id, value: highInterest.has(id) ? 4 : 0,
    })))
    expect(payload.name).toBeUndefined()
    if (submissions === 1) {
      await route.fulfill({ status: 503, json: { detail: 'Falha simulada de comunicação.' } })
    } else {
      await route.continue()
    }
  })

  await page.locator('.answer').first().dblclick()
  await expect(page.getByRole('alert')).toHaveText('Falha simulada de comunicação.')
  await expect(page.getByRole('radio').first()).toBeChecked()
  await expect(page.locator('main').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  await page.locator('form').evaluate((form: HTMLFormElement) => {
    form.requestSubmit()
    form.requestSubmit()
  })

  await expect(page.getByRole('heading', { name: 'Áreas recomendadas para você' })).toBeVisible()
  expect(submissions).toBe(2)
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(page.getByRole('heading', { name: 'Tecnologia e programação', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Medicina e saúde', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Direito', exact: true })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'O futuro é feito de escolhas.' })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(2)

  await page.getByRole('link', { name: 'Explorar outras áreas profissionais' }).click()
  await page.getByRole('checkbox', { name: 'Tecnologia e programação', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Medicina e saúde', exact: true }).check()
  await page.getByRole('button', { name: 'Começar aprofundamento (2)' }).click()
  for (let i = 0; i < 7; i++) await answer(page, 3, i === 6)

  await expect(page.getByRole('heading', { name: 'Aprofundamento em Tecnologia e programação' })).toBeVisible()
  await expect(page.getByRole('meter', { name: 'Ciência de dados' })).toHaveAttribute('aria-valuenow', '75')
  await page.getByRole('link', { name: 'Continuar em Medicina e saúde' }).click()
  for (let i = 0; i < 7; i++) await answer(page, 4, i === 6)
  await expect(page.getByRole('meter', { name: 'Enfermagem' })).toHaveAttribute('aria-valuenow', '100')
  await page.getByRole('link', { name: 'Voltar ao resultado geral' }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
  await page.getByRole('link', { name: 'Explorar outras áreas profissionais' }).click()
  await page.getByRole('link', { name: /^Direito/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Direito' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Aprofundar nesta área' })).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('um resultado sem afinidade preserva a exploração e o apagamento local', async ({ page }) => {
  await start(page)
  for (let step = 0; step < 10; step++) await answer(page, 0, step === 9)
  await expect(page.getByText(/Nenhuma área atingiu o limite/)).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Explorar outras áreas profissionais' })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Apagar resultados desta aba' }).click()
  await page.goto('/#/resultado')
  await expect(page.getByText(/Nenhum resultado disponível nesta aba/)).toBeVisible()
})

test('teclado, temas, animações e layout móvel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.locator('.floating-item').first()).toHaveCSS('animation-iteration-count', 'infinite')
  const pause = page.getByRole('button', { name: 'Pausar animações de fundo' })
  await pause.click()
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.floating-item').first()).toHaveCSS('animation-play-state', 'paused')
  await page.getByRole('button', { name: 'Ativar modo escuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Ativar modo claro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await start(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await expect(page.getByRole('radio').first()).toBeChecked()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Voltar', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.floating-item').first()).toHaveCSS('animation-name', 'none')
})


test('recupera falha inicial e permite escolher áreas do catálogo sem avaliação geral', async ({ page, context }) => {
  await page.route('**/api/questionnaire?*', (route) => route.abort(), { times: 1 })
  await start(page)
  await expect(page.getByRole('alert')).toHaveText(/Não foi possível carregar/)
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('radio').first()).toBeVisible()

  await page.getByRole('button', { name: 'Abandonar avaliação' }).click()
  await page.getByRole('button', { name: 'Sair da avaliação', exact: true }).click()
  await page.getByRole('link', { name: 'Trilhas profissionais', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Ciências exatas', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Direito', exact: true }).check()
  await page.getByRole('button', { name: 'Começar aprofundamento (2)' }).click()
  for (let i = 0; i < 3; i++) await answer(page, 1, i === 2)
  await expect(page.getByRole('link', { name: 'Continuar em Direito' })).toBeVisible()

  const newPage = await context.newPage()
  await newPage.goto('/#/aprofundamento/exatas')
  await expect(newPage.getByText(/Nenhum resultado disponível nesta aba/)).toBeVisible()
  await newPage.close()
})


test('temas das 13 trilhas, navegação do navegador e retorno ao institucional', async ({ page }) => {
  await page.goto('/#/trilhas')
  const root = page.locator('.app-shell')
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  await expect(root).toHaveAttribute('data-career-theme', 'institutional')
  await expect(nav.getByRole('link', { name: 'Trilhas profissionais' })).toHaveAttribute('aria-current', 'page')
  const routes = await page.locator('a.card').evaluateAll((cards) => cards.map((card) => card.getAttribute('href')!))
  expect(routes).toHaveLength(13)
  for (const route of routes) {
    const id = route.split('/').at(-1)!
    await page.locator('a.card[href="' + route + '"]').click()
    await expect(root).toHaveAttribute('data-career-theme', id)
    await expect(page.getByRole('navigation', { name: 'Caminho da área profissional' })).toBeVisible()
    await expect(root).toHaveCSS('--trail', /#[a-f0-9]{6}/)
    await page.getByRole('link', { name: 'Explorar outras áreas', exact: true }).click()
    await expect(root).toHaveAttribute('data-career-theme', 'institutional')
  }

  await page.evaluate(() => history.back())
  await expect(root).toHaveAttribute('data-career-theme', 'agrarias')
  await page.getByRole('button', { name: 'Ativar modo escuro' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(root).toHaveAttribute('data-career-theme', 'agrarias')
  await page.evaluate(() => history.forward())
  await expect(root).toHaveAttribute('data-career-theme', 'institutional')

  await page.goto('/#/aprofundar/direito')
  await expect(root).toHaveAttribute('data-career-theme', 'direito')
  await page.getByRole('button', { name: 'Abandonar avaliação' }).click()
  await page.getByRole('button', { name: 'Sair da avaliação', exact: true }).click()
  await page.goto('/#/trilhas/desconhecida')
  await expect(root).toHaveAttribute('data-career-theme', 'institutional')
})

test('menu móvel abre, navega e devolve o foco ao fechar com Escape', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  const menu = page.getByRole('button', { name: 'Abrir menu' })
  await expect(nav).toBeHidden()
  await menu.focus()
  await page.keyboard.press('Enter')
  await expect(nav).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await menu.click()
  await nav.getByRole('link', { name: 'Trilhas profissionais' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Explore caminhos profissionais')
  await expect(nav).toBeHidden()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(320)
})

test('ilha flutuante e fundo em toda a viewport com densidade adaptativa', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/#/trilhas')
  const backdrop = page.locator('.scene-backdrop')
  const island = page.locator('.top')
  await expect(page.locator('.floating-item')).toHaveCount(108)
  await expect(backdrop).toHaveCSS('pointer-events', 'none')
  const full = await backdrop.boundingBox()
  expect(full).toEqual({ x: 0, y: 0, width: 1920, height: 1080 })
  const bounds = (await island.boundingBox())!
  expect(bounds.width).toBeLessThan(1000)
  expect(Math.abs(bounds.x + bounds.width / 2 - 960)).toBeLessThan(2)
  expect(bounds.y).toBe(20)
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(async () => (await island.boundingBox())?.y).toBe(20)

  for (const [width, count] of [[2560, 144], [1280, 78], [820, 48], [360, 32]]) {
    await page.setViewportSize({ width, height: 780 })
    await expect(page.locator('.floating-item')).toHaveCount(count)
    expect(await page.locator('body').evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(width)
  }
})

async function finishGeneral(page: Page) {
  for (let step = 0; step < 10; step++) await answer(page, 4, step === 9)
}

async function realMaximum(request: import('@playwright/test').APIRequestContext) {
  const survey = await (await request.get('/api/questionnaire?version=geral-3')).json()
  const response = await request.post('/api/evaluations', { data: {
    version: survey.version,
    answers: survey.questions.map(({ id }: { id: string }) => ({ id, value: 4 })),
  } })
  expect(response.ok()).toBeTruthy()
  return await response.json() as import('../src/assessment-api').GeneralResult
}

test('as 13 áreas aparecem na revelação simplificada e aplicam seu tema ao pular', async ({ page, request }) => {
  const result = await realMaximum(request)
  expect(result.recommendations).toHaveLength(13)
  let candidate = result.recommendations[0]
  await page.route('**/api/evaluations', (route) => route.fulfill({ json: { ...result, recommendations: [candidate] } }))
  for (const recommendation of result.recommendations) {
    candidate = recommendation
    await start(page)
    await finishGeneral(page)
    const reveal = page.getByRole('region', { name: 'Revelação vocacional' })
    await expect(reveal.getByRole('heading')).toHaveText('Sua maior afinidade profissional')
    await expect(reveal.getByRole('listitem')).toHaveCount(1)
    await expect(reveal.locator('canvas')).toHaveCount(0)
    await reveal.getByRole('button', { name: 'Pular animação' }).click()
    await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', recommendation.id)
    if (recommendation !== result.recommendations.at(-1)) {
      page.once('dialog', (dialog) => dialog.accept())
      await page.getByRole('button', { name: 'Reiniciar avaliação' }).click()
    }
  }
  await page.reload()
  await expect(page.getByRole('region', { name: 'Revelação vocacional' })).toHaveCount(0)
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', candidate.id)
})

test('a revelação completa usa órbita, Canvas e onda antes do resultado', async ({ page, request }) => {
  const result = await realMaximum(request)
  const candidate = result.recommendations.find(({ id }) => id === 'saude')!
  await page.route('**/api/evaluations', (route) => route.fulfill({ json: { ...result, recommendations: [candidate] } }))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await start(page)
  await page.getByRole('button', { name: 'Ativar modo escuro' }).click()
  await finishGeneral(page)
  await expect(page.locator('[data-orbit-icon]')).toHaveCount(13)
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'institutional')
  const scene = page.getByRole('region', { name: 'Revelação vocacional' })
  await expect(scene).toHaveAttribute('data-stage', 'converge', { timeout: 5000 })
  await expect(scene.getByRole('heading')).toHaveText('Seu futuro está tomando forma...')
  await expect(scene).toHaveAttribute('data-stage', 'retreat')
  await expect(scene).toHaveAttribute('data-stage', 'approach')
  await expect(page.locator('canvas.career-burst')).toBeAttached({ timeout: 8000 })
  await expect(page.locator('.impact-shockwaves i')).toHaveCount(3)
  await expect(page.getByRole('heading', { name: 'Sua maior afinidade profissional' })).toBeVisible()
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'saude')
  await expect(page.locator('.scene-layer[data-theme-layer="saude"]')).toBeAttached()
  await expect(page.getByRole('heading', { name: 'Áreas recomendadas para você' })).toBeVisible()
  await expect(page.locator('canvas.career-burst')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('pausa global, empate, ilha recolhida na revelação e evidência insuficiente', async ({ page, request }) => {
  const result = await realMaximum(request)
  let payload = { ...result, recommendations: result.recommendations.slice(0, 2) }
  await page.route('**/api/evaluations', (route) => route.fulfill({ json: payload }))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await start(page)
  await page.getByRole('button', { name: 'Pausar animações de fundo' }).click()
  await finishGeneral(page)
  const reveal = page.getByRole('region', { name: 'Revelação vocacional' })
  await expect(reveal.getByRole('heading')).toHaveText('Suas maiores afinidades profissionais')
  await expect(reveal.getByRole('listitem')).toHaveCount(2)
  await expect(reveal.locator('[data-orbit-icon]')).toHaveCount(0)
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  await expect(nav).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pausar animações de fundo' })).toBeVisible()
  await reveal.getByRole('button', { name: 'Pular animação' }).click()
  await expect(reveal).toHaveCount(0)
  await expect(nav.getByRole('link', { name: 'Meu resultado' })).toBeVisible()
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'institutional')

  payload = { ...result, recommendations: [], insufficient: ['exatas'] }
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Reiniciar avaliação' }).click()
  await start(page)
  await finishGeneral(page)
  await expect(reveal.getByRole('heading')).toHaveText('Há muitos caminhos para explorar')
  await reveal.getByRole('button', { name: 'Pular animação' }).click()
  await expect(page.getByText('Áreas com evidências insuficientes: Ciências exatas.')).toBeVisible()
})

test('ilha restaura o progresso e protege o rascunho e o resultado ao navegar', async ({ page }) => {
  await page.goto('/')
  const island = page.getByRole('banner', { name: 'Proficiência' })
  const progress = island.getByRole('progressbar')
  await expect(island.getByRole('navigation').getByRole('link')).toHaveText(['Início', 'Trilhas profissionais'])
  await start(page)
  await expect(island.getByText('Descobrindo seu futuro')).toBeVisible()
  await expect(island.getByRole('link')).toHaveCount(0)
  await answer(page, 2)
  await expect(progress).toHaveAttribute('aria-valuenow', '10')
  await page.goBack()
  await expect(page).toHaveURL(/#\/questionario$/)
  await page.reload()
  await expect(progress).toHaveAttribute('aria-valuenow', '10')
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  await expect(page.getByRole('radio').nth(2)).toBeChecked()
  await island.getByRole('button', { name: 'Abandonar avaliação' }).click()
  await page.getByRole('button', { name: 'Continuar minha avaliação' }).click()
  await expect(progress).toHaveAttribute('aria-valuenow', '10')
  await finishGeneral(page)
  await page.getByRole('button', { name: 'Pular animação' }).click()
  await expect(island.getByRole('navigation').getByRole('link')).toHaveText(['Minha Jornada', 'Meu resultado'])
  await expect(island.getByRole('link', { name: 'Proficiência' })).toHaveCount(0)
  await island.getByRole('link', { name: 'Minha Jornada' }).click()
  await expect(page).toHaveURL(/#\/jornada$/)
  await page.goBack()
  await expect(page).toHaveURL(/#\/resultado$/)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Reiniciar avaliação' }).click()
  await start(page)
  await page.evaluate(() => { location.hash = '/resultado' })
  await expect(page).toHaveURL(/#\/questionario$/)
  await expect(progress).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByRole('article')).toHaveCount(0)
})

test('3.0 retoma o rascunho, percorre 60 perguntas e separa desconhecimento', async ({ page }) => {
  await start(page)
  await expect(page.getByRole('radio').first()).toBeVisible()
  await answer(page, 5)
  await page.reload()
  await expect(page.getByRole('radio').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Revisar respostas' })).toHaveCount(0)
  for (let i = 1; i < 60; i++) {
    await answer(page, 5, i === 59)
    if (i === 29) {
      await expect(page.getByRole('heading', { name: 'Uma pausa na metade da avaliação' })).toBeVisible()
      await page.reload()
      await expect(page.getByText(/A próxima etapa é/)).toBeVisible()
      await page.getByRole('button', { name: 'Continuar avaliação' }).click()
      await page.getByRole('button', { name: 'Voltar', exact: true }).click()
      await answer(page, 5)
      await expect(page.getByRole('radio').first()).toBeVisible()
    }
  }
  await page.getByRole('button', { name: 'Pular animação' }).click()
  await expect(page.getByText(/Áreas com evidências insuficientes/)).toBeVisible()
  await page.getByText('Meu perfil de interesses RIASEC', { exact: true }).click()
  await expect(page.getByRole('img', { name: /Realista: evidência insuficiente/ })).toBeVisible()
})

test('3.0 Jornada usa notas opcionais e persiste a meta sem diagnóstico', async ({ page }) => {
  await page.goto('/#/jornada')
  await chooseObjectiveOption(page, 'Área profissional', 'Engenharia')
  await chooseObjectiveOption(page, 'Graduação', 'Engenharia Civil')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'engenharia')
  await expect(page.getByRole('meter')).toHaveCount(0)
  await page.getByText('Definir meta pessoal', { exact: true }).click()
  await page.getByRole('spinbutton', { name: 'Meta em pontos' }).fill('680')
  await page.getByRole('button', { name: 'Salvar meta' }).click()
  await page.getByText('Informar minhas notas', { exact: true }).click()
  for (const input of await page.locator('.prep-score-form input').all()) await input.fill('612')
  await page.getByRole('button', { name: 'Salvar notas' }).click()
  await expect(page.getByText('68 pontos até sua meta.')).toBeVisible()
  await expect(page.getByRole('meter', { name: 'Matemática e suas Tecnologias' })).toHaveAttribute('aria-valuenow', '612')
  await page.reload()
  await expect(page.locator('summary[aria-label=Graduação]')).toContainText('Engenharia Civil')
  await expect(page.getByText('68 pontos até sua meta.')).toBeVisible()
  await page.getByText('Editar meta pessoal', { exact: true }).click()
  await page.getByRole('spinbutton', { name: 'Meta em pontos' }).fill('600')
  await page.getByRole('button', { name: 'Salvar meta' }).click()
  await expect(page.getByText('Meta de nota atingida.')).toBeVisible()
})

test('Career Horizon destaca o índice real e abre detalhes acessíveis', async ({ page, request }) => {
  const result = await realMaximum(request)
  const tech = result.recommendations.find(({ id }) => id === 'tecnologia')!
  const health = result.recommendations.find(({ id }) => id === 'saude')!
  const v = { ...result, recommendations: [tech, { ...health, rank: 2 }] }
  await page.addInitScript((profile) => sessionStorage.setItem('proficiencia:avaliacao-v2', JSON.stringify(profile)), {
    general: { name: 'Estudante', result: v, choices: ['Nenhum interesse', 'Pouco interesse', 'Interesse moderado', 'Muito interesse', 'Interesse muito alto'] },
    supplements: {}, queue: [],
  })
  await page.goto('/#/resultado')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('O futuro é feito de escolhas.')
  await expect(page.locator('.horizon-hero .horizon-score strong span[aria-hidden]')).toHaveText(String(tech.score))
  await expect(page.getByRole('heading', { name: 'Outras áreas recomendadas' })).toBeVisible()
  await page.getByRole('link', { name: 'Explorar meu caminho' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tecnologia e programação')
  await expect(page.getByText('Por que esta área apareceu?')).toBeVisible()
  await page.getByRole('tab', { name: 'Visão geral' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Cursos superiores' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toContainText('Sistemas de Informação')
  await page.keyboard.press('End')
  await expect(page.getByRole('link', { name: 'Abrir Minha Jornada' })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar aos resultados' }).click()
  await expect(page.getByRole('region', { name: 'Revelação vocacional' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Explorar detalhes de Medicina e saúde' }).click()
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'saude')
  await page.setViewportSize({ width: 360, height: 780 })
  await page.getByRole('button', { name: 'Ativar modo escuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
})

test('Career Horizon preserva líderes empatados e o tema institucional', async ({ page, request }) => {
  const result = await realMaximum(request)
  await page.addInitScript((general) => sessionStorage.setItem('proficiencia:avaliacao-v2', JSON.stringify({
    general, supplements: {}, queue: [],
  })), { name: 'Estudante', result: { ...result, recommendations: result.recommendations.slice(0, 2) }, choices: [] })
  await page.goto('/#/resultado')
  await expect(page.getByRole('heading', { name: 'Maiores afinidades em empate' })).toBeVisible()
  await expect(page.locator('.horizon-hero')).toHaveCount(0)
  await expect(page.getByText('1º lugar · Empate')).toHaveCount(2)
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'institutional')
})

test('Jornada troca de afinidade e distingue lista parcial de resultado vazio', async ({ page, request }) => {
  const result = await realMaximum(request)
  const psychology = result.recommendations.find(({ id }) => id === 'psicologia')!
  const law = result.recommendations.find(({ id }) => id === 'direito')!
  await page.addInitScript((general) => sessionStorage.setItem('proficiencia:avaliacao-v2', JSON.stringify({
    general, supplements: {}, queue: [],
  })), { name: 'Estudante', result: { ...result, recommendations: [psychology, { ...law, rank: 2 }] }, choices: [] })
  await page.route('**/api/institutions?*', (route) => {
    const course = new URL(route.request().url()).searchParams.get('course')
    return route.fulfill({ json: {
      status: course === 'Direito' ? 'ready' : 'unavailable', items: [], total: 0, page_size: 9,
      source: { label: 'Inep', url: 'https://www.gov.br/inep/' },
    } })
  })
  await page.goto('/#/jornada')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vamos construir seu futuro.')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'psicologia')
  await expect(page.getByRole('meter', { name: 'Matemática e suas Tecnologias' })).toHaveCount(0)
  await chooseObjectiveOption(page, 'Graduação', 'Psicologia')
  await expect(page.locator('.university-subject h3')).toHaveText('Psicologia')
  await expect(page.getByText(/A lista mostra referências verificadas/)).toBeVisible()
  await expect(page.locator('.university-list')).toContainText('UFMG')
  await chooseObjectiveOption(page, 'Área profissional', 'Direito')
  await chooseObjectiveOption(page, 'Graduação', 'Direito')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'direito')
  await expect(page.getByRole('heading', { name: '0 instituições encontradas' })).toBeVisible()
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: 'Ativar modo escuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
})

test('Finalizar jornada exporta o resumo e limpa a sessão antes do próximo estudante', async ({ page, request }) => {
  const result = await realMaximum(request)
  const history = { general: { name: 'Estudante anterior', result, choices: [] }, supplements: {}, queue: [] }
  await page.addInitScript((history) => {
    if (!sessionStorage.getItem('teste:semeado')) {
      sessionStorage.setItem('proficiencia:avaliacao-v2', JSON.stringify(history))
      sessionStorage.setItem('proficiencia:academico', JSON.stringify({ course: 'Direito', target: '690' }))
      sessionStorage.setItem('proficiencia:pratica:direito', 'feito')
      sessionStorage.setItem('proficiencia:universidades-favoritas', '[]')
      sessionStorage.setItem('proficiencia:rascunho:exatas', '{}')
      localStorage.setItem('proficiencia:tema', 'escuro')
      localStorage.setItem('escola:config', 'manter')
      sessionStorage.setItem('teste:semeado', 'sim')
    }
  }, history)
  await page.goto('/#/resultado')
  const banner = page.getByRole('banner', { name: 'Proficiência' })
  await banner.getByRole('button', { name: 'Finalizar jornada' }).click()
  const modal = page.getByRole('dialog', { name: 'Seu futuro começa agora.' })
  await modal.getByRole('button', { name: 'Voltar aos meus resultados' }).click()
  await banner.getByRole('link', { name: 'Minha Jornada' }).click()
  await page.locator('.prep-footer').getByRole('button', { name: 'Finalizar jornada' }).click()
  await expect(modal).toContainText('Estudante anterior')
  await expect(modal).toContainText('Direito')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    modal.getByRole('button', { name: 'Salvar meu resumo' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('meu-resumo-proficiencia.txt')
  const end = modal.getByRole('button', { name: 'Encerrar e liberar para o próximo estudante' })
  page.once('dialog', (dialog) => dialog.dismiss())
  await end.click()
  await expect(modal).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await end.click()
  await expect(page.getByLabel('Como podemos chamar você?')).toHaveValue('')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await page.evaluate(() => ({
    keys: Object.keys(sessionStorage).filter((key) => key.startsWith('proficiencia:')),
    school: localStorage.getItem('escola:config'), theme: localStorage.getItem('proficiencia:tema'),
  }))).toEqual({ keys: [], school: 'manter', theme: null })
  await page.goBack()
  await expect(page.getByText(/Nenhum resultado disponível nesta aba/)).toBeVisible()
  await page.goto('/#/resultado/direito')
  await expect(page.getByText(/Nenhum resultado disponível nesta aba/)).toBeVisible()
  await expect(page.getByText('Estudante anterior', { exact: true })).toHaveCount(0)
  await page.getByLabel('Como podemos chamar você?').fill('Próximo estudante')
  await page.getByRole('button', { name: 'Começar questionário' }).click()
  await expect(page.getByRole('radio').first()).toBeVisible()
})

test('Jornada sem afinidade ou notas continua acessível durante uma falha do cálculo', async ({ page, request }) => {
  const result = await realMaximum(request)
  await page.addInitScript((profile) => sessionStorage.setItem('proficiencia:avaliacao-v2', JSON.stringify({
    general: { name: 'Estudante', result: profile, choices: [] }, supplements: {}, queue: [],
  })), { ...result, recommendations: [] })
  await page.addInitScript(() => sessionStorage.setItem('proficiencia:academico', JSON.stringify({
    course: '', target: '', record: { origin: 'enem', scores: {} },
  })))
  await page.route('**/api/academic/preparation', (route) => route.abort(), { times: 1 })
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/#/jornada')
  await expect(page.getByText(/Nenhuma área atingiu o limite experimental/)).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Os dados salvos foram mantidos')
  await page.getByRole('alert').getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('meter')).toHaveCount(0)
  await chooseObjectiveOption(page, 'Área profissional', 'Ciências humanas')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'humanas')
  await expect(page.getByText('Índice de interesse na área')).toHaveCount(0)
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
})

test('4.0 integra interesses, conhecimentos e hábitos e abre o IPU sem uma segunda chamada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  let secondaryCalls = 0
  page.on('request', (request) => { if (request.url().includes('/api/academic/preparation')) secondaryCalls++ })
  const loaded = page.waitForResponse('**/api/questionnaire?version=geral-5')
  await start(page)
  const survey = await (await loaded).json()
  await expect(page.getByRole('radio').first()).toBeVisible()
  await answer(page, 4)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(survey.questions[1].prompt)
  for (let step = 1; step < 60; step++) {
    if (step === 30) {
      await page.getByRole('button', { name: 'Continuar avaliação' }).click()
      await expect(page.getByText('Conhecimentos acadêmicos', { exact: true })).toBeVisible()
      await expect(page.getByText('Não sei ou prefiro não responder')).toBeVisible()
    }
    if (step === 55) await expect(page.getByText('Hábitos e dificuldades', { exact: true })).toBeVisible()
    await answer(page, step < 30 ? 4 : 0, step === 59)
  }
  await page.getByRole('button', { name: 'Pular animação' }).click()
  await expect(page.getByText('25 de 25 questões acadêmicas avaliadas')).toBeVisible()
  await page.getByRole('link', { name: 'Ver prioridades na Minha Jornada' }).click()
  await expect(page.getByRole('heading', { name: 'Seu futuro começa agora.' })).toBeVisible()
  await expect(page.getByRole('meter')).toHaveCount(5)
  await expect(page.getByText('Informar minhas notas', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Seu próximo passo' })).toBeVisible()
  expect(secondaryCalls).toBe(0)
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
  await page.locator('.prep-footer').getByRole('button', { name: 'Finalizar jornada' }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Encerrar e liberar para o próximo estudante' }).click()
  await expect(page.getByLabel('Como podemos chamar você?')).toHaveValue('')
  await page.goto('/#/resultado')
  await expect(page.getByText(/Nenhum resultado disponível nesta aba/)).toBeVisible()
  await expect(page.getByText('25 de 25 questões acadêmicas avaliadas')).toHaveCount(0)
})

test('clique duplo confirma uma pergunta por vez e Escape conserva seleção e foco', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await start(page)
  const question = page.getByRole('heading', { level: 1 })
  await expect(page.getByRole('radio').first()).toBeVisible()
  const first = await question.textContent()
  const choices = page.locator('.answer')
  await choices.nth(1).click()
  await expect(question).toHaveText(first!)
  await expect(page.getByRole('radio').nth(1)).toBeChecked()
  await choices.nth(2).click()
  await expect(question).toHaveText(first!)
  const answerText = choices.nth(3).locator('span')
  await answerText.dblclick()
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('')
  await expect(question).not.toHaveText(first!)
  await expect(page.locator('main').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '10')
  const second = await question.textContent()
  await expect(page.getByRole('button', { name: 'Próxima pergunta' })).toBeDisabled()
  const abandon = page.getByRole('button', { name: 'Abandonar avaliação' })
  await abandon.click()
  await expect(page.getByRole('dialog', { name: 'Já vai embora?' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuar minha avaliação' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(abandon).toBeFocused()
  await expect(question).toHaveText(second!)
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  await expect(page.getByRole('radio').nth(3)).toBeChecked()
  await abandon.click()
  await page.getByRole('button', { name: 'Sair da avaliação', exact: true }).click()
  await expect(page.getByLabel('Como podemos chamar você?')).toHaveValue('')
  await expect(page.getByLabel('Como podemos chamar você?')).toBeFocused()
  expect(await page.evaluate(() => sessionStorage.getItem('proficiencia:rascunho:geral'))).toBeNull()
})

test.describe('avaliação por toque', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('dois toques confirmam a escolha', async ({ page }) => {
    await start(page)
    const heading = page.getByRole('heading', { level: 1 })
    await expect(page.getByRole('radio').first()).toBeVisible()
    const initial = await heading.textContent()
    const choice = page.locator('.answer').first()
    await choice.tap()
    await expect(heading).toHaveText(initial!)
    await choice.tap()
    await expect(heading).not.toHaveText(initial!)
    await expect(page.locator('main').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '10')
  })
})

test('objetivo livre sincroniza os seletores e preserva a afinidade e o IPU', async ({ page, request }) => {
  const maximum = await realMaximum(request)
  const design = maximum.recommendations.find(({ id }) => id === 'design')!
  const psychology = maximum.recommendations.find(({ id }) => id === 'psicologia')!
  const survey = await (await request.get('/api/questionnaire?version=geral-5')).json()
  const integrated = await (await request.post('/api/evaluations', { data: {
    version: survey.version, form: survey.form,
    answers: survey.questions.map(({ id }: { id: string }) => ({ id, value: 0 })),
  } })).json()
  const original = { ...integrated, recommendations: [design, { ...psychology, rank: 2 }] }
  await page.addInitScript((result) => {
    const key = 'proficiencia:avaliacao-v2'
    if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, JSON.stringify({
      general: { name: 'Estudante', result, choices: [] }, supplements: {}, queue: [],
    }))
  }, original)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/resultado')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'design')
  await page.getByRole('button', { name: 'Quero explorar outra carreira' }).click()
  await expect(page.getByRole('dialog', { name: 'Escolha seu objetivo profissional' })).toBeVisible()
  await page.locator('dialog summary[aria-label="Área profissional"]').click()
  const search = page.getByRole('textbox', { name: 'Pesquisar área profissional' })
  await expect(search).toBeFocused()
  await search.fill('Medicina')
  await search.press('ArrowDown')
  await page.keyboard.press('Enter')
  await chooseObjectiveOption(page, 'Graduação', 'Medicina')
  const scoring = page.waitForResponse((response) => response.url().includes('/api/academic/preparation') &&
    response.request().postDataJSON()?.goal_course === 'Medicina')
  await page.getByRole('button', { name: 'Confirmar objetivo' }).click()
  expect((await (await scoring).json()).weight_basis).toBe('pedagogical')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'saude')
  await expect(page.getByText('Maior afinidade na avaliação: Artes e design.')).toBeVisible()
  await expect(page.locator('.university-subject h3')).toHaveText('Medicina')
  await chooseObjectiveOption(page, 'Área profissional', 'Psicologia')
  await chooseObjectiveOption(page, 'Graduação', 'Psicologia')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'psicologia')
  await expect(page.locator('summary[aria-label=Graduação]')).toContainText('Psicologia')
  await page.reload()
  await expect(page.locator('summary[aria-label=Graduação]')).toContainText('Psicologia')
  await page.goto('/#/resultado')
  await expect(page.locator('.app-shell')).toHaveAttribute('data-career-theme', 'design')
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('proficiencia:avaliacao-v2')!).general.result)
  expect(saved).toEqual(original)
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
})
