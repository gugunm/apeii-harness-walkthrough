import { IonContent, IonIcon, IonPage, useIonRouter, useIonViewWillEnter } from '@ionic/react'
import {
  Badge,
  BottomSheet,
  EmptyState,
  FilterChip,
  ListGroup,
  ListRow,
  ListSection,
  OfflineBanner,
  ScreenHeader,
  Segment,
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
  receiptOutline,
  repeatOutline,
  checkboxOutline,
} from 'ionicons/icons'
import { useState } from 'react'
import { useOnline } from '../../module/api/network'
import { sampleMembers } from '../../module/family/sample'
import { sampleTasks, type Group } from '../../module/agenda/sample'
import { getEvents, timeLabel, type CalendarEvent } from '../../module/event/api'
import {
  dueLabel,
  formatDay,
  formatRupiah,
  getBills,
  payBill,
  type Bill,
} from '../../module/bill/api'

type Part = 'tasks' | 'bills' | 'events'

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
}

export function AgendaPage() {
  const router = useIonRouter()
  const online = useOnline()
  const people = ['All', ...sampleMembers.map((m) => m.name)]
  const [part, setPart] = useState<Part>('tasks')
  const [tasks, setTasks] = useState(sampleTasks)
  const [bills, setBills] = useState<Bill[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [who, setWho] = useState('All')
  const [status, setStatus] = useState('Open')
  const [picker, setPicker] = useState<'who' | 'status' | null>(null)
  const [undoId, setUndoId] = useState<number | null>(null)

  const shown = tasks.filter(
    (t) => (who === 'All' || t.who === who) && t.done === (status === 'Done'),
  )
  const counts = { tasks: shown.length, bills: bills.length, events: events.length }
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

  useIonViewWillEnter(() => {
    loadBills()
    loadEvents()
  })

  function markPaid(id: string) {
    payBill(id).then(loadBills, loadBills)
  }

  function setDone(id: number, done: boolean) {
    setTasks((all) => all.map((t) => (t.id === id ? { ...t, done } : t)))
    setUndoId(done ? id : null)
  }

  return (
    <IonPage>
      <ScreenHeader title="Agenda" />
      <IonContent>
        {!online && <OfflineBanner />}
        <div className="page page--agenda">
          <div className="controls">
            <Segment
              label="Agenda sections"
              value={part}
              onChange={setPart}
              items={[
                { value: 'tasks', label: 'Tasks' },
                { value: 'bills', label: 'Bills' },
                { value: 'events', label: 'Events' },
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
            groups.map((g) => {
              const rows = shown.filter((t) => t.group === g)

              if (rows.length === 0) return null

              return (
                <ListSection key={g} title={g}>
                  <ListGroup flat>
                    {rows.map((t) => (
                      <ListRow
                        key={t.id}
                        leading={
                          <TaskCheck
                            checked={t.done}
                            onChange={(c) => setDone(t.id, c)}
                            label={t.title}
                          />
                        }
                        title={t.title}
                        titleIcons={
                          <>
                            {t.repeat && <IonIcon icon={repeatOutline} aria-label="Repeats" />}
                            {t.private && <IonIcon icon={lockClosedOutline} aria-label="Private" />}
                          </>
                        }
                        subtitle={`${t.who} · ${t.due}`}
                        onPress={() => router.push(`/agenda/task/${t.id}`)}
                        trailing={
                          <>
                            {g === 'Overdue' && <Badge tone="danger">Overdue</Badge>}
                            {t.amount && (
                              <span className="rk-type-label">{t.amount.replace('.000', 'k')}</span>
                            )}
                          </>
                        }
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
        </div>
      </IonContent>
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
        onAction={() => undoId !== null && setDone(undoId, false)}
        onDismiss={() => setUndoId(null)}
      />
    </IonPage>
  )
}
