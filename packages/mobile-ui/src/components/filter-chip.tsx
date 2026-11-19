import { IonIcon } from '@ionic/react'
import { chevronDownOutline } from 'ionicons/icons'

export type FilterChipProps = {
  /** Accessible name of the filter, for example "Assignee". */
  label: string
  /** Current value shown in the chip, for example "All". */
  value: string
  /** True when a filter other than the default is set. */
  active?: boolean
  onPress: () => void
}

export function FilterChip({ label, value, active = false, onPress }: FilterChipProps) {
  return (
    <button
      type="button"
      className={`rk-chip rk-focusable rk-type-label${active ? ' rk-chip--active' : ''}`}
      aria-haspopup="dialog"
      aria-label={`${label}: ${value}`}
      onClick={onPress}
    >
      {value}
      <IonIcon icon={chevronDownOutline} aria-hidden="true" />
    </button>
  )
}
