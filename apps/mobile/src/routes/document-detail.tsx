import { IonButton, IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/react'
import {
  Button,
  ConfirmSheet,
  EmptyState,
  IconTile,
  ListGroup,
  ListRow,
  ListSection,
  ScreenHeader,
  StepChecklist,
  type Step,
} from '@apeii/mobile-ui'
import { calendarOutline, checkboxOutline, documentTextOutline, trashOutline } from 'ionicons/icons'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { sampleDocs } from '../module/documents/sample'
import { ReviewProposalModal } from './review-proposal'

const processing: Step[] = [
  { label: 'Reading', status: 'current' },
  { label: 'Classifying', status: 'pending' },
  { label: 'Saving', status: 'pending' },
  { label: 'Finding items', status: 'pending' },
]
const failed: Step[] = [
  { label: 'Reading', status: 'done' },
  { label: 'Classifying', status: 'failed' },
  { label: 'Saving', status: 'pending' },
  { label: 'Finding items', status: 'pending' },
]

// D2. Sample data only. The signed-in user is assumed to be a parent.
export function DocumentDetailPage() {
  const { id } = useParams()
  const router = useIonRouter()
  const doc = sampleDocs.find((d) => d.id === Number(id))
  const [reviewOpen, setReviewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  if (!doc) {
    return (
      <IonPage>
        <ScreenHeader title="Document" onBack={() => router.goBack()} />
        <IonContent>
          <EmptyState icon={documentTextOutline} title="This document is no longer available" />
        </IonContent>
      </IonPage>
    )
  }

  return (
    <IonPage>
      <ScreenHeader
        title={doc.title}
        subtitle={`${doc.kind} · ${doc.who} · ${doc.date}`}
        onBack={() => router.goBack()}
        end={
          <IonButton aria-label="Delete document" onClick={() => setDeleteOpen(true)}>
            <IonIcon slot="icon-only" icon={trashOutline} />
          </IonButton>
        }
      />
      <IonContent>
        <div className="page">
          <div className="preview">
            <IconTile icon={documentTextOutline} size="lg" />
          </div>
          {doc.status === 'Reading' && <StepChecklist steps={processing} />}
          {doc.status === 'Failed' && <StepChecklist steps={failed} onRetry={() => {}} />}
          {doc.proposal && (
            <ListSection title={`Found ${doc.proposal.length} items`}>
              <ListGroup>
                {doc.proposal.map((p) => (
                  <ListRow
                    key={p.id}
                    leading={
                      <IconTile icon={p.kind === 'Event' ? calendarOutline : checkboxOutline} />
                    }
                    title={`${p.kind}: ${p.title}`}
                    subtitle={p.date}
                  />
                ))}
              </ListGroup>
            </ListSection>
          )}
          {doc.status === 'Needs approval' && (
            <Button fullWidth onClick={() => setReviewOpen(true)}>
              Review
            </Button>
          )}
          {doc.created && (
            <ListSection title="Created from this document">
              <ListGroup>
                {doc.created.map((c) => (
                  <ListRow key={c} title={c} />
                ))}
              </ListGroup>
            </ListSection>
          )}
          {doc.text && (
            <details className="read-text rk-type-body-sm">
              <summary>Read text</summary>
              <p lang="id">{doc.text}</p>
            </details>
          )}
        </div>
      </IonContent>
      {doc.proposal && (
        <ReviewProposalModal
          open={reviewOpen}
          items={doc.proposal}
          onClose={() => setReviewOpen(false)}
          onDone={() => {
            setReviewOpen(false)
            router.goBack()
          }}
        />
      )}
      <ConfirmSheet
        open={deleteOpen}
        title="Delete this document?"
        detail="Tasks made from it stay."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          setDeleteOpen(false)
          router.goBack()
        }}
        onCancel={() => setDeleteOpen(false)}
      />
    </IonPage>
  )
}
