import {
  IonContent,
  IonPage,
  IonSpinner,
  useIonRouter,
  useIonViewWillEnter,
  useIonViewWillLeave,
} from '@ionic/react'
import {
  BottomSheet,
  Button,
  EmptyState,
  Fab,
  FilterChip,
  IconTile,
  ListGroup,
  ListRow,
  ListSection,
  OfflineBanner,
  ScreenHeader,
  SheetRow,
  SkeletonList,
} from '@apeii/mobile-ui'
import {
  addOutline,
  createOutline,
  documentTextOutline,
  receiptOutline,
  refreshOutline,
} from 'ionicons/icons'
import { useEffect, useRef, useState } from 'react'
import { useOnline } from '../../module/api/network'
import { AttachSheet, type PickedPhoto } from '../../module/attach/attach-sheet'
import {
  listDocuments,
  pendingItems,
  retryDocument,
  shortDay,
  uploadDocument,
  type DocumentStatus,
  type DocumentView,
} from '../../module/documents/api'

const kinds = ['All', 'school', 'bill', 'other', 'note']
const groups: { status: DocumentStatus; title: string }[] = [
  { status: 'needs_approval', title: 'Needs approval' },
  { status: 'processing', title: 'Reading' },
  { status: 'saved', title: 'Saved' },
  { status: 'failed', title: 'Failed' },
]
// Tile colors from Rukun.pen: one per category, red for a failed document.
const tones = { school: 'primary', bill: 'neutral', other: 'success', note: 'warning' } as const
const icons = {
  school: documentTextOutline,
  bill: receiptOutline,
  other: receiptOutline,
  note: createOutline,
}

type DocType = keyof typeof tones

const docType = (d: DocumentView) => (d.docType in tones ? (d.docType as DocType) : 'other')

function subtitle(d: DocumentView): string {
  if (d.status === 'failed') return 'Could not read file'

  if (d.status === 'processing') return `Reading · ${d.uploader}`

  const items = pendingItems(d).length

  if (d.status === 'needs_approval') return `${d.docType} · ${d.uploader} · ${items} items`

  return `${d.docType} · ${d.uploader} · ${shortDay(d.docDate ?? d.createdAt.slice(0, 10))}`
}

// T3 Documents: uploads and notes from the API, grouped by status.
export function DocumentsPage() {
  const router = useIonRouter()
  const online = useOnline()
  const [docs, setDocs] = useState<DocumentView[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [kind, setKind] = useState('All')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [attachOpen, setAttachOpen] = useState(false)
  const visible = useRef(false)

  async function load() {
    try {
      setDocs(await listDocuments())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  useIonViewWillEnter(() => {
    visible.current = true
    void load()
  })

  useIonViewWillLeave(() => {
    visible.current = false
  })

  // While something is being read, refresh so it moves to its group when done.
  const reading = docs?.some((d) => d.status === 'processing') ?? false

  useEffect(() => {
    if (!reading) return

    const timer = setInterval(() => {
      if (visible.current) void load()
    }, 3000)

    return () => clearInterval(timer)
  }, [reading])

  async function upload({ blob, name }: PickedPhoto) {
    try {
      await uploadDocument(blob, name)
    } finally {
      await load()
    }
  }

  async function retry(id: string) {
    await retryDocument(id).catch(() => undefined)
    await load()
  }

  const shown = (docs ?? []).filter((d) => kind === 'All' || d.docType === kind)

  function trailing(d: DocumentView) {
    if (d.status === 'processing') return <IonSpinner name="crescent" aria-label="Reading" />

    if (d.status === 'failed')
      return (
        <Button variant="text" onClick={() => void retry(d.id)}>
          Retry
        </Button>
      )

    return undefined
  }

  return (
    <IonPage>
      <ScreenHeader title="Documents" />
      <IonContent>
        {!online && <OfflineBanner />}
        <div className="page page--fab page--docs">
          <div className="filters">
            <FilterChip
              label="Type"
              value={kind}
              active={kind !== 'All'}
              onPress={() => setPickerOpen(true)}
            />
          </div>
          {docs === null && !failed && <SkeletonList rows={4} />}
          {failed && docs === null && (
            <EmptyState
              icon={documentTextOutline}
              title="Could not load documents"
              action={{ label: 'Try again', icon: refreshOutline, onPress: () => void load() }}
            />
          )}
          {docs !== null && shown.length === 0 && (
            <EmptyState
              icon={documentTextOutline}
              title="No documents yet"
              hint="Snap a school letter, bill or receipt."
              action={{ label: 'Add', icon: addOutline, onPress: () => setAttachOpen(true) }}
            />
          )}
          {groups.map((g) => {
            const rows = shown.filter((d) => d.status === g.status)

            if (rows.length === 0) return null

            return (
              <ListSection key={g.status} title={g.title}>
                {rows.map((d) => (
                  <ListGroup key={d.id}>
                    <ListRow
                      leading={
                        <IconTile
                          icon={icons[docType(d)]}
                          tone={d.status === 'failed' ? 'danger' : tones[docType(d)]}
                        />
                      }
                      title={d.title}
                      subtitle={subtitle(d)}
                      chevron={d.status !== 'failed'}
                      onPress={() => router.push(`/documents/${d.id}`)}
                      trailing={trailing(d)}
                    />
                  </ListGroup>
                ))}
              </ListSection>
            )
          })}
        </div>
        <Fab label="Add document" onPress={() => setAttachOpen(true)} />
      </IonContent>
      <BottomSheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="Type">
        {kinds.map((k) => (
          <SheetRow
            key={k}
            label={k}
            selected={k === kind}
            onPress={() => {
              setKind(k)
              setPickerOpen(false)
            }}
          />
        ))}
      </BottomSheet>
      <AttachSheet
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        onPick={(photo) => void upload(photo)}
      />
    </IonPage>
  )
}
