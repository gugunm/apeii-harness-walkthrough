import { useEffect, useRef } from 'react'

export type SectionTabsProps<T extends string> = {
  items: {
    value: T
    label: string
    /** Shown next to the label when above zero. */ count?: number
  }[]
  value: T
  onChange: (value: T) => void
  label: string
}

/** A row of pills that scrolls sideways when the labels do not fit; the selected one is kept in view. */
export function SectionTabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: SectionTabsProps<T>) {
  const row = useRef<HTMLDivElement>(null)

  useEffect(() => {
    row.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [value])

  return (
    <div ref={row} className="rk-tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          className={`rk-tab rk-type-label rk-focusable${item.value === value ? ' rk-tab--active' : ''}`}
          onClick={() => onChange(item.value)}
        >
          {item.label}
          {item.count ? <span className="rk-tab__count">{item.count}</span> : null}
        </button>
      ))}
    </div>
  )
}
