import { expect, test } from '@playwright/test'
import { chooseObjectiveOption } from './objective-tools'

test('usa o objetivo salvo e identifica referências verificadas quando o catálogo está indisponível', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/institutions/geography?*', (route) => route.fulfill({ json: { status: 'unavailable', cities: [] } }))
  await page.route('**/api/institutions?*', (route) => route.fulfill({ json: {
    status: 'unavailable', items: [], total: 0, page_size: 12,
    source: { label: 'Inep', url: 'https://www.gov.br/inep/', availability: 'not_imported' },
  } }))
  await page.goto('/#/jornada')
  await chooseObjectiveOption(page, 'Área profissional', 'Tecnologia e programação')
  await chooseObjectiveOption(page, 'Graduação', 'Sistemas de Informação')
  const section = page.locator('#onde-estudar')
  await expect(section.getByRole('heading', { name: 'Onde começa seu futuro?' })).toBeVisible()
  await expect(section.getByRole('heading', { name: 'Sistemas de Informação' })).toBeVisible()
  const state = section.getByRole('combobox', { name: 'Em qual estado?' })
  const city = section.getByRole('combobox', { name: 'Em qual cidade?' })
  await expect(state.getByRole('option')).toHaveCount(28)
  await expect(state.getByRole('option', { name: 'Distrito Federal' })).toHaveCount(1)
  await section.getByRole('textbox', { name: 'Pesquisar estado' }).fill('distrito')
  await expect(state.getByRole('option')).toHaveCount(2)
  await section.getByRole('textbox', { name: 'Pesquisar estado' }).clear()
  await expect(city).toBeDisabled()
  await state.selectOption('BA')
  const search = page.waitForRequest((request) => new URL(request.url()).searchParams.get('city_code') === '2924009')
  await city.selectOption({ label: 'Paulo Afonso' })
  const filters = new URL((await search).url()).searchParams
  expect(filters.get('course')).toBe('Sistemas de Informação')
  expect(filters.get('state')).toBe('BA')
  expect(filters.get('group_by')).toBe('institution')
  await expect(section.getByText(/A base nacional do Inep ainda não foi importada/)).toBeVisible()
  await expect(section.getByRole('listitem')).toHaveText('Centro Universitário do Rio São Francisco (UniRios)')
  await expect(section.locator('img')).toHaveCount(0)
  await page.reload()
  await expect(city).toHaveValue('2924009')
  await state.selectOption('MG')
  await expect(city).toHaveValue('')
  await expect(city.getByRole('option', { name: 'Paulo Afonso' })).toHaveCount(0)
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
})

test('catálogo atualiza municípios por curso, pagina instituições e descarta buscas antigas', async ({ page }) => {
  await page.route('**/api/institutions/geography?*', async (route) => {
    const { searchParams } = new URL(route.request().url())
    const state = searchParams.get('state')
    if (state === 'BA') await new Promise((resolve) => setTimeout(resolve, 400))
    await route.fulfill({ json: { status: 'ready', cities: state === 'MG'
      ? [{ code: '3106200', name: 'Belo Horizonte' }, { code: '3106705', name: 'Betim' }]
      : state === 'BA' ? [{ code: '2924009', name: 'Paulo Afonso' }] : [] } })
  })
  await page.route('**/api/institutions?*', (route) => {
    const query = new URL(route.request().url()).searchParams
    expect(query.get('group_by')).toBe('institution')
    const pageNumber = Number(query.get('page'))
    const empty = query.get('city_code') === '3106705'
    const items = pageNumber === 1 ? [{ id: '575', name: 'Universidade A' }] : [{ id: '701', name: 'Universidade B' }]
    return route.fulfill({ json: { status: 'ready', total: empty ? 0 : 2, page_size: 1, items: empty ? [] : items,
      source: { label: 'Inep', url: 'https://www.gov.br/inep/', year: '2025', states_covered: '2' } } })
  })
  await page.goto('/#/jornada')
  await chooseObjectiveOption(page, 'Área profissional', 'Psicologia')
  await chooseObjectiveOption(page, 'Graduação', 'Psicologia')
  const state = page.getByRole('combobox', { name: 'Em qual estado?' })
  const city = page.getByRole('combobox', { name: 'Em qual cidade?' })
  await state.selectOption('BA')
  await state.selectOption('MG')
  await city.selectOption('3106200')
  await page.getByRole('textbox', { name: 'Pesquisar cidade' }).fill('betim')
  await expect(city.getByRole('option', { name: 'Betim' })).toHaveCount(1)
  await page.getByRole('textbox', { name: 'Pesquisar cidade' }).clear()
  await expect(city.getByRole('option', { name: 'Paulo Afonso' })).toHaveCount(0)
  await expect(page.getByText('O catálogo disponível tem cobertura parcial.')).toBeVisible()
  await expect(page.getByRole('heading', { name: '2 instituições encontradas' })).toBeVisible()
  const rows = page.locator('.university-list li')
  await expect(rows).toHaveText(['Universidade A'])
  await page.getByRole('button', { name: 'Próxima', exact: true }).click()
  await expect(rows).toHaveText(['Universidade B'])
  await city.selectOption('3106705')
  await expect(page.getByRole('heading', { name: '0 instituições encontradas' })).toBeVisible()
  await chooseObjectiveOption(page, 'Área profissional', 'Direito')
  await chooseObjectiveOption(page, 'Graduação', 'Direito')
  await expect(page.locator('.university-subject h3')).toHaveText('Direito')
  await expect(state).toHaveValue('')
  await expect(city).toBeDisabled()
  await expect(rows).toHaveText(['Universidade A'])
})

test('usa municípios do IBGE durante falhas e distingue conexão de indisponibilidade', async ({ page }) => {
  await page.route('**/api/institutions/geography?*', (route) => route.fulfill({ status: 503 }))
  await page.route('**/api/institutions?*', (route) => route.abort())
  await page.goto('/#/jornada')
  await chooseObjectiveOption(page, 'Área profissional', 'Psicologia')
  await chooseObjectiveOption(page, 'Graduação', 'Psicologia')
  await page.getByRole('combobox', { name: 'Em qual estado?' }).selectOption('BA')
  await page.getByRole('combobox', { name: 'Em qual cidade?' }).selectOption('2927408')
  await expect(page.getByText('Não foi possível conectar ao serviço de universidades.')).toBeVisible()
  await expect(page.getByText(/Municípios de referência/)).toBeVisible()
  await expect(page.getByRole('heading', { name: '0 instituições encontradas' })).toHaveCount(0)
  await page.route('**/api/institutions?*', (route) => route.fulfill({ status: 503 }))
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByText('O catálogo nacional está indisponível no momento.')).toBeVisible()
})
