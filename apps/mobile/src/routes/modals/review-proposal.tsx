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
  Toast,
} from '@apeii/mobile-ui'
import { chevronDownOutline } from 'ionicons/icons'
import { useEffect, useState } from 'react'
import { ApiError } from '../../module/api/client'
import {
  approveDocument,
  rejectDocument,
  type ApproveItem,
  type ProposalItem,
} from '../../module/documents/api'
import { listMembers, type Member } from '../../module/family/api'

export type ReviewOutcome = 'approved' | 'rejected' | 'handled'

type Draft = {
  key: number
  kind: ApproveItem['kind']
  title: string
  date: string
  amount: string
  assigneeId?: string
}

const kindLabel = { task: 'Task', bill: 'Bill', event: 'Event' } as const

/** Expenses were saved at upload; a task's day is its deadline, a bill's its due date. */
function toDrafts(items: ProposalItem[]): Draft[] {
  return items.flatMap((item, key) => {
    if (item.kind === 'expense') return []

    const date = item.kind === 'task' ? (item.deadline ?? item.date) : (item.date ?? item.deadline)

    return [
      {
        key,
        kind: item.kind,
        title: item.title.slice(0, 100),
        date: date ?? '',
        amount: item.amount ? String(item.amount) : '',
      },
    ]
  })
}

const rupiah = (value: string) => Number(value.replace(/\D/g, '')) || undefined

function toItem(d: Draft): ApproveItem {
  const item: ApproveItem = { kind: d.kind, title: d.title.trim() }

  if (d.date) item.date = d.date

  if (rupiah(d.amount)) item.amount = rupiah(d.amount)

  if (d.assigneeId) item.assigneeId = d.assigneeId

  return item
}

type ReviewProposalModalProps = {
  open: boolean
  documentId: string
  items: ProposalItem[]
  onClose: () => void
  onDone: (outcome: ReviewOutcome) => void
}

// M1. A parent edits the proposed items, then approves (records and reminders) or rejects all.
export function ReviewProposalModal({
  open,
  documentId,
  items,
  onClose,
  onDone,
}: ReviewProposalModalProps) {
  const [drafts, setDrafts] = useState(() => toDrafts(items))
  const [members, setMembers] = useState<Member[]>([])
  const [picking, setPicking] = useState<number | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) listMembers().then(setMembers, () => setMembers([]))
  }, [open])

  function edit(key: number, patch: Partial<Draft>) {
    setDrafts((all) => all.map((d) => (d.key === key ? { ...d, ...patch } : d)))
  }

  const needsDate = (d: Draft) => d.kind !== 'task'

  function missing(d: Draft) {
    return !d.title.trim() || (needsDate(d) && !d.date) || (d.kind === 'bill' && !rupiah(d.amount))
  }

  // Double taps are ignored while a request runs (S-32: no duplicates).
  async function run(action: () => Promise<unknown>, outcome: ReviewOutcome, failure: string) {
    if (busy) return

    setBusy(true)

    try {
      await action()
      onDone(outcome)
    } catch (err) {
      // Another parent already approved or rejected it.
      if (err instanceof ApiError && err.status === 409) onDone('handled')
      else setError(failure)
    } finally {
      setBusy(false)
    }
  }

  function approve() {
    setSubmitted(true)

    if (drafts.length === 0 || drafts.some(missing)) return

    void run(
      () => approveDocument(documentId, drafts.map(toItem)),
      'approved',
      'Could not approve. Try again.',
    )
  }

  const required = (value: string) => (submitted && !value.trim() ? 'Please fill in' : undefined)
  const nameOf = (id?: string) => members.find((m) => m.id === id)?.displayName ?? 'You'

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
            <Card key={d.key}>
              <div className="proposal-card">
                <div className="proposal-card__head">
                  <Badge>{kindLabel[d.kind]}</Badge>
                  <button
                    type="button"
                    className="proposal-card__remove rk-focusable rk-type-label"
                    onClick={() => setDrafts((all) => all.filter((x) => x.key !== d.key))}
                  >
                    Remove
                  </button>
                </div>
                <TextField
                  label="Title"
                  value={d.title}
                  onChange={(v) => edit(d.key, { title: v })}
                  error={required(d.title)}
                />
                <TextField
                  label={d.kind === 'event' ? 'Date' : 'Due'}
                  type="date"
                  value={d.date}
                  onChange={(v) => edit(d.key, { date: v })}
                  error={needsDate(d) ? required(d.date) : undefined}
                />
                {d.kind !== 'event' && (
                  <TextField
                    label="Amount (Rp)"
                    inputMode="numeric"
                    value={d.amount}
                    onChange={(v) => edit(d.key, { amount: v })}
                    error={d.kind === 'bill' ? required(d.amount) : undefined}
                  />
                )}
                {d.kind !== 'bill' && (
                  <PickerField
                    label="Who"
                    value={nameOf(d.assigneeId)}
                    trailingIcon={chevronDownOutline}
                    onPress={() => setPicking(d.key)}
                  />
                )}
              </div>
            </Card>
          ))}
          {drafts.length === 0 && (
            <p className="rk-type-body">Nothing left to approve. Use Reject all instead.</p>
          )}
          <Button
            variant="tonal"
            fullWidth
            disabled={busy}
            onClick={() =>
              void run(() => rejectDocument(documentId), 'rejected', 'Could not reject. Try again.')
            }
          >
            Reject all
          </Button>
        </div>
      </IonContent>
      <BottomSheet open={picking !== null} onClose={() => setPicking(null)} title="Who">
        <SheetRow
          label="You"
          selected={!drafts.find((d) => d.key === picking)?.assigneeId}
          onPress={() => {
            if (picking !== null) edit(picking, { assigneeId: undefined })

            setPicking(null)
          }}
        />
        {members.map((m) => (
          <SheetRow
            key={m.id}
            label={m.displayName}
            selected={m.id === drafts.find((d) => d.key === picking)?.assigneeId}
            onPress={() => {
              if (picking !== null) edit(picking, { assigneeId: m.id })

              setPicking(null)
            }}
          />
        ))}
      </BottomSheet>
      <Toast open={error !== ''} message={error} onDismiss={() => setError('')} />
    </IonModal>
  )
}
