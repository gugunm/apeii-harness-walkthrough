import { IonButton, IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/react'
import {
  Button,
  ConfirmSheet,
  EmptyState,
  IconTile,
  ListGroup,
  ListRow,
  ListSection,
  DetailHeader,
  StepChecklist,
  type Step,
} from '@apeii/mobile-ui'
import {
  calendarOutline,
  checkboxOutline,
  chevronDownOutline,
  documentTextOutline,
  imageOutline,
  trashOutline,
} from 'ionicons/icons'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { sampleDocs } from '../../module/documents/sample'
import { ReviewProposalModal } from '../modals/review-proposal'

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

const fileName = (title: string) => `${title.toLowerCase().replaceAll(' ', '-')}.jpg`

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
        <DetailHeader title="Document" onBack={() => router.goBack()} />
        <IonContent>
          <EmptyState icon={documentTextOutline} title="This document is no longer available" />
        </IonContent>
      </IonPage>
    )
  }

  return (
    <IonPage>
      <DetailHeader
        title={doc.title}
        subtitle={`${doc.kind} · ${doc.who} · ${doc.date}`}
        subtitleTone="muted"
        onBack={() => router.goBack()}
        end={
          <IonButton aria-label="Delete document" onClick={() => setDeleteOpen(true)}>
            <IonIcon slot="icon-only" icon={trashOutline} />
          </IonButton>
        }
      />
      <IonContent>
        <div className="page page--flush">
          {doc.kind !== 'note' && (
            <div className="preview">
              <IonIcon icon={imageOutline} aria-hidden="true" />
              <span className="rk-type-caption">{fileName(doc.title)}</span>
            </div>
          )}
          {doc.status === 'Reading' && <StepChecklist steps={processing} />}
          {doc.status === 'Failed' && <StepChecklist steps={failed} onRetry={() => {}} />}
          {doc.proposal && (
            <ListSection title={`Found ${doc.proposal.length} items`}>
              <div className="found">
                {doc.proposal.map((p) => (
                  <div key={p.id} className="found__item">
                    <IconTile icon={p.kind === 'Event' ? calendarOutline : checkboxOutline} />
                    <div>
                      <span className="rk-type-caption found__kind">{p.kind}</span>
                      <span className="rk-type-body found__text">{`${p.title}, ${p.date}`}</span>
                    </div>
                  </div>
                ))}
              </div>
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
              <summary>
                Read text
                <IonIcon icon={chevronDownOutline} aria-hidden="true" />
              </summary>
              <p lang="id">{doc.text}</p>
            </details>
          )}
        </div>
      </IonContent>
      {doc.proposal && (
        <ReviewProposalModal
          open={reviewOpen}
          documentId={String(doc.id)}
          items={doc.proposal.map((d) => ({
            kind: d.kind === 'Event' ? 'event' : 'task',
            title: d.title,
            amount: Number(d.amount.replace(/\D/g, '')) || null,
          }))}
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
