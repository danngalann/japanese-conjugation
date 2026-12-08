// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { conjugate } from './conjugation'
import { verbs } from './dictionary/verbs'
import App from './App'
import { tourStorageKey } from './tour'

describe('practice interface', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem(tourStorageKey, 'done'); vi.spyOn(Math, 'random').mockReturnValue(0) })
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it('reverses a polite form to dictionary form and explains the change', () => {
    const verb = verbs.find((entry) => entry.level === 'core')!
    render(<App />)
    fireEvent.change(screen.getByLabelText('FROM'), { target: { value: 'masu' } })
    fireEvent.change(screen.getByLabelText('TO'), { target: { value: 'dictionary' } })
    expect(screen.getByText(conjugate(verb, 'masu').result)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('YOUR ANSWER'), { target: { value: verb.reading } })
    fireEvent.click(screen.getByRole('button', { name: /Check/ }))
    expect(screen.getByText('✓ Correct')).toBeTruthy()
    expect(screen.getByText(/Reverse the change to return to dictionary form/)).toBeTruthy()
    expect(screen.getByText('1', { selector: '.heading-count strong' })).toBeTruthy()
  })

  it('opens a focused drill from the rule explorer', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Learn' }))
    fireEvent.click(screen.getAllByRole('button', { name: /Practice this rule/ })[0])
    expect(screen.getByText('CONJUGATION PRACTICE')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Rule focus:/ })).toBeTruthy()
  })

  it('tracks a wrong answer by rule and offers a review drill', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('YOUR ANSWER'), { target: { value: 'ちがう' } })
    fireEvent.click(screen.getByRole('button', { name: /Check/ }))
    expect(screen.getByText('Incorrect')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    expect(screen.getAllByText('1', { selector: '.stats-grid strong' })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Practice →' }))
    expect(screen.getByRole('button', { name: /Rule focus:/ })).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('japanese-conjugation-progress-v1')!).total).toBe(1)
  })

  it.each([true, false])('moves keyboard focus through practice after a %s answer', (correct) => {
    const verb = verbs.find((entry) => entry.level === 'core')!
    render(<App />)
    const answer = screen.getByLabelText('YOUR ANSWER')
    expect(document.activeElement).toBe(answer)

    fireEvent.change(answer, { target: { value: correct ? conjugate(verb, 'te').result : 'ちがう' } })
    fireEvent.submit(answer.closest('form')!)
    const next = screen.getByRole('button', { name: 'Next verb' })
    expect(document.activeElement).toBe(next)
    expect(screen.getByText(correct ? '✓ Correct' : 'Incorrect')).toBeTruthy()

    fireEvent.click(next)
    expect(document.activeElement).toBe(screen.getByLabelText('YOUR ANSWER'))
    expect((screen.getByLabelText('YOUR ANSWER') as HTMLInputElement).value).toBe('')
  })

  it('does not steal focus when changing a practice setting', () => {
    render(<App />)
    const source = screen.getByLabelText('FROM')
    source.focus()
    fireEvent.change(source, { target: { value: 'masu' } })
    expect(document.activeElement).toBe(source)
  })
})

describe('guided tour', () => {
  beforeEach(() => { localStorage.clear(); vi.spyOn(Math, 'random').mockReturnValue(0) })
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it('guides a first-time user through each screen and remembers completion', () => {
    const view = render(<App />)
    expect(screen.getByRole('dialog', { name: 'Practice' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }))
    expect(document.querySelector('.shell')?.hasAttribute('inert')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Practice settings' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Conjugation rules' })).toBeTruthy()
    expect(screen.getByLabelText('EXPLORE FORM')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Review' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(localStorage.getItem(tourStorageKey)).toBe('done')
    expect(document.activeElement).toBe(screen.getByLabelText('YOUR ANSWER'))
    view.unmount()
    render(<App />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('can be skipped with Escape and restarted without losing an answer', () => {
    render(<App />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(localStorage.getItem(tourStorageKey)).toBe('done')
    const answer = screen.getByLabelText('YOUR ANSWER')
    fireEvent.change(answer, { target: { value: 'test' } })
    const replay = screen.getByRole('button', { name: 'Take the tour' })
    replay.focus()
    fireEvent.click(replay)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    expect((screen.getByLabelText('YOUR ANSWER') as HTMLInputElement).value).toBe('test')
    expect(document.activeElement).toBe(replay)
  })

  it('keeps focus inside the tour and restores the page on close', () => {
    render(<App />)
    const next = screen.getByRole('button', { name: 'Next' })
    const skip = screen.getByRole('button', { name: 'Skip tour' })
    fireEvent.keyDown(next, { key: 'Tab' })
    expect(document.activeElement).toBe(skip)
    fireEvent.keyDown(skip, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(next)
    fireEvent.click(next)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    expect(screen.getByRole('heading', { name: 'Verb practice' })).toBeTruthy()
  })

  it('returns to the previous screen when replayed', () => {
    localStorage.setItem(tourStorageKey, 'done')
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    const replay = screen.getByRole('button', { name: 'Take the tour' })
    replay.focus()
    fireEvent.click(replay)
    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    expect(screen.getByRole('heading', { name: 'Review' })).toBeTruthy()
    expect(document.activeElement).toBe(replay)
  })

  it('preserves a dictionary target and a checked answer while replaying', () => {
    localStorage.setItem(tourStorageKey, 'done')
    render(<App />)
    fireEvent.change(screen.getByLabelText('FROM'), { target: { value: 'masu' } })
    fireEvent.change(screen.getByLabelText('TO'), { target: { value: 'dictionary' } })
    fireEvent.change(screen.getByLabelText('YOUR ANSWER'), { target: { value: 'ちがう' } })
    fireEvent.click(screen.getByRole('button', { name: /Check/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Take the tour' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect((screen.getByLabelText('EXPLORE FORM') as HTMLSelectElement).value).toBe('te')
    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    expect((screen.getByLabelText('TO') as HTMLSelectElement).value).toBe('dictionary')
    expect(screen.getByText('Incorrect')).toBeTruthy()
  })

  it('still closes when browser storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable') })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByLabelText('YOUR ANSWER'))
  })
})
