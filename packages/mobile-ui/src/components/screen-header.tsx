import { IonButton, IonButtons, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/react'
import { arrowBackOutline } from 'ionicons/icons'
import type { ReactNode } from 'react'

export type ScreenHeaderProps = {
  title: string
  subtitle?: string
  /** Shows the back arrow (pushed pages). */
  onBack?: () => void
  /** Left slot, for example a Cancel text button in a modal. */
  start?: ReactNode
  /** Right slot, for example Approve, or an icon button. */
  end?: ReactNode
  /** Centers the title, for modals with Cancel and Save buttons. */
  centered?: boolean
}

/** Toolbar: serif page title (a real h1), optional subtitle, back arrow or start and end slots. */
export function ScreenHeader({ title, subtitle, onBack, start, end, centered }: ScreenHeaderProps) {
  return (
    <IonHeader
      className={centered ? 'rk-header rk-header--center' : 'rk-header'}
      translucent={false}
    >
      <IonToolbar>
        {(onBack || start) && (
          <IonButtons slot="start">
            {onBack && (
              <IonButton className="rk-header__back" aria-label="Back" onClick={onBack}>
                <IonIcon slot="icon-only" icon={arrowBackOutline} />
              </IonButton>
            )}
            {start}
          </IonButtons>
        )}
        <IonTitle>
          <h1 className="rk-header__title rk-type-title">{title}</h1>
          {subtitle && <p className="rk-header__subtitle rk-type-body-sm">{subtitle}</p>}
        </IonTitle>
        {end && <IonButtons slot="end">{end}</IonButtons>}
      </IonToolbar>
    </IonHeader>
  )
}
