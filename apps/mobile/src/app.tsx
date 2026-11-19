import { IonApp, IonRouterOutlet, IonTabs } from '@ionic/react'
import { IonReactRouter } from '@ionic/react-router'
import { TabBar, type TabItem } from '@apeii/mobile-ui'
import {
  calendarOutline,
  chatbubbleOutline,
  documentTextOutline,
  peopleOutline,
} from 'ionicons/icons'
import { Navigate, Route } from 'react-router-dom'
import { AgendaPage } from './routes/agenda'
import { ChatPage } from './routes/chat'
import { DocumentsPage } from './routes/documents'
import { FamilyPage } from './routes/family'

const tabs: TabItem[] = [
  { tab: 'chat', href: '/chat', label: 'Chat', icon: chatbubbleOutline },
  { tab: 'agenda', href: '/agenda', label: 'Agenda', icon: calendarOutline },
  { tab: 'documents', href: '/documents', label: 'Documents', icon: documentTextOutline },
  { tab: 'family', href: '/family', label: 'Family', icon: peopleOutline },
]

export function App() {
  return (
    <IonApp>
      <IonReactRouter>
        <IonTabs>
          <IonRouterOutlet>
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/agenda" element={<AgendaPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/family" element={<FamilyPage />} />
            <Route path="/" element={<Navigate to="/chat" replace />} />
          </IonRouterOutlet>
          <TabBar tabs={tabs} />
        </IonTabs>
      </IonReactRouter>
    </IonApp>
  )
}
