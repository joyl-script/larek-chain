// Дымовой прогон основного сценария + скриншоты для README.
// Запуск: npm run dev (в другом терминале), затем npm run shots
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const BASE = process.env.APP_URL ?? 'http://localhost:5173'
const OUT = 'docs/screenshots'
const DESKTOP = { width: 1440, height: 1000 }
const MOBILE = { width: 390, height: 844 }
const STORAGE_KEY = 'larek-chain-v1'

const STALL_PRODUCTS = ['Вода 0,5 л', 'Хлеб', 'Яблоки, кг', 'Шоколад']
const SHOP_PRODUCTS = [...STALL_PRODUCTS, 'Кофе зерновой']

await mkdir(OUT, { recursive: true })

const browser = await chromium.launch({ channel: 'msedge', headless: true })

async function newPage(viewport) {
  const context = await browser.newContext({ viewport, locale: 'ru-RU' })
  const page = await context.newPage()
  page.on('dialog', (dialog) => dialog.accept())
  page.on('pageerror', (error) => console.error('PAGE ERROR:', error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') console.error('CONSOLE ERROR:', message.text())
  })
  await page.goto(BASE, { waitUntil: 'load' })
  await page.getByRole('heading', { name: 'От ларька до торговой сети' }).waitFor()
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'load' })
  await page.getByRole('button', { name: 'День +1' }).waitFor()
  return page
}

const page = await newPage(DESKTOP)

const card = (name) => page.locator('article').filter({ hasText: name }).first()

async function getState() {
  return page.evaluate((key) => {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    return raw.state?.state ?? raw.state ?? null
  }, STORAGE_KEY)
}

async function tryPurchase(name) {
  const item = card(name)
  const suggest = item.getByRole('button', { name: /подставить/ })
  if ((await suggest.count()) === 0) return false
  await suggest.click()
  const buy = item.getByRole('button', { name: /^Закупить/ })
  if (!(await buy.isEnabled())) return false
  await buy.click()
  await page.waitForTimeout(120)
  return true
}

async function buyAffordable(names) {
  let bought = 0
  for (const name of names) {
    if (await tryPurchase(name)) bought += 1
  }
  return bought
}

async function dismissToast() {
  const close = page.getByRole('button', { name: 'Закрыть уведомление' })
  if ((await close.count()) > 0) await close.first().click().catch(() => {})
}

