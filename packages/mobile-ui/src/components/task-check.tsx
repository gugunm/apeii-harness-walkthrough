import { IonIcon } from '@ionic/react'
import { checkmarkOutline } from 'ionicons/icons'

export type TaskCheckProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Spoken name, for example the task title. */
  label: string
}

/** 24 px circle with a 48 px touch area. Done: filled green circle with a white check. */
export function TaskCheck({ checked, onChange, label }: TaskCheckProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className="rk-check rk-focusable"
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
    >
      <span
        className={
          checked ? 'rk-check__circle rk-check__circle--done rk-anim' : 'rk-check__circle rk-anim'
        }
      >
        {checked && <IonIcon icon={checkmarkOutline} aria-hidden="true" />}
      </span>
    </button>
  )
}
