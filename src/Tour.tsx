import { useLayoutEffect, useRef, useState } from 'react'
import { tourSteps } from './tour'

export default function Tour({ step, onBack, onNext, onClose }: {
  step: number
  onBack: () => void
  onNext: () => void
  onClose: () => void
}) {
  const [position, setPosition] = useState<{ top: number; left: number; target: { top: number; left: number; width: number; height: number } }>()
  const panel = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const current = tourSteps[step]

  useLayoutEffect(() => {
    const target = document.querySelector<HTMLElement>(current.target)
    if (!target) return

    target.scrollIntoView?.({ block: 'start', inline: 'nearest', behavior: 'instant' })
    function updatePosition() {
      if (!target) return
      const rect = target.getBoundingClientRect()
      const width = panel.current?.offsetWidth || Math.min(360, window.innerWidth - 24)
      const height = panel.current?.offsetHeight || 200
      const margin = 12
      const gap = 16
      const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)))
      let left = rect.right + gap
      let top = rect.top
      if (left + width > window.innerWidth - margin) {
        left = rect.left - width - gap
        if (left < margin) {
          left = clamp(rect.left, margin, window.innerWidth - width - margin)
          top = rect.bottom + gap
          if (top + height > window.innerHeight - margin) top = rect.top - height - gap
        }
      }
      const topPosition = clamp(top, margin, window.innerHeight - height - margin)
      const leftPosition = clamp(left, margin, window.innerWidth - width - margin)
      setPosition({
        top: topPosition,
        left: leftPosition,
        target: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
      })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updatePosition)
    observer?.observe(target)
    if (panel.current) observer?.observe(panel.current)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      observer?.disconnect()
    }
  }, [current])

  useLayoutEffect(() => { next.current?.focus() }, [step])

  return <div className="tour-overlay">
    {position && <div className="tour-highlight" aria-hidden="true" style={position.target} />}
    <div ref={panel} className="tour-panel" role="dialog" aria-modal="true"
      aria-labelledby="tour-title" aria-describedby="tour-description"
      style={position ? { top: position.top, left: position.left } : undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        } else if (event.key === 'Tab') {
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
          const first = buttons[0]
          const last = buttons[buttons.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault(); last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault(); first.focus()
          }
        }
      }}>
      <div className="tour-count">TOUR · {step + 1} / {tourSteps.length}</div>
      <h2 id="tour-title">{current.title}</h2>
      <p id="tour-description">{current.description}</p>
      <div className="tour-actions">
        <button className="tour-skip" onClick={onClose}>Skip tour</button>
        <div>
          {step > 0 && <button className="tour-back" onClick={onBack}>Back</button>}
          <button ref={next} className="primary-button tour-next" onClick={onNext}>
            {step === tourSteps.length - 1 ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  </div>
}
