import { IonContent, IonPage } from '@ionic/react'
import { EmptyState, ScreenHeader } from '@apeii/mobile-ui'
import { peopleOutline } from 'ionicons/icons'

export function FamilyPage() {
  return (
    <IonPage>
      <ScreenHeader title="Family" />
      <IonContent>
        <EmptyState icon={peopleOutline} title="Family" hint="Coming soon." />
      </IonContent>
    </IonPage>
  )
}
