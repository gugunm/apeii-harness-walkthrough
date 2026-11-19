import { IonBadge, IonIcon } from '@ionic/react'
import type { ReactNode } from 'react'

export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

export type BadgeProps = {
  tone?: Tone
  icon?: string
  children: ReactNode
}

/** Status is never color alone: always pass a text label. */
export function Badge({ tone = 'primary', icon, children }: BadgeProps) {
  return (
    <IonBadge className={`rk-badge rk-badge--${tone} rk-type-caption`}>
      {icon && <IonIcon icon={icon} aria-hidden="true" />}
      {children}
    </IonBadge>
  )
}
