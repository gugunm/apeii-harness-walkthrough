import { IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/react'
import {
  Badge,
  Button,
  Card,
  DetailRow,
  EmptyState,
  ListGroup,
  ListRow,
  ListSection,
  ScreenHeader,
  type Tone,
} from '@apeii/mobile-ui'
import { lockClosedOutline, searchOutline } from 'ionicons/icons'
import { useParams } from 'react-router-dom'
import { sampleBills, sampleEvents, sampleTasks } from '../module/agenda/sample'
import { sampleDocs } from '../module/documents/sample'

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
      status: b.paid ? { label: 'Paid', tone: 'success' } : { label: b.soon, tone: 'warning' },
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
        <ScreenHeader title="Item" onBack={() => router.goBack()} />
        <IonContent>
          <EmptyState icon={searchOutline} title="This item is no longer available" />
        </IonContent>
      </IonPage>
    )
  }

  return (
    <IonPage>
      <ScreenHeader
        title={item.title}
        subtitle={item.summary}
        onBack={() => router.goBack()}
        end={
          item.private ? (
            <IonIcon icon={lockClosedOutline} aria-label="Private" style={{ marginRight: 16 }} />
          ) : undefined
        }
      />
      <IonContent>
        <div className="page">
          <Card>
            {item.fields.map(([label, value]) => (
              <DetailRow key={label} label={label}>
                {value}
              </DetailRow>
            ))}
            {item.status && (
              <DetailRow label="This month">
                <Badge tone={item.status.tone}>{item.status.label}</Badge>
              </DetailRow>
            )}
          </Card>
          {doc && (
            <ListGroup>
              <ListRow
                title={`From: ${doc.title}`}
                chevron
                onPress={() => router.push(`/documents/${doc.id}`)}
              />
            </ListGroup>
          )}
          <ListSection title="Reminders">
            {item.reminders.length === 0 && <p className="rk-type-body-sm">None scheduled.</p>}
            <ul className="reminders rk-type-body">
              {item.reminders.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </ListSection>
          {item.past && (
            <ListSection title="Past payments">
              <ul className="reminders rk-type-body">
                {item.past.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </ListSection>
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
