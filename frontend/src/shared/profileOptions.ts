export const MAX_MMR = 15000

export const positions = ['Керри', 'Мид', 'Оффлейн', 'Поддержка', 'Полная поддержка'] as const
export type Position = typeof positions[number]
export const regions = ['Европа', 'СНГ', 'Юго-Восточная Азия']
export const languages = ['Русский', 'Английский']
