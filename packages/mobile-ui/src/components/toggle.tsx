import { IonToggle } from '@ionic/react'

export type ToggleProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function Toggle({ label, checked, onChange, disabled }: ToggleProps) {
  return (
    <IonToggle
      className="rk-toggle rk-type-body"
      justify="space-between"
      checked={checked}
      disabled={disabled}
      onIonChange={(e) => onChange(e.detail.checked)}
    >
      {label}
    </IonToggle>
  )
}
