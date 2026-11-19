import { IonProgressBar } from '@ionic/react'

export type ProgressBarProps = {
  /** 0 to 1. Leave out for an indeterminate bar. */
  value?: number
  label: string
  /** Use on a coral surface such as the upload bubble. */
  onPrimary?: boolean
}

export function ProgressBar({ value, label, onPrimary = false }: ProgressBarProps) {
  return (
    <IonProgressBar
      className={onPrimary ? 'rk-progress rk-progress--on-primary' : 'rk-progress'}
      type={value === undefined ? 'indeterminate' : 'determinate'}
      value={value}
      aria-label={label}
    />
  )
}
