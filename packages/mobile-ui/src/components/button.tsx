import { IonButton, IonIcon, IonSpinner } from '@ionic/react'
import type { ReactNode } from 'react'

export type ButtonVariant = 'filled' | 'tonal' | 'text' | 'danger'

export type ButtonProps = {
  variant?: ButtonVariant
  loading?: boolean
  disabled?: boolean
  fullWidth?: boolean
  icon?: string
  type?: 'button' | 'submit'
  onClick?: () => void
  children: ReactNode
  'aria-label'?: string
}

export function Button({
  variant = 'filled',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
  type = 'button',
  onClick,
  children,
  ...rest
}: ButtonProps) {
  return (
    <IonButton
      className={`rk-btn rk-btn--${variant}`}
      fill={variant === 'text' ? 'clear' : 'solid'}
      expand={fullWidth ? 'block' : undefined}
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
      {...rest}
    >
      <span className={loading ? 'rk-btn__label rk-btn__label--hidden' : 'rk-btn__label'}>
        {icon && <IonIcon slot="start" icon={icon} aria-hidden="true" />}
        {children}
      </span>
      {loading && <IonSpinner className="rk-btn__spinner" name="crescent" aria-label="Loading" />}
    </IonButton>
  )
}
