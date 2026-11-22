import {
  IonApp,
  IonContent,
  IonRouterOutlet,
  IonSpinner,
  IonTabs,
  useIonRouter,
} from '@ionic/react'
import { IonReactRouter } from '@ionic/react-router'
import { TabBar, type TabItem } from '@apeii/mobile-ui'
import {
  calendarOutline,
  chatbubbleOutline,
  documentTextOutline,
  peopleOutline,
} from 'ionicons/icons'
import { useEffect, useRef, useState } from 'react'
import { Navigate, Route } from 'react-router-dom'
import { setOnUnauthorized, ApiError } from './module/api/client'
import { readToken } from './module/api/session'
import { onPushTap, registerPush } from './module/push/push'
import { getMyFamily } from './module/family/api'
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

function Tabs({ onSignedOut }: { onSignedOut: () => void }) {
  const router = useIonRouter()

  // A tapped reminder opens D1 for its bill, on top of the Agenda. Subscribe once and read the
  // latest router from a ref, so route changes do not drop or stale the listener.
  const routerRef = useRef(router)

  useEffect(() => {
    routerRef.current = router
  })

  useEffect(() => {
    const stop = onPushTap((data) => {
      if (data.billId) routerRef.current.push(`/agenda/bill/${data.billId}`)

      if (data.eventId) routerRef.current.push(`/agenda/event/${data.eventId}`)

      if (data.taskId) routerRef.current.push(`/agenda/task/${data.taskId}`)
    })

    return () => {
      void stop.then((off) => off())
    }
  }, [])

  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route path="/" element={<Navigate to="/chat" replace />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/agenda/:kind/:id" element={<ItemDetailPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/documents/:id" element={<DocumentDetailPage />} />
        <Route path="/family" element={<FamilyPage onSignedOut={onSignedOut} />} />
      </IonRouterOutlet>
      <TabBar tabs={tabs} />
    </IonTabs>
  )
}

export function App() {
  const [ready, setReady] = useState(false)
  const [signedIn, setSignedIn] = useState(false)

  useEffect(() => {
    setOnUnauthorized(() => setSignedIn(false))
  }, [])

  useEffect(() => {
    if (signedIn) {
      registerPush().catch(() => undefined)
    }
  }, [signedIn])

  useEffect(() => {
    async function restore() {
      const token = await readToken()

      if (!token) {
        setReady(true)
        return
      }

      try {
        const family = await getMyFamily()

        setSignedIn(family !== null)
      } catch (error) {
        // A 401 already cleared the token and signed out via apiFetch. Offline and server
        // errors keep the session: the user enters the app and lists show their error states
        // (screens.md "Offline" rule); a truly dead token signs out on the next 401.
        setSignedIn(!(error instanceof ApiError && error.status === 401))
      }

      setReady(true)
    }

    restore()
  }, [])

  if (!ready) {
    return (
      <IonApp>
        <IonContent className="app__boot">
          <IonSpinner aria-label="Loading" />
        </IonContent>
      </IonApp>
    )
  }

  return (
    <IonApp>
      <IonReactRouter>
        <IonRouterOutlet>
          {/* Route children must be plain <Route> elements: Ionic walks them to register routes. */}
          <Route
            path="/signin"
            element={
              signedIn ? <Navigate to="/chat" replace /> : <SignInPage onAuthed={setSignedIn} />
            }
          />
          <Route
            path="/signup"
            element={signedIn ? <Navigate to="/chat" replace /> : <SignUpPage />}
          />
          <Route
            path="/create-family"
            element={
              signedIn ? (
                <Navigate to="/chat" replace />
              ) : (
                <CreateFamilyPage onCreated={() => setSignedIn(true)} />
              )
            }
          />
          <Route
            path="/*"
            element={
              signedIn ? (
                <Tabs onSignedOut={() => setSignedIn(false)} />
              ) : (
                <Navigate to="/signin" replace />
              )
            }
          />
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  )
}
