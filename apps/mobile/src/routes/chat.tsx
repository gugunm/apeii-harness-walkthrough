import { IonContent, IonPage } from '@ionic/react'
import { EmptyState, ScreenHeader } from '@apeii/mobile-ui'
import { chatbubbleOutline } from 'ionicons/icons'

export function ChatPage() {
  return (
    <IonPage>
      <ScreenHeader title="Chat" />
      <IonContent>
        <EmptyState icon={chatbubbleOutline} title="Chat" hint="Coming soon." />
      </IonContent>
    </IonPage>
  )
}
