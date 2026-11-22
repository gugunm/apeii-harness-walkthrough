import { IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/react'
import {
  Badge,
  Button,
  Card,
  ConfirmSheet,
  DetailRow,
  EmptyState,
  DetailHeader,
  type Tone,
} from '@apeii/mobile-ui'
import {
  checkmarkCircleOutline,
  chevronForwardOutline,
  lockClosedOutline,
  notificationsOutline,
  searchOutline,
} from 'ionicons/icons'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { completeTask, getTasks, repeatLabel, type Task } from '../../module/task/api'
import { deleteEvent, getEvents, timeLabel, type CalendarEvent } from '../../module/event/api'
import { getReminders } from '../../module/reminder/api'
import { useOnline } from '../../module/api/network'
import {
  dueLabel,
  formatDay,
  formatRupiah,
  getBills,
  payBill,
  type Bill,
} from '../../module/bill/api'
import { sampleDocs } from '../../module/documents/sample'

type View = {
  title: string
  private?: boolean
  summary: string
  fields: [string, string][]
  sourceDoc?: number
  status?: { label: string; tone: Tone }
  reminders: string[]
  past?: string[]
  action?: string
}

function billView(b: Bill): View {
  const due = dueLabel(b)

  return {
    title: `${b.name} bill`,
    summary: `${formatRupiah(b.amount)} · ${b.repeat}`,
    fields: [['Due', formatDay(b.dueDate)]],
    status: b.paid
      ? { label: 'Paid', tone: 'success' }
      : { label: due.text, tone: due.overdue ? 'danger' : 'warning' },
    reminders: [],
    action: b.paid ? undefined : 'Mark as paid',
  }
}

function taskView(t: Task): View {
  const fields: [string, string][] = [['Assignee', t.assignee ?? 'Unassigned']]
  const repeats = repeatLabel(t)

  if (repeats) fields.push(['Repeats', repeats])

  return {
    title: t.title,
    private: t.visibility === 'private',
    summary: t.dueDate ? `due ${formatDay(t.dueDate)}` : 'No due date',
    fields,
    status: t.status === 'done' ? { label: 'Done', tone: 'success' } : undefined,
    reminders: [],
    action: t.status === 'open' ? 'Complete' : undefined,
  }
}

function eventView(e: CalendarEvent): View {
  const fields: [string, string][] = [['When', `${formatDay(e.date)} · ${timeLabel(e, formatDay)}`]]

  if (e.location) fields.push(['Where', e.location])

  if (e.attendee) fields.push(['Attendee', e.attendee])

  return { title: e.title, summary: formatDay(e.date), fields, reminders: [] }
}

// D1. Bills, events and tasks come from the API.
export function ItemDetailPage() {
  const { kind, id } = useParams()
  const router = useIonRouter()
  const online = useOnline()
  const [bill, setBill] = useState<Bill | null | undefined>(undefined)
  const [event, setEvent] = useState<CalendarEvent | null | undefined>(undefined)
  const [task, setTask] = useState<Task | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [reminders, setReminders] = useState<string[]>([])
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)

  useEffect(() => {
    if (kind !== 'bill') return

    getBills()
      .then((all) => setBill(all.find((b) => b.id === id) ?? null))
      .catch(() => setBill(null))
  }, [kind, id])

  useEffect(() => {
    if (kind !== 'event') return

    getEvents()
      .then((all) => setEvent(all.find((e) => e.id === id) ?? null))
      .catch(() => setEvent(null))
  }, [kind, id])

  useEffect(() => {
    if (kind !== 'task') return

    // Open tasks first; a task already done is found in the done list.
    getTasks('open')
      .then(
        async (open) =>
          open.find((t) => t.id === id) ?? (await getTasks('done')).find((t) => t.id === id),
      )
      .then((found) => setTask(found ?? null))
      .catch(() => setTask(null))
  }, [kind, id])

  useEffect(() => {
    getReminders()
      .then((all) =>
        setReminders(
          all
            .filter((r) => r.source === kind && r.sourceId === id)
            .map((r) => `${formatDay(r.date)} ${r.time}`),
        ),
      )
      .catch(() => undefined)
  }, [kind, id])

  function finishTask() {
    if (!id) return

    setBusy(true)
    completeTask(id).then(
      () => router.goBack(),
      () => setBusy(false),
    )
  }

  function removeEvent() {
    if (!id) return

    setDeleting(false)
    setBusy(true)
    deleteEvent(id).then(
      () => router.goBack(),
      () => {
        setBusy(false)
        setDeleteFailed(true)
      },
    )
  }

  function markPaid() {
    if (!id) return

    setBusy(true)
    payBill(id).then(
      () => router.goBack(),
      () => setBusy(false),
    )
  }

  const isBill = kind === 'bill'
  const isEvent = kind === 'event'
  const isTask = kind === 'task'
  let item: View | undefined

  if (isBill && bill) item = billView(bill)
  else if (isEvent && event) item = eventView(event)
  else if (isTask && task) item = taskView(task)

  if (item) item = { ...item, reminders }

  const doc = sampleDocs.find((d) => d.id === item?.sourceDoc)

  if ((isBill && bill === undefined) || (isEvent && event === undefined)) return null

  if (isTask && task === undefined) return null

  if (!item) {
    return (
      <IonPage>
        <DetailHeader title="Item" onBack={() => router.goBack()} />
        <IonContent>
          <EmptyState icon={searchOutline} title="This item is no longer available" />
        </IonContent>
      </IonPage>
    )
  }

  return (
    <IonPage>
      <DetailHeader
        title={item.title}
        subtitle={item.summary}
        titleIcon={item.private ? { icon: lockClosedOutline, label: 'Private' } : undefined}
        onBack={() => router.goBack()}
      />
      <IonContent>
        <div className="page page--flush">
          <Card>
            {item.fields.map(([label, value]) => (
              <DetailRow key={label} label={label}>
                {value}
              </DetailRow>
            ))}
            {doc && (
              <DetailRow label="From">
                <button
                  type="button"
                  className="detail-link rk-focusable"
                  onClick={() => router.push(`/documents/${doc.id}`)}
                >
                  {doc.title}
                  <IonIcon icon={chevronForwardOutline} aria-hidden="true" />
                </button>
              </DetailRow>
            )}
          </Card>
          {item.status && (
            <Card>
              <div className="card-row">
                <span className="rk-type-label">This month</span>
                <Badge tone={item.status.tone}>{item.status.label}</Badge>
              </div>
            </Card>
          )}
          <Card>
            <div className="note-list">
              <h2 className="note-list__title">Reminders</h2>
              {item.reminders.length === 0 && <p className="rk-type-body-sm">None scheduled.</p>}
              {item.reminders.map((r) => (
                <p key={r} className="note-list__row rk-type-body">
                  <IonIcon icon={notificationsOutline} aria-hidden="true" />
                  {r.replace(/ (\d\d:\d\d)$/, ' · $1')}
                </p>
              ))}
            </div>
          </Card>
          {item.past && (
            <Card>
              <div className="note-list">
                <h2 className="note-list__title">Past payments</h2>
                {item.past.map((p) => (
                  <p key={p} className="note-list__row rk-type-body">
                    <IonIcon icon={checkmarkCircleOutline} aria-hidden="true" />
                    {p}
                  </p>
                ))}
              </div>
            </Card>
          )}
          {item.action && (
            <Button fullWidth disabled={busy || !online} onClick={isBill ? markPaid : finishTask}>
              {item.action}
            </Button>
          )}
          {isEvent && (
            <Button
              fullWidth
              variant="danger"
              disabled={busy || !online}
              onClick={() => setDeleting(true)}
            >
              Delete event
            </Button>
          )}
          {deleteFailed && (
            <p className="rk-type-body-sm" role="alert">
              Only the creator or a parent can delete this event.
            </p>
          )}
        </div>
      </IonContent>
      <ConfirmSheet
        open={deleting}
        title="Delete this event?"
        detail="Its reminders are deleted too. This cannot be undone."
        confirmLabel="Delete"
        destructive
        disabled={!online}
        onConfirm={removeEvent}
        onCancel={() => setDeleting(false)}
      />
    </IonPage>
  )
}
