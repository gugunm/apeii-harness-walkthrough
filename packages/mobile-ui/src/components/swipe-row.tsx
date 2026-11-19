import { IonIcon, IonItemOption, IonItemOptions, IonItemSliding } from '@ionic/react'
import type { ReactNode } from 'react'

export type SwipeAction = {
  label: string
  icon: string
  tone: 'success' | 'danger'
  onPress: () => void
}

export type SwipeRowProps = {
  /** A `ListRow`. */
  children: ReactNode
  actions: SwipeAction[]
}

/**
 * Swipe actions are a shortcut only: every action must also be reachable without a swipe
 * (see docs/ui-design/accessibility-review.md, F-04).
 */
export function SwipeRow({ children, actions }: SwipeRowProps) {
  return (
    <IonItemSliding className="rk-swipe">
      {children}
      <IonItemOptions side="end">
        {actions.map((a) => (
          <IonItemOption
            key={a.label}
            className={`rk-swipe__action rk-swipe__action--${a.tone}`}
            onClick={a.onPress}
          >
            <IonIcon slot="top" icon={a.icon} aria-hidden="true" />
            <span className="rk-type-caption">{a.label}</span>
          </IonItemOption>
        ))}
      </IonItemOptions>
    </IonItemSliding>
  )
}
