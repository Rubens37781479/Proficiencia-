import { expect, test } from '@playwright/test'

test('Jornada consulta Bahia e Paulo Afonso e distingue a referência publicada pela UniRios', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\/api\/institutions\?/, (route) => {
    const filters = new URL(route.request().url()).searchParams
    if (filters.get('city_code')) {
      expect(['Sistemas de Informação', 'Sistema de Informacao']).toContain(filters.get('course'))
      expect(filters.get('state')).toBe('BA')
      expect(filters.get('city_code')).toBe('2924009')
    }
    return route.fulfill({ json: {
      status: 'unavailable', items: [], total: 0, page_size: 9,
      source: { label: 'Inep', url: 'https://www.gov.br/inep/' },
    } })
  })
  await page.goto('/#/jornada')
  await page.getByRole('combobox', { name: 'Área profissional' }).selectOption({ label: 'Tecnologia e programação' })
  await page.getByRole('combobox', { name: 'Graduação', exact: true }).selectOption('Sistemas de Informação')
  await page.getByText('Filtros de instituições').click()
  await expect(page.getByRole('option', { name: 'Bahia', exact: true })).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Em qual estado você deseja estudar?', exact: true }).selectOption('BA')
  const city = page.getByRole('combobox', { name: 'Em qual cidade você deseja estudar?' })
  await city.selectOption({ label: 'Paulo Afonso' })
  await expect(city.getByRole('option', { name: 'Belo Horizonte' })).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Nome da instituição' }).fill('UniRios')
  await expect(page.getByText('A base nacional do Inep ainda não foi importada nesta instalação.')).toBeVisible()
  const offer = page.locator('.journey-university')
  await expect(offer).toHaveCount(1)
  await expect(offer).toContainText('Centro Universitário do Rio São Francisco (UniRios)')
  await expect(offer).toContainText('Paulo Afonso · BA')
  await expect(offer.getByRole('link', { name: 'Conhecer a instituição' })).toHaveAttribute('href',
    'https://www.unirios.edu.br/graduacao/sistema-de-informacao')
  await offer.getByText('Ver detalhes do curso', { exact: true }).click()
  await expect(offer).toContainText('73140')
  await offer.getByRole('button', { name: 'Comparar instituição' }).click()
  await expect(page.getByRole('region', { name: 'Comparação de instituições' })).toContainText('UniRios')
  await offer.getByRole('button', { name: 'Escolher como meu objetivo' }).click()
  await expect(page.locator('#meta')).toContainText('UniRios')
  await Promise.all([
    page.waitForRequest((request) => new URL(request.url()).searchParams.get('course') === 'Sistema de Informacao'),
    page.getByRole('textbox', { name: 'Qual graduação você deseja cursar?' }).fill('Sistema de Informacao'),
  ])
  await expect(offer.first()).toContainText('Sistema de Informação')
  await page.getByRole('combobox', { name: 'Em qual estado você deseja estudar?', exact: true }).selectOption('MG')
  await expect(city).toHaveValue('')
  await expect(city.getByRole('option', { name: 'Paulo Afonso' })).toHaveCount(0)
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
})

test('catálogo encadeia cidades, pagina, mostra imagens ausentes e descarta consultas anteriores', async ({ page }) => {
  const states = [{ code: 'BA', name: 'Bahia' }, { code: 'MG', name: 'Minas Gerais' }]
  const offer = (id: string, name: string) => ({ id, name, city: 'Belo Horizonte', city_code: '3106200', state: 'MG',
    ies_code: id, course: 'Psicologia', category: 'Pública', modality: 'Presencial', degree: 'Bacharelado' })
  await page.route('**/api/institutions/geography?*', async (route) => {
    const state = new URL(route.request().url()).searchParams.get('state')
    if (state === 'BA') await new Promise((resolve) => setTimeout(resolve, 400))
    await route.fulfill({ json: { status: 'ready', states, cities: state === 'MG'
      ? [{ code: '3106200', name: 'Belo Horizonte', region: 310001 }, { code: '3106705', name: 'Betim', region: 310001 }]
      : state === 'BA' ? [{ code: '2924009', name: 'Paulo Afonso', region: 290024 }] : [] } })
  })
  await page.route(/\/api\/institutions\?/, (route) => {
    const query = new URL(route.request().url()).searchParams
    const pageNumber = Number(query.get('page'))
    const city = query.get('city_code')
    return route.fulfill({ json: { status: 'ready', institution_total: city === '3106705' ? 0 : 2,
      total: city === '3106705' ? 0 : 3, page_size: 2, items: city === '3106705' ? [] : pageNumber === 1
        ? [offer('575', 'Universidade com foto'), offer('700', 'Faculdade sem foto')] : [offer('701', 'Terceira oferta')],
      source: { label: 'Inep', url: 'https://www.gov.br/inep/', year: '2025', states_covered: '2' } } })
  })
  await page.route('**/university-media/reitoria-ufmg-pampulha.jpg', (route) => route.abort())
  const brokenPhoto = page.waitForRequest('**/university-media/reitoria-ufmg-pampulha.jpg')
  await page.goto('/#/jornada')
  await page.getByRole('textbox', { name: 'Qual graduação você deseja cursar?' }).fill('Psicologia')
  const state = page.getByRole('combobox', { name: 'Em qual estado você deseja estudar?' })
  await state.selectOption('BA')
  await state.selectOption('MG')
  const city = page.getByRole('combobox', { name: 'Em qual cidade você deseja estudar?' })
  await city.selectOption('3106200')
  await expect(city.getByRole('option', { name: 'Paulo Afonso' })).toHaveCount(0)
  await expect(page.getByText(/2 instituições · 3 registros/)).toBeVisible()
  const cards = page.locator('.journey-university')
  await expect(cards).toHaveCount(2)
  await cards.first().scrollIntoViewIfNeeded()
  await brokenPhoto
  await expect(cards.first().locator('.university-photo')).toHaveCount(0)
  await expect(cards.first().locator('.university-art svg')).toBeVisible()
  await expect(cards.last().locator('.university-logo')).toHaveCount(0)
  await cards.last().getByRole('button', { name: 'Favoritar', exact: true }).click()
  await page.getByRole('button', { name: 'Ver favoritas (1)' }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).toContainText('Faculdade sem foto')
  await page.getByRole('button', { name: 'Voltar aos resultados' }).click()
  await page.getByRole('button', { name: 'Próxima', exact: true }).click()
  await expect(cards.first()).toContainText('Terceira oferta')
  await city.selectOption('3106705')
  await expect(page.getByText(/Não encontramos instituições com essa graduação na cidade selecionada/)).toBeVisible()
  await page.getByRole('button', { name: 'Belo Horizonte', exact: true }).click()
  await expect(city).toHaveValue('3106200')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Ver favoritas (1)' })).toBeVisible()
})
