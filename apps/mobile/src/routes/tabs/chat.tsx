import { IonContent, IonFooter, IonPage } from '@ionic/react'
import {
  ChatBubble,
  ChatComposer,
  ExamplePrompt,
  Logo,
  ScreenHeader,
  ProposalCard,
  UploadBubble,
  TypingIndicator,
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
import { AttachSheet } from '../../module/attach/attach-sheet'

const examples = [
  { icon: alarmOutline, text: 'Remind me to pay electricity on the 20th' },
  { icon: wifiOutline, text: "What's the Wi-Fi password?" },
  { icon: personOutline, text: 'Add a task for Dika to clean his room by Saturday' },
]

type Message =
  | { id: number; kind: 'text'; from: 'user' | 'agent'; text: string }
  | { id: number; kind: 'upload'; fileName: string; progress?: number; status: string }
  | { id: number; kind: 'proposal' }

// T1. Local state only: the agent reply is a placeholder until milestone 2.
export function ChatPage() {
  const router = useIonRouter()
  const content = useRef<HTMLIonContentElement>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [attachOpen, setAttachOpen] = useState(false)

  useEffect(() => {
    content.current?.scrollToBottom(200)
  }, [messages, typing])

  function upload(fileName: string) {
    const id = Date.now()
    const patch = (p: Partial<Extract<Message, { kind: 'upload' }>>) =>
      setMessages((all) =>
        all.map((m) => (m.id === id && m.kind === 'upload' ? { ...m, ...p } : m)),
      )

    setMessages((m) => [
      ...m,
      { id, kind: 'upload', fileName, progress: 0.5, status: 'Uploading…' },
    ])
    setTimeout(() => patch({ progress: undefined, status: 'Reading…' }), 1200)
    setTimeout(() => {
      patch({ progress: 1, status: 'Uploaded' })
      setMessages((m) => [
        ...m,
        {
          id: id + 1,
          kind: 'text',
          from: 'agent',
          text: 'Saved: School trip letter. Found 2 items, waiting for a parent.',
        },
        { id: id + 2, kind: 'proposal' },
      ])
    }, 2800)
  }

  function send(text: string) {
    const body = text.trim()

    if (!body) return

    setMessages((m) => [...m, { id: Date.now(), kind: 'text', from: 'user', text: body }])
    setDraft('')
    setTyping(true)
    setTimeout(() => {
      setTyping(false)
      setMessages((m) => [
        ...m,
        { id: Date.now(), kind: 'text', from: 'agent', text: 'The agent is not connected yet.' },
      ])
    }, 1000)
  }

  return (
    <IonPage>
      <ScreenHeader title="Chat" />
      <IonContent ref={content}>
        {messages.length === 0 && (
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
                <ExamplePrompt key={e.text} icon={e.icon} onPress={() => send(e.text)}>
                  {e.text}
                </ExamplePrompt>
              ))}
            </div>
          </div>
        )}
        {messages.length > 0 && (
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
                <ChatBubble key={m.id} from={m.from}>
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
          onSend={() => send(draft)}
          onAttach={() => setAttachOpen(true)}
        />
      </IonFooter>
      <AttachSheet open={attachOpen} onClose={() => setAttachOpen(false)} onPick={upload} />
    </IonPage>
  )
}
