import { IonContent, IonPage } from '@ionic/react'
import { EmptyState, ScreenHeader } from '@apeii/mobile-ui'
import { documentTextOutline } from 'ionicons/icons'

export function DocumentsPage() {
  return (
    <IonPage>
      <ScreenHeader title="Documents" />
      <IonContent>
        <EmptyState icon={documentTextOutline} title="Documents" hint="Coming soon." />
      </IonContent>
    </IonPage>
  )
}
