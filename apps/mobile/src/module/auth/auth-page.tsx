import { IonButton, IonContent, IonIcon, IonPage } from '@ionic/react'
import { OfflineBanner } from '@apeii/mobile-ui'
import { arrowBackOutline } from 'ionicons/icons'
import type { ReactNode } from 'react'
import { useOnline } from '../api/network'
import './auth.css'

type AuthPageProps = {
  onBack?: () => void
  children: ReactNode
}

/** Shared shell for A1, A2 and A3: no tabs, optional back arrow. */
export function AuthPage({ onBack, children }: AuthPageProps) {
  const online = useOnline()

  return (
    <IonPage>
      <IonContent>
        {!online && <OfflineBanner />}
        <div className="auth">
          {onBack && (
            <IonButton className="auth__back" fill="clear" aria-label="Back" onClick={onBack}>
              <IonIcon slot="icon-only" icon={arrowBackOutline} />
            </IonButton>
          )}
          {children}
        </div>
      </IonContent>
    </IonPage>
  )
}

type AuthHeadingProps = { title: string; subtitle: string }

export function AuthHeading({ title, subtitle }: AuthHeadingProps) {
  return (
    <div className="auth__heading">
      <h1 className="rk-type-title-lg">{title}</h1>
      <p className="rk-type-body-sm">{subtitle}</p>
    </div>
  )
}
