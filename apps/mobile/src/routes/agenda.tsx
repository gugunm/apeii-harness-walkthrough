import { IonContent, IonPage } from '@ionic/react'
import { EmptyState, ScreenHeader } from '@apeii/mobile-ui'
import { calendarOutline } from 'ionicons/icons'

export function AgendaPage() {
  return (
    <IonPage>
      <ScreenHeader title="Agenda" />
      <IonContent>
        <EmptyState icon={calendarOutline} title="Agenda" hint="Coming soon." />
      </IonContent>
    </IonPage>
  )
}
