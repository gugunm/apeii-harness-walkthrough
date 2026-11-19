import { IonContent, IonModal } from '@ionic/react'
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  PickerField,
  ScreenHeader,
  SheetRow,
  TextField,
} from '@apeii/mobile-ui'
import { calendarOutline, chevronDownOutline } from 'ionicons/icons'
import { useState } from 'react'
import type { ProposalDraft } from '../../module/documents/sample'
import { sampleMembers } from '../../module/family/sample'

type ReviewProposalModalProps = {
  open: boolean
  items: ProposalDraft[]
  onClose: () => void
  onDone: () => void
}

// M1. Local only: Approve just closes the modal after a short wait. Records come with ticket 9.4.
export function ReviewProposalModal({ open, items, onClose, onDone }: ReviewProposalModalProps) {
  const [drafts, setDrafts] = useState(items)
  const [picking, setPicking] = useState<number | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)

  function edit(id: number, patch: Partial<ProposalDraft>) {
    setDrafts((all) => all.map((d) => (d.id === id ? { ...d, ...patch } : d)))
  }

  function missing(d: ProposalDraft) {
    return !d.title.trim() || !d.date.trim() || (d.kind === 'Task' && !d.amount.trim())
  }

  function approve() {
    if (busy) return

    setSubmitted(true)

    if (drafts.length === 0 || drafts.some(missing)) return

    setBusy(true)
    setTimeout(() => {
      setBusy(false)
      onDone()
    }, 800)
  }

  const required = (value: string) => (submitted && !value.trim() ? 'Please fill in' : undefined)

  return (
    <IonModal isOpen={open} onDidDismiss={onClose}>
      <ScreenHeader
        title="Review"
        centered
        start={
          <Button variant="text" onClick={onClose}>
            Cancel
          </Button>
        }
        end={
          <Button variant="text" loading={busy} onClick={approve}>
            Approve
          </Button>
        }
      />
      <IonContent>
        <div className="page">
          {drafts.map((d) => (
            <Card key={d.id}>
              <div className="proposal-card">
                <div className="proposal-card__head">
                  <Badge>{d.kind}</Badge>
                  <button
                    type="button"
                    className="proposal-card__remove rk-focusable rk-type-label"
                    onClick={() => setDrafts((all) => all.filter((x) => x.id !== d.id))}
                  >
                    Remove
                  </button>
                </div>
                <TextField
                  label="Title"
                  value={d.title}
                  onChange={(v) => edit(d.id, { title: v })}
                  error={required(d.title)}
                />
                <TextField
                  label={d.kind === 'Task' ? 'Due' : 'Date'}
                  trailingIcon={calendarOutline}
                  value={d.date}
                  onChange={(v) => edit(d.id, { date: v })}
                  error={required(d.date)}
                />
                {d.kind === 'Task' && (
                  <TextField
                    label="Amount (Rp)"
                    inputMode="numeric"
                    value={d.amount}
                    onChange={(v) => edit(d.id, { amount: v })}
                    error={required(d.amount)}
                  />
                )}
                <PickerField
                  label="Who"
                  value={d.who}
                  trailingIcon={chevronDownOutline}
                  onPress={() => setPicking(d.id)}
                />
              </div>
            </Card>
          ))}
          {drafts.length === 0 && <p className="rk-type-body">Nothing left to approve.</p>}
          <Button variant="tonal" fullWidth onClick={onClose}>
            Reject all
          </Button>
        </div>
      </IonContent>
      <BottomSheet open={picking !== null} onClose={() => setPicking(null)} title="Who">
        {sampleMembers.map((m) => (
          <SheetRow
            key={m.id}
            label={m.name}
            selected={m.name === drafts.find((d) => d.id === picking)?.who}
            onPress={() => {
              if (picking !== null) edit(picking, { who: m.name })

              setPicking(null)
            }}
          />
        ))}
      </BottomSheet>
    </IonModal>
  )
}
