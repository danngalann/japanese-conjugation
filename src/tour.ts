export type Page = 'learn' | 'drill' | 'review'

export const tourSteps: { page: Page; target: string; title: string; description: string }[] = [
  {
    page: 'drill', target: '[data-tour="practice"]', title: 'Practice',
    description: 'Conjugate the verb shown. Enter kanji, kana, or romaji, then check your answer. The result explains the change.',
  },
  {
    page: 'drill', target: '[data-tour="settings"]', title: 'Practice settings',
    description: 'Choose the starting and target forms, vocabulary, and verb class.',
  },
  {
    page: 'learn', target: '[data-tour="learn"]', title: 'Conjugation rules',
    description: 'Browse rules by form. Choose “Practice this rule” to focus on one pattern.',
  },
  {
    page: 'review', target: '[data-tour="review"]', title: 'Review',
    description: 'See your progress and practice rules you missed. Progress stays in this browser.',
  },
]

export const tourStorageKey = 'japanese-conjugation-tour-v1'

export function shouldShowTour(): boolean {
  try {
    return localStorage.getItem(tourStorageKey) !== 'done'
  } catch {
    return true
  }
}

export function rememberTour(): void {
  try {
    localStorage.setItem(tourStorageKey, 'done')
  } catch {
    // The tour still closes if browser storage is unavailable.
  }
}
