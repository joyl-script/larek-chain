import type { Category, Product, Stage } from './types'

export const STAGE_ORDER: Stage[] = ['stall', 'shop', 'chain']

export const STAGE_LABEL: Record<Stage, string> = {
  stall: 'Ларёк',
  shop: 'Магазин',
  chain: 'Торговая сеть',
}

export const STAGE_SHORT: Record<Stage, string> = {
  stall: 'ларёк',
  shop: 'магазин',
  chain: 'сеть',
}

/** во сколько раз этап увеличивает проходимость точки */
export const STAGE_DEMAND: Record<Stage, number> = {
  stall: 0.85,
  shop: 1,
  chain: 1.1,
}

export const CATEGORY_LABEL: Record<Category, string> = {
  food: 'Еда',
  drink: 'Напитки',
  home: 'Дом',
  fun: 'Развлечения',
}

export function stageRank(stage: Stage): number {
  return STAGE_ORDER.indexOf(stage)
}

export function isStageAtLeast(stage: Stage, min: Stage): boolean {
  return stageRank(stage) >= stageRank(min)
}

export const PRODUCTS: Product[] = [
  // Ларёк
  { id: 'water', name: 'Вода 0,5 л', emoji: '💧', category: 'drink', cost: 18, price: 35, baseDemand: 8, minStage: 'stall' },
  { id: 'bread', name: 'Хлеб', emoji: '🍞', category: 'food', cost: 30, price: 55, baseDemand: 7, minStage: 'stall' },
  { id: 'apples', name: 'Яблоки, кг', emoji: '🍎', category: 'food', cost: 60, price: 110, baseDemand: 5, minStage: 'stall' },
  { id: 'choco', name: 'Шоколад', emoji: '🍫', category: 'food', cost: 70, price: 130, baseDemand: 4, minStage: 'stall' },

  // Магазин
  { id: 'coffee', name: 'Кофе зерновой', emoji: '☕', category: 'drink', cost: 350, price: 620, baseDemand: 3, minStage: 'shop' },
  { id: 'cheese', name: 'Сыр, кг', emoji: '🧀', category: 'food', cost: 400, price: 700, baseDemand: 2.5, minStage: 'shop' },
  { id: 'plant', name: 'Растение', emoji: '🪴', category: 'home', cost: 450, price: 800, baseDemand: 1.5, minStage: 'shop' },
  { id: 'toy', name: 'Игрушка', emoji: '🧸', category: 'fun', cost: 300, price: 650, baseDemand: 2, minStage: 'shop' },

  // Сеть
  { id: 'headphones', name: 'Наушники', emoji: '🎧', category: 'fun', cost: 1200, price: 2100, baseDemand: 0.8, minStage: 'chain' },
  { id: 'blender', name: 'Блендер', emoji: '🥤', category: 'home', cost: 1800, price: 3200, baseDemand: 0.5, minStage: 'chain' },
  { id: 'bike', name: 'Велосипед', emoji: '🚲', category: 'fun', cost: 9000, price: 15000, baseDemand: 0.15, minStage: 'chain' },
  { id: 'carpet', name: 'Ковёр', emoji: '🧶', category: 'home', cost: 4000, price: 7000, baseDemand: 0.3, minStage: 'chain' },
]

export const PRODUCT_MAP: Record<string, Product> = Object.fromEntries(
  PRODUCTS.map((p) => [p.id, p]),
)

export function productsForStage(stage: Stage): Product[] {
  return PRODUCTS.filter((p) => isStageAtLeast(stage, p.minStage))
}

export const STORE_TEMPLATES: Array<{ name: string; city: string; traffic: number }> = [
  { name: 'Ларёк у дома', city: 'Тверь', traffic: 1 },
  { name: 'Магазин на углу', city: 'Тверь', traffic: 0.85 },
  { name: 'Точка в центре', city: 'Тверь', traffic: 0.75 },
]
