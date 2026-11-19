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
import { AgendaPage } from './routes/tabs/agenda'
import { ChatPage } from './routes/tabs/chat'
import { CreateFamilyPage } from './routes/auth/create-family'
import { DocumentDetailPage } from './routes/detail/document-detail'
import { DocumentsPage } from './routes/tabs/documents'
import { FamilyPage } from './routes/tabs/family'
import { ItemDetailPage } from './routes/detail/item-detail'
import { SignInPage } from './routes/auth/sign-in'
import { SignUpPage } from './routes/auth/sign-up'

const tabs: TabItem[] = [
  { tab: 'chat', href: '/chat', label: 'Chat', icon: chatbubbleOutline },
  { tab: 'agenda', href: '/agenda', label: 'Agenda', icon: calendarOutline },
  { tab: 'documents', href: '/documents', label: 'Documents', icon: documentTextOutline },
  { tab: 'family', href: '/family', label: 'Family', icon: peopleOutline },
]

function Tabs() {
  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/agenda/:kind/:id" element={<ItemDetailPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/documents/:id" element={<DocumentDetailPage />} />
        <Route path="/family" element={<FamilyPage />} />
      </IonRouterOutlet>
      <TabBar tabs={tabs} />
    </IonTabs>
  )
}

export function App() {
  return (
    <IonApp>
      <IonReactRouter>
        <IonRouterOutlet>
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/create-family" element={<CreateFamilyPage />} />
          <Route path="/" element={<Navigate to="/signin" replace />} />
          <Route path="/*" element={<Tabs />} />
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  )
}
