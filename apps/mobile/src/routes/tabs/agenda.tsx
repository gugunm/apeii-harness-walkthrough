import {
  IonContent,
  IonIcon,
  IonPage,
  useIonRouter,
  useIonViewWillEnter,
  useIonViewWillLeave,
} from '@ionic/react'
import {
  Badge,
  BottomSheet,
  ConfirmSheet,
  EmptyState,
  FilterChip,
  ListGroup,
  ListRow,
  ListSection,
  OfflineBanner,
  ScreenHeader,
  SectionTabs,
  SheetRow,
  SwipeRow,
  TaskCheck,
  Toast,
  IconTile,
} from '@apeii/mobile-ui'
import {
  calendarOutline,
  checkmarkCircleOutline,
  chatbubbleOutline,
  lockClosedOutline,
  notificationsOutline,
  receiptOutline,
  repeatOutline,
  checkboxOutline,
  trashOutline,
} from 'ionicons/icons'
import { useEffect, useRef, useState } from 'react'
import { useOnline } from '../../module/api/network'
import { listMembers } from '../../module/family/api'
import { completeTask, getTasks, groupOf, type Group, type Task } from '../../module/task/api'
import { deleteReminder, getReminders, type Reminder } from '../../module/reminder/api'
import { getEvents, timeLabel, type CalendarEvent } from '../../module/event/api'
import {
  dueLabel,
  formatDay,
  formatRupiah,
  getBills,
  payBill,
  type Bill,
} from '../../module/bill/api'

type Part = 'tasks' | 'bills' | 'events' | 'reminders'

const groups: Group[] = ['Overdue', 'Today', 'Later']
const statuses = ['Open', 'Done']

const empty = {
  tasks: {
    icon: checkboxOutline,
    title: 'No open tasks',
    hint: "Ask in Chat: 'remind Dika to take out the trash every Monday'",
  },
  bills: {
    icon: receiptOutline,
    title: 'No bills',
    hint: "Ask in Chat: 'internet bill Rp350.000 due the 31st monthly'",
  },
  events: {
    icon: calendarOutline,
    title: 'No upcoming events',
    hint: "Ask in Chat: 'school trip for Dika on 5 Dec'",
  },
  reminders: {
    icon: notificationsOutline,
    title: 'No upcoming reminders',
    hint: "Ask in Chat: 'remind me to call the dentist tomorrow at 10'",
  },
}

