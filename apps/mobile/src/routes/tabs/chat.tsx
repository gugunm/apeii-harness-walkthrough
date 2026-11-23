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
  receiptOutline,
  wifiOutline,
} from 'ionicons/icons'
import { useEffect, useRef, useState } from 'react'
import { AttachSheet, type PickedPhoto } from '../../module/attach/attach-sheet'
import { ApiError } from '../../module/api/client'
import {
  getDocument,
  uploadDocument,
  type DocumentView,
  type ProposalItem,
} from '../../module/documents/api'
import { getMyFamily } from '../../module/family/api'
import { ReviewProposalModal, type ReviewOutcome } from '../modals/review-proposal'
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

const stepNames: Record<string, string> = {
  read: 'reading',
  classify: 'sorting',
  embed: 'saving',
  extract: 'finding items',
}

const itemIcons = { task: checkboxOutline, event: calendarOutline, bill: receiptOutline }
const itemLabels = { task: 'Task', event: 'Event', bill: 'Bill' }

const outcomes: Record<ReviewOutcome, string> = {
  approved: 'Approved',
  rejected: 'Rejected',
  handled: 'Already handled',
}

function shortDay(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** "Task: Bayar study tour, by 1 Dec" for the proposal card. Expenses were already saved. */
function itemLine(item: ProposalItem): { icon: string; text: string }[] {
  if (item.kind === 'expense') return []

  const day = item.kind === 'task' ? (item.deadline ?? item.date) : (item.date ?? item.deadline)
  const when = day ? `, ${item.kind === 'event' ? '' : 'by '}${shortDay(day)}` : ''

  return [{ icon: itemIcons[item.kind], text: `${itemLabels[item.kind]}: ${item.title}${when}` }]
}

/** How long the chat waits for the intake steps before pointing to the Documents tab. */
const POLL_MS = 2000
const POLL_TRIES = 90

let lastId = 0

/** Unique, increasing ids for local bubbles (two can be added in the same millisecond). */
function nextId(): number {
  lastId = Math.max(Date.now(), lastId + 1)

  return lastId
}

type Message =
  | { id: number; kind: 'text'; from: 'user' | 'agent'; text: string; failed?: boolean }
  | { id: number; kind: 'upload'; fileName: string; progress?: number; status: string }
  | { id: number; kind: 'proposal'; document: DocumentView; outcome?: ReviewOutcome }

// T1 Chat: history from the API, live replies from the Kinora agent.
export function ChatPage() {
  const content = useRef<HTMLIonContentElement>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [loading, setLoading] = useState(true)
  const [attachOpen, setAttachOpen] = useState(false)
  const [isParent, setIsParent] = useState(false)
  const [reviewId, setReviewId] = useState<number | null>(null)
  const online = useOnline()

  useEffect(() => {
    getMyFamily().then(
      (family) => setIsParent(family?.role === 'parent'),
      () => setIsParent(false),
    )
  }, [])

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

  function patchUpload(id: number, p: Partial<Extract<Message, { kind: 'upload' }>>) {
    setMessages((all) => all.map((m) => (m.id === id && m.kind === 'upload' ? { ...m, ...p } : m)))
  }

  function addAgentText(text: string) {
    const id = nextId()

    setMessages((m) => [...m, { id, kind: 'text', from: 'agent', text }])
  }

  async function upload({ blob, name }: PickedPhoto) {
    const id = nextId()

    setMessages((m) => [...m, { id, kind: 'upload', fileName: name, status: 'Uploading…' }])

    try {
      const uploaded = await uploadDocument(blob, name)

      patchUpload(id, { progress: undefined, status: 'Reading…' })
      void follow(id, uploaded.id)
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'error'

      patchUpload(id, {
        progress: 0,
        status: `Could not upload · ${uploadErrors[code] ?? 'try again'}`,
      })
    }
  }

  // The intake steps run on the server; poll until the document leaves `processing`.
  async function follow(id: number, documentId: string) {
    for (let i = 0; i < POLL_TRIES; i++) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS))

      const doc = await getDocument(documentId).catch(() => null)

      if (!doc || doc.status === 'processing') continue

      if (doc.status === 'failed') {
        patchUpload(id, {
          progress: 0,
          status: `Could not read this file (${stepNames[doc.failedStep ?? 'read'] ?? 'reading'})`,
        })

        return
      }

      patchUpload(id, { progress: 1, status: 'Saved' })

      const items = doc.proposal?.items.flatMap(itemLine) ?? []

      if (doc.status === 'needs_approval' && items.length > 0) {
        addAgentText(
          `Saved: ${doc.title}. Found ${items.length} item${items.length > 1 ? 's' : ''} for a parent to review.`,
        )
        const cardId = nextId()

        setMessages((m) => [...m, { id: cardId, kind: 'proposal', document: doc }])
      } else {
        addAgentText(`Saved: ${doc.title}. You can ask me about it.`)
      }

      return
    }

    patchUpload(id, { status: 'Still reading. It will show in Documents.' })
  }

  function finishReview(id: number, outcome: ReviewOutcome) {
    setReviewId(null)
    setMessages((all) =>
      all.map((m) => (m.id === id && m.kind === 'proposal' ? { ...m, outcome } : m)),
    )
  }

  async function send(text: string) {
    const body = text.trim()

    // Offline: the banner explains why, and nothing is queued (screens.md, Offline).
    if (!body || typing || !online) return

    const id = nextId()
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
                    title={m.document.title}
                    summary={`${m.document.docType} · ${m.document.uploader}`}
                    items={m.document.proposal?.items.flatMap(itemLine) ?? []}
                    status={
                      m.outcome
                        ? {
                            label: outcomes[m.outcome],
                            tone: m.outcome === 'approved' ? 'success' : 'neutral',
                          }
                        : { label: 'Waiting for a parent', tone: 'warning' }
                    }
                    action={
                      isParent && !m.outcome
                        ? { label: 'Review', onPress: () => setReviewId(m.id) }
                        : undefined
                    }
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
      {messages.map((m) =>
        m.kind === 'proposal' && m.id === reviewId ? (
          <ReviewProposalModal
            key={m.id}
            open
            documentId={m.document.id}
            items={m.document.proposal?.items ?? []}
            onClose={() => setReviewId(null)}
            onDone={(outcome) => finishReview(m.id, outcome)}
          />
        ) : null,
      )}
      <AttachSheet
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        onPick={(photo) => void upload(photo)}
      />
    </IonPage>
  )
}