async function shot(file, { fullPage = true } = {}) {
  await dismissToast()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/${file}`, fullPage })
  console.log('saved', file)
}

async function openTab(name) {
  await page.getByRole('tab', { name: new RegExp(name) }).click()
  await page.waitForTimeout(250)
}

async function advance(label) {
  await page.getByRole('button', { name: label }).click()
  await page.waitForTimeout(450)
}

async function enabled(name) {
  const locator = page.getByRole('button', { name })
  return (await locator.count()) > 0 && (await locator.first().isEnabled())
}

// 1. Стартовый экран
await shot('01-start.png')

// 2. Набираем оборот: закупки + дни, пока не хватает на магазин
for (let cycle = 0; cycle < 5; cycle += 1) {
  await buyAffordable(STALL_PRODUCTS)
  await advance('+7 дн.')
  const state = await getState()
  console.log(`cycle ${cycle + 1}: day ${state.day}, cash ${state.cash}`)
  if (state.cash >= 20000) break
}

await openTab('Адаптация')
await shot('02-adaptation.png')

// 3. Переход в магазин
await openTab('Операции')
if (await enabled(/Перейти в «Магазин»/)) {
  await page.getByRole('button', { name: /Перейти в «Магазин»/ }).click()
  await page.waitForTimeout(400)
}

// 4. Правила автозаказа: вода и кофе
await openTab('Автоматизация')
await page.getByLabel('Порог остатка, шт').fill('15')
await page.getByLabel('Заказывать, шт').fill('30')
await page.getByRole('button', { name: /Добавить правило/ }).click()
await page.waitForTimeout(250)

await page.getByLabel('Товар').selectOption({ label: '☕ Кофе зерновой' })
await page.getByLabel('Порог остатка, шт').fill('5')
await page.getByLabel('Заказывать, шт').fill('12')
await page.getByRole('button', { name: /Добавить правило/ }).click()
await page.waitForTimeout(250)

// 5. Заполняем полки магазина
await buyAffordable(SHOP_PRODUCTS)
const shopState = await getState()
console.log(
  `shop: day ${shopState?.day}, cash ${shopState?.cash}, rules ${shopState?.rules?.length ?? 0}`,
)
await shot('03-shop.png')

// 6. Большой поток операций и срабатывания автозаказа
await advance('+14 дн.')
await openTab('Автоматизация')
await shot('04-automation.png')
await openTab('Операции')
await shot('05-operations.png')
await openTab('Динамика')
await page.waitForTimeout(900)
await shot('06-dynamics.png')

async function advanceBulk() {
  const bulk = page.getByRole('button', { name: /^\+\d+ дн\.$/ })
  if ((await bulk.count()) === 0) return false
  await bulk.first().click()
  await page.waitForTimeout(700)
  return true
}

// 7. Вторая точка и переход в торговую сеть
for (let attempt = 0; attempt < 8; attempt += 1) {
  if (await enabled(/Открыть точку/)) {
    await page.getByRole('button', { name: /Открыть точку/ }).click()
    await page.waitForTimeout(500)
  }
  if (await enabled(/Перейти в «Торговая сеть»/)) {
    await page.getByRole('button', { name: /Перейти в «Торговая сеть»/ }).click()
    await page.waitForTimeout(500)
    break
  }
  await buyAffordable(SHOP_PRODUCTS)
  if (!(await advanceBulk())) break
  const state = await getState()
  console.log(
    `growth: day ${state?.day}, stage ${state?.stage}, cash ${state?.cash}, stores ${state?.stores?.length}`,
  )
}

// 8. Третья точка: копим на открытие и заполняем полки
for (let attempt = 0; attempt < 14; attempt += 1) {
  const state = await getState()
  if ((state?.stores?.length ?? 0) >= 3) break
  await buyAffordable(SHOP_PRODUCTS)
  if (await enabled(/Открыть точку/)) {
    const cash = (await getState())?.cash ?? 0
    if (cash >= 21000) {
      await page.getByRole('button', { name: /Открыть точку/ }).click()
      await page.waitForTimeout(500)
      break
    }
  }
  if (!(await advanceBulk())) break
}

// Закупаем товар для каждой точки, чтобы витрины сети были живыми
const grown = await getState()
for (const store of grown?.stores ?? []) {
  const switcher = page.getByRole('button', { name: store.name, exact: true })
  if ((await switcher.count()) > 0) {
    await switcher.first().click()
    await page.waitForTimeout(200)
  }
  await page.getByRole('button', { name: 'День +1' }).click()
  await page.waitForTimeout(450)
  await buyAffordable(SHOP_PRODUCTS)
}

const finalState = await getState()
console.log(
  `final: day ${finalState?.day}, stage ${finalState?.stage}, stores ${finalState?.stores?.length}, cash ${finalState?.cash}`,
)

// Показываем витрину выбранной точки: при сети их три
await page.getByRole('tab', { name: /Операции/ }).click()
await shot('07-chain.png')

// Возвращаем чистое состояние после прогона
await page.getByRole('button', { name: 'Сбросить игру' }).click()
await page.waitForTimeout(400)

// 9. Мобильный вид
const mobile = await newPage(MOBILE)
await mobile.screenshot({ path: `${OUT}/08-mobile.png`, fullPage: false })
console.log('saved 08-mobile.png')

// 10. Проверка адаптивности: документ не должен скроллиться по горизонтали
for (const width of [320, 390, 768, 1024, 1440]) {
  await mobile.setViewportSize({ width, height: 900 })
  await mobile.waitForTimeout(250)
  const overflow = await mobile.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  console.log(`width ${width}: horizontal overflow ${overflow}px`)
  if (overflow > 0) process.exitCode = 1
}

await browser.close()