export function AgendaPage() {
  const router = useIonRouter()
  const online = useOnline()
  const [people, setPeople] = useState(['All'])
  const [part, setPart] = useState<Part>('tasks')
  const [tasks, setTasks] = useState<Task[]>([])
  // Ticked tasks stay hidden while the Undo toast is up; the API call is made when it closes.
  const [ticked, setTicked] = useState<string[]>([])
  const pending = useRef<string | null>(null)
  const [bills, setBills] = useState<Bill[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [removing, setRemoving] = useState<Reminder | null>(null)
  const [who, setWho] = useState('All')
  const [status, setStatus] = useState('Open')
  const [picker, setPicker] = useState<'who' | 'status' | null>(null)
  const [undoId, setUndoId] = useState<string | null>(null)

  const shown = tasks.filter((t) => (who === 'All' || t.assignee === who) && !ticked.includes(t.id))
  const counts = {
    tasks: shown.length,
    bills: bills.length,
    events: events.length,
    reminders: reminders.length,
  }
  const goChat = {
    label: 'Go to Chat',
    icon: chatbubbleOutline,
    onPress: () => router.push('/chat'),
  }

  function loadBills() {
    getBills()
      .then(setBills)
      .catch(() => undefined)
  }

  function loadEvents() {
    getEvents()
      .then(setEvents)
      .catch(() => undefined)
  }

  function loadReminders() {
    getReminders()
      .then(setReminders)
      .catch(() => undefined)
  }

  function loadTasks() {
    getTasks(status === 'Done' ? 'done' : 'open')
      .then((rows) => {
        setTasks(rows)
        setTicked([])
      })
      .catch(() => undefined)
  }

  useIonViewWillEnter(() => {
    loadBills()
    loadEvents()
    loadReminders()
    loadTasks()
    listMembers()
      .then((rows) => setPeople(['All', ...rows.map((m) => m.displayName)]))
      .catch(() => undefined)
  })

  useEffect(loadTasks, [status])

  // Sends the pending completion now (Undo window over, another tick, or leaving the screen).
  function commitPending() {
    const id = pending.current

    pending.current = null
    setUndoId(null)

    if (id) completeTask(id).then(loadTasks, loadTasks)
  }

  useIonViewWillLeave(commitPending)

  function confirmRemove() {
    const target = removing

    setRemoving(null)

    if (target) deleteReminder(target.id).then(loadReminders, loadReminders)
  }

  function markPaid(id: string) {
    payBill(id).then(loadBills, loadBills)
  }

  function tick(id: string) {
    if (!online || status === 'Done') return

    commitPending()
    pending.current = id
    setTicked((all) => [...all, id])
    setUndoId(id)
  }

  function undo() {
    const id = pending.current

    pending.current = null
    setUndoId(null)
    setTicked((all) => all.filter((x) => x !== id))
  }

  return (
    <IonPage>
      <ScreenHeader title="Agenda" />
      <IonContent>
        {!online && <OfflineBanner />}
        <div className="page page--agenda">
          <div className="controls">
            <SectionTabs
              label="Agenda sections"
              value={part}
              onChange={setPart}
              items={[
                { value: 'tasks', label: 'Tasks', count: counts.tasks },
                { value: 'bills', label: 'Bills', count: counts.bills },
                { value: 'events', label: 'Events', count: counts.events },
                { value: 'reminders', label: 'Reminders', count: counts.reminders },
              ]}
            />
            {part === 'tasks' && (
              <div className="filters">
                <FilterChip
                  label="Assignee"
                  value={who}
                  active={who !== 'All'}
                  onPress={() => setPicker('who')}
                />
                <FilterChip
                  label="Status"
                  value={status}
                  active={status !== 'Open'}
                  onPress={() => setPicker('status')}
                />
              </div>
            )}
          </div>
          {counts[part] === 0 && <EmptyState {...empty[part]} action={goChat} />}
          {part === 'tasks' &&
            (status === 'Done' ? ['Done'] : groups).map((g) => {
              const rows = shown.filter((t) => status === 'Done' || groupOf(t) === g)

              if (rows.length === 0) return null

              return (
                <ListSection key={g} title={g}>
                  <ListGroup flat>
                    {rows.map((t) => (
                      <ListRow
                        key={t.id}
                        leading={
                          <TaskCheck
                            checked={t.status === 'done'}
                            onChange={() => tick(t.id)}
                            label={t.title}
                          />
                        }
                        title={t.title}
                        titleIcons={
                          <>
                            {t.repeat !== 'none' && (
                              <IonIcon icon={repeatOutline} aria-label="Repeats" />
                            )}
                            {t.visibility === 'private' && (
                              <IonIcon icon={lockClosedOutline} aria-label="Private" />
                            )}
                          </>
                        }
                        subtitle={[
                          t.assignee ?? 'Unassigned',
                          t.dueDate ? formatDay(t.dueDate) : 'No date',
                        ].join(' · ')}
                        onPress={() => router.push(`/agenda/task/${t.id}`)}
                        trailing={g === 'Overdue' && <Badge tone="danger">Overdue</Badge>}
                      />
                    ))}
                  </ListGroup>
                </ListSection>
              )
            })}
          {part === 'bills' && bills.length > 0 && (
            <ListGroup>
              {bills.map((b) => {
                const due = dueLabel(b)
                const row = (
                  <ListRow
                    key={b.id}
                    leading={<IconTile icon={receiptOutline} />}
                    title={b.name}
                    subtitle={`${b.repeat === 'monthly' ? 'Monthly' : 'Once'} · ${formatDay(b.dueDate)}`}
                    onPress={() => router.push(`/agenda/bill/${b.id}`)}
                    trailing={
                      <div className="row-end">
                        <span className="rk-type-amount">{formatRupiah(b.amount)}</span>
                        {b.paid && (
                          <Badge tone="success" icon={checkmarkCircleOutline}>
                            Paid
                          </Badge>
                        )}
                        {!b.paid && (
                          <Badge tone={due.overdue ? 'danger' : 'warning'}>{due.text}</Badge>
                        )}
                      </div>
                    }
                  />
                )

                if (b.paid || !online) return row

                return (
                  <SwipeRow
                    key={b.id}
                    actions={[
                      {
                        label: 'Mark paid',
                        icon: checkmarkCircleOutline,
                        tone: 'success',
                        onPress: () => markPaid(b.id),
                      },
                    ]}
                  >
                    {row}
                  </SwipeRow>
                )
              })}
            </ListGroup>
          )}
          {part === 'events' && (
            <ListGroup>
              {events.map((e) => (
                <ListRow
                  key={e.id}
                  leading={<IconTile icon={calendarOutline} />}
                  title={e.title}
                  subtitle={[formatDay(e.date), timeLabel(e, formatDay), e.attendee]
                    .filter(Boolean)
                    .join(' · ')}
                  chevron
                  onPress={() => router.push(`/agenda/event/${e.id}`)}
                />
              ))}
            </ListGroup>
          )}
          {part === 'reminders' && reminders.length > 0 && (
            <ListGroup>
              {reminders.map((r) => {
                const row = (
                  <ListRow
                    key={r.id}
                    leading={<IconTile icon={notificationsOutline} />}
                    title={r.text}
                    subtitle={[formatDay(r.date), r.time, r.recipients.join(', ')].join(' · ')}
                    chevron={r.source !== null}
                    onPress={
                      r.source ? () => router.push(`/agenda/${r.source}/${r.sourceId}`) : undefined
                    }
                  />
                )

                if (r.source || !online) return row

                return (
                  <SwipeRow
                    key={r.id}
                    actions={[
                      {
                        label: 'Delete',
                        icon: trashOutline,
                        tone: 'danger',
                        onPress: () => setRemoving(r),
                      },
                    ]}
                  >
                    {row}
                  </SwipeRow>
                )
              })}
            </ListGroup>
          )}
        </div>
      </IonContent>
      <ConfirmSheet
        open={removing !== null}
        title="Delete this reminder?"
        detail={removing ? `"${removing.text}" will not be sent.` : undefined}
        confirmLabel="Delete"
        destructive
        disabled={!online}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
      <BottomSheet
        open={picker !== null}
        onClose={() => setPicker(null)}
        title={picker === 'who' ? 'Assignee' : 'Status'}
      >
        {(picker === 'who' ? people : statuses).map((o) => (
          <SheetRow
            key={o}
            label={o}
            selected={o === (picker === 'who' ? who : status)}
            onPress={() => {
              if (picker === 'who') setWho(o)
              else setStatus(o)

              setPicker(null)
            }}
          />
        ))}
      </BottomSheet>
      <Toast
        open={undoId !== null}
        message="Task completed"
        actionLabel="Undo"
        onAction={undo}
        onDismiss={commitPending}
      />
    </IonPage>
  )
}
