export const STAGES = ['В планах', 'В работе', 'Вышло'] as const

export type Stage = 0 | 1 | 2
export type StageName = (typeof STAGES)[number]
export type Role = 'owner' | 'editor'

export const STARTER_CARDS = [
  'Мобильная навигация',
  'Поиск по команде',
  'Личный кабинет',
  'Дизайн-токены',
  'Тёмная тема',
  'Страница статуса',
] as const

export function isStage(value: unknown): value is Stage {
  return value === 0 || value === 1 || value === 2
}

export function stageName(stage: Stage): StageName {
  return STAGES[stage]
}
