import { IonButton, IonButtons, IonHeader, IonIcon, IonToolbar } from '@ionic/react'
import { arrowBackOutline } from 'ionicons/icons'
import type { ReactNode } from 'react'

export type DetailHeaderProps = {
  title: string
  /** Line under the title: amount and schedule on D1, type and uploader on D2. */
  subtitle?: string
  /** `primary`: coral, semibold (D1). `muted`: small grey (D2). */
  subtitleTone?: 'primary' | 'muted'
  /** Small icon after the title, for example a lock on a private item. */
  titleIcon?: { icon: string; label: string }
  onBack: () => void
  /** Right slot of the toolbar, for example a delete icon button. */
  end?: ReactNode
}

/** Pushed-page header (D1, D2): toolbar with the back arrow, then the serif title block. Matches "D1 Item detail". */
export function DetailHeader({
  title,
  subtitle,
  subtitleTone = 'primary',
  titleIcon,
  onBack,
  end,
}: DetailHeaderProps) {
  return (
    <IonHeader className="rk-header rk-dheader" translucent={false}>
      <IonToolbar>
        <IonButtons slot="start">
          <IonButton className="rk-header__back" aria-label="Back" onClick={onBack}>
            <IonIcon slot="icon-only" icon={arrowBackOutline} />
          </IonButton>
        </IonButtons>
        {end && <IonButtons slot="end">{end}</IonButtons>}
      </IonToolbar>
      <div className="rk-dheader__block">
        <h1 className="rk-dheader__title">
          {title}
          {titleIcon && <IonIcon icon={titleIcon.icon} aria-label={titleIcon.label} />}
        </h1>
        {subtitle && (
          <p className={`rk-dheader__sub rk-dheader__sub--${subtitleTone}`}>{subtitle}</p>
        )}
      </div>
    </IonHeader>
  )
}
