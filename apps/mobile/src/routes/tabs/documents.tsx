import { IonContent, IonPage, IonSpinner, useIonRouter } from '@ionic/react'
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
} from '@apeii/mobile-ui'
import { addOutline, createOutline, documentTextOutline, receiptOutline } from 'ionicons/icons'
import { useState } from 'react'
import { useOnline } from '../../module/api/network'
import { sampleDocs, type Doc, type DocStatus } from '../../module/documents/sample'
import { AttachSheet } from '../../module/attach/attach-sheet'

const kinds = ['All', 'school', 'bill', 'other', 'note']
const groups: DocStatus[] = ['Needs approval', 'Reading', 'Saved', 'Failed']
// Tile colors from Rukun.pen: one per category, red for a failed document.
const tones = { school: 'primary', bill: 'neutral', other: 'success', note: 'warning' } as const
const icons = {
  school: documentTextOutline,
  bill: receiptOutline,
  other: receiptOutline,
  note: createOutline,
}

export function DocumentsPage() {
  const router = useIonRouter()
  const online = useOnline()
  const [kind, setKind] = useState('All')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [attachOpen, setAttachOpen] = useState(false)

  const shown = sampleDocs.filter((d) => kind === 'All' || d.kind === kind)

  function trailing(d: Doc) {
    if (d.status === 'Reading') return <IonSpinner name="crescent" aria-label="Reading" />

    if (d.status === 'Failed') return <Button variant="text">Retry</Button>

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
          {shown.length === 0 && (
            <EmptyState
              icon={documentTextOutline}
              title="No documents yet"
              hint="Snap a school letter, bill or receipt."
              action={{ label: 'Add', icon: addOutline, onPress: () => setAttachOpen(true) }}
            />
          )}
          {groups.map((g) => {
            const rows = shown.filter((d) => d.status === g)

            if (rows.length === 0) return null

            return (
              <ListSection key={g} title={g}>
                {rows.map((d) => (
                  <ListGroup key={d.id}>
                    <ListRow
                      leading={
                        <IconTile
                          icon={icons[d.kind]}
                          tone={d.status === 'Failed' ? 'danger' : tones[d.kind]}
                        />
                      }
                      title={d.title}
                      subtitle={
                        d.status === 'Failed'
                          ? 'Could not read file'
                          : `${d.kind} · ${d.who} · ${d.date}`
                      }
                      chevron={d.status !== 'Failed'}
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
      <AttachSheet open={attachOpen} onClose={() => setAttachOpen(false)} />
    </IonPage>
  )
}
