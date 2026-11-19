import { IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/react'
import {
  Badge,
  Button,
  Card,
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
import { useParams } from 'react-router-dom'
import { sampleBills, sampleEvents, sampleTasks } from '../../module/agenda/sample'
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

function viewOf(kind: string | undefined, id: number): View | undefined {
  if (kind === 'task') {
    const t = sampleTasks.find((x) => x.id === id)

    if (!t) return undefined

    return {
      title: t.title,
      private: t.private,
      summary: [t.amount, t.repeat, `due ${t.due}`].filter(Boolean).join(' · '),
      fields: [['Assignee', t.who]],
      sourceDoc: t.sourceDoc,
      reminders: t.reminders,
      action: t.done ? undefined : 'Complete',
    }
  }

  if (kind === 'bill') {
    const b = sampleBills.find((x) => x.id === id)

    if (!b) return undefined

    return {
      title: `${b.title} bill`,
      summary: `${b.amount} · ${b.repeat}`,
      fields: [
        ['Payer', b.payer],
        ['Category', b.category],
      ],
      sourceDoc: b.sourceDoc,
      status: b.paid
        ? { label: 'Paid', tone: 'success' }
        : {
            label: b.soon === 'Overdue' ? 'Overdue' : 'Unpaid',
            tone: b.soon === 'Overdue' ? 'danger' : 'warning',
          },
      reminders: b.reminders,
      past: b.past,
      action: b.paid ? undefined : 'Mark as paid',
    }
  }

  const e = sampleEvents.find((x) => x.id === id)

  if (!e) return undefined

  return {
    title: e.title,
    summary: `${e.date} · ${e.time}`,
    fields: [['Attendee', e.who]],
    reminders: e.reminders,
  }
}

// D1. Sample data only: the main action goes back without changing the T2 list yet.
export function ItemDetailPage() {
  const { kind, id } = useParams()
  const router = useIonRouter()
  const item = viewOf(kind, Number(id))
  const doc = sampleDocs.find((d) => d.id === item?.sourceDoc)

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
            <Button fullWidth onClick={() => router.goBack()}>
              {item.action}
            </Button>
          )}
        </div>
      </IonContent>
    </IonPage>
  )
}
