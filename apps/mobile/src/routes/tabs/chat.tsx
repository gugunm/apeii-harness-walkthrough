import { IonContent, IonFooter, IonPage } from '@ionic/react'
import {
  ChatBubble,
  ChatComposer,
  ExamplePrompt,
  Logo,
  OfflineBanner,
  ProposalCard,
  ScreenHeader,
  SkeletonList,
  TypingIndicator,
  UploadBubble,
} from '@apeii/mobile-ui'
import {
  alarmOutline,
  calendarOutline,
  checkboxOutline,
  personOutline,
  wifiOutline,
} from 'ionicons/icons'
import { useEffect, useRef, useState } from 'react'
import { useIonRouter } from '@ionic/react'
import { AttachSheet, type PickedPhoto } from '../../module/attach/attach-sheet'
import { ApiError } from '../../module/api/client'
import { uploadDocument } from '../../module/documents/api'
import { useOnline } from '../../module/api/network'
import { getChatHistory, sendChatMessage } from '../../module/chat/api'

const examples = [
  { icon: alarmOutline, text: 'Remind me to pay electricity on the 20th' },
  { icon: wifiOutline, text: "What's the Wi-Fi password?" },
  { icon: personOutline, text: 'Add a task for Dika to clean his room by Saturday' },
]

const uploadErrors: Record<string, string> = {
  'too-large': 'over 10 MB',
  'unsupported-type': 'only JPEG, PNG or WebP photos',
  offline: 'you are offline',
}

type Message =
  | { id: number; kind: 'text'; from: 'user' | 'agent'; text: string; failed?: boolean }
  | { id: number; kind: 'upload'; fileName: string; progress?: number; status: string }
  | { id: number; kind: 'proposal' }

// T1 Chat: history from the API, live replies from the Kinora agent.
export function ChatPage() {
  const router = useIonRouter()
  const content = useRef<HTMLIonContentElement>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [loading, setLoading] = useState(true)
  const [attachOpen, setAttachOpen] = useState(false)
  const online = useOnline()

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const history = await getChatHistory()

        if (!active) return

        setMessages(history.map((message, index) => ({ id: index, kind: 'text', ...message })))
      } catch {
        // A 401 falls back to sign-in globally; other errors start an empty chat.
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    content.current?.scrollToBottom(200)
  }, [messages, typing])

  async function upload({ blob, name }: PickedPhoto) {
    const id = Date.now()
    const patch = (p: Partial<Extract<Message, { kind: 'upload' }>>) =>
      setMessages((all) =>
        all.map((m) => (m.id === id && m.kind === 'upload' ? { ...m, ...p } : m)),
      )

    setMessages((m) => [...m, { id, kind: 'upload', fileName: name, status: 'Uploading…' }])

    try {
      await uploadDocument(blob, name)
      patch({ progress: 1, status: 'Uploaded' })
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'error'

      patch({ progress: 0, status: `Could not upload · ${uploadErrors[code] ?? 'try again'}` })
    }
  }

  async function send(text: string) {
    const body = text.trim()

    // Offline: the banner explains why, and nothing is queued (screens.md, Offline).
    if (!body || typing || !online) return

    const id = Date.now()
    setMessages((m) => [...m, { id, kind: 'text', from: 'user', text: body }])
    setDraft('')
    setTyping(true)

    try {
      const { reply } = await sendChatMessage(body)
      setMessages((m) => [...m, { id: id + 1, kind: 'text', from: 'agent', text: reply }])
    } catch {
      setMessages((m) =>
        m.map((message) =>
          message.id === id && message.kind === 'text' ? { ...message, failed: true } : message,
        ),
      )
    } finally {
      setTyping(false)
    }
  }

  // Retry removes the failed bubble and sends the same text again (S-25).
  function retry(id: number) {
    const failed = messages.find((m) => m.id === id && m.kind === 'text' && m.failed)

    if (!failed || failed.kind !== 'text') return

    setMessages((m) => m.filter((message) => message.id !== id))
    void send(failed.text)
  }

  return (
    <IonPage>
      <ScreenHeader title="Chat" />
      <IonContent ref={content}>
        {!online && <OfflineBanner />}
        {loading && (
          <div className="chat__list">
            <SkeletonList rows={3} />
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div className="chat__empty">
            <div className="chat__logo">
              <Logo variant="mark" size={52} />
            </div>
            <h2 className="chat__hello">Hi, I'm Kinora</h2>
            <p className="rk-type-body">
              Ask me to add tasks, bills and reminders, or try one of these:
            </p>
            <div className="chat__prompts">
              {examples.map((e) => (
                <ExamplePrompt key={e.text} icon={e.icon} onPress={() => void send(e.text)}>
                  {e.text}
                </ExamplePrompt>
              ))}
            </div>
          </div>
        )}
        {!loading && messages.length > 0 && (
          <div className="chat__list">
            {messages.map((m) => {
              if (m.kind === 'upload')
                return (
                  <UploadBubble
                    key={m.id}
                    fileName={m.fileName}
                    progress={m.progress}
                    statusText={m.status}
                  />
                )

              if (m.kind === 'proposal')
                return (
                  <ProposalCard
                    key={m.id}
                    title="School trip letter"
                    summary="school · Dika"
                    items={[
                      { icon: calendarOutline, text: 'Event: School trip, 5 Dec' },
                      { icon: checkboxOutline, text: 'Task: Pay Rp150.000 by 1 Dec' },
                    ]}
                    status={{ label: 'Waiting for a parent', tone: 'warning' }}
                    action={{ label: 'Open', onPress: () => router.push('/documents/1') }}
                  />
                )

              return (
                <ChatBubble key={m.id} from={m.from} failed={m.failed} onRetry={() => retry(m.id)}>
                  {m.text}
                </ChatBubble>
              )
            })}
            {typing && <TypingIndicator />}
          </div>
        )}
      </IonContent>
      <IonFooter>
        <ChatComposer
          value={draft}
          onChange={setDraft}
          onSend={() => void send(draft)}
          onAttach={() => setAttachOpen(true)}
          disabled={!online}
        />
      </IonFooter>
      <AttachSheet
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        onPick={(photo) => void upload(photo)}
      />
    </IonPage>
  )
}
