import {
  IonButton,
  IonContent,
  IonIcon,
  IonPage,
  useIonRouter,
  useIonViewWillEnter,
} from '@ionic/react'
import {
  Button,
  ConfirmSheet,
  DetailHeader,
  EmptyState,
  IconTile,
  ListGroup,
  ListRow,
  ListSection,
  SkeletonList,
  StepChecklist,
  Toast,
  type Step,
} from '@apeii/mobile-ui'
import {
  calendarOutline,
  checkboxOutline,
  chevronDownOutline,
  documentTextOutline,
  imageOutline,
  receiptOutline,
  trashOutline,
} from 'ionicons/icons'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ApiError } from '../../module/api/client'
import {
  deleteDocument,
  documentPhotoUrl,
  getDocumentDetail,
  pendingItems,
  retryDocument,
  shortDay,
  type DocumentDetail,
} from '../../module/documents/api'
import { getMyFamily } from '../../module/family/api'
import { ReviewProposalModal } from '../modals/review-proposal'

const stepOrder = ['read', 'classify', 'embed', 'extract']
const stepLabels = ['Reading', 'Classifying', 'Saving', 'Finding items']
const kindIcons = {
  task: checkboxOutline,
  event: calendarOutline,
  bill: receiptOutline,
  expense: receiptOutline,
}
const kindLabels = { task: 'Task', event: 'Event', bill: 'Bill', expense: 'Expense' }

/** Processing shows the first step as current (the server does not report the live step). */
function stepsOf(doc: DocumentDetail): Step[] {
  const failedAt = doc.status === 'failed' ? stepOrder.indexOf(doc.failedStep ?? 'read') : -1

  return stepLabels.map((label, i) => {
    if (doc.status === 'processing') return { label, status: i === 0 ? 'current' : 'pending' }

    if (i < failedAt) return { label, status: 'done' }

    return { label, status: i === failedAt ? 'failed' : 'pending' }
  })
}

// D2 Document detail: the photo or note, the proposal, records made from it and the read text.
export function DocumentDetailPage() {
  const { id = '' } = useParams()
  const router = useIonRouter()
  const [doc, setDoc] = useState<DocumentDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [isParent, setIsParent] = useState(false)
  const [photo, setPhoto] = useState<string | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [toast, setToast] = useState('')

  async function load() {
    try {
      setDoc(await getDocumentDetail(id))
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) setMissing(true)
      else setToast('Could not load this document.')
    }
  }

  useIonViewWillEnter(() => {
    void load()
    getMyFamily().then(
      (family) => setIsParent(family?.role === 'parent'),
      () => setIsParent(false),
    )
  })

  const hasFile = doc?.hasFile ?? false

  useEffect(() => {
    if (!hasFile) return

    let url: string | null = null

    documentPhotoUrl(id).then(
      (objectUrl) => {
        url = objectUrl
        setPhoto(objectUrl)
      },
      () => setPhoto(null),
    )

    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, hasFile])

  // Refresh while the steps run.
  const processing = doc?.status === 'processing'

  useEffect(() => {
    if (!processing) return

    const timer = setInterval(() => void load(), 3000)

    return () => clearInterval(timer)
    // load reads only the route id, which is fixed for this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processing])

  async function remove() {
    setDeleteOpen(false)

    try {
      await deleteDocument(id)
      router.goBack()
    } catch {
      setToast('Could not delete. Try again.')
    }
  }

  async function retry() {
    await retryDocument(id).catch(() => setToast('Could not retry. Try again.'))
    await load()
  }

  if (missing) {
    return (
      <IonPage>
        <DetailHeader title="Document" onBack={() => router.goBack()} />
        <IonContent>
          <EmptyState icon={documentTextOutline} title="This document is no longer available" />
        </IonContent>
      </IonPage>
    )
  }

  const items = doc ? pendingItems(doc) : []
  const day = doc ? shortDay(doc.docDate ?? doc.createdAt.slice(0, 10)) : ''

  return (
    <IonPage>
      <DetailHeader
        title={doc?.title ?? 'Document'}
        subtitle={doc ? `${doc.docType} · ${doc.uploader} · ${day}` : undefined}
        subtitleTone="muted"
        onBack={() => router.goBack()}
        end={
          isParent && doc ? (
            <IonButton aria-label="Delete document" onClick={() => setDeleteOpen(true)}>
              <IonIcon slot="icon-only" icon={trashOutline} />
            </IonButton>
          ) : undefined
        }
      />
      <IonContent>
        {!doc && <SkeletonList rows={3} />}
        {doc && (
          <div className="page page--flush">
            {doc.hasFile && (
              <div className="preview">
                {photo ? (
                  <img src={photo} alt={doc.title} />
                ) : (
                  <IonIcon icon={imageOutline} aria-hidden="true" />
                )}
              </div>
            )}
            {!doc.hasFile && doc.text && <p className="rk-type-body">{doc.text}</p>}
            {(doc.status === 'processing' || doc.status === 'failed') && (
              <StepChecklist
                steps={stepsOf(doc)}
                onRetry={doc.status === 'failed' ? () => void retry() : undefined}
              />
            )}
            {doc.status === 'needs_approval' && items.length > 0 && (
              <ListSection title={`Found ${items.length} items`}>
                <div className="found">
                  {items.map((item, i) => {
                    const when =
                      item.kind === 'task'
                        ? (item.deadline ?? item.date)
                        : (item.date ?? item.deadline)

                    return (
                      <div key={i} className="found__item">
                        <IconTile icon={kindIcons[item.kind]} />
                        <div>
                          <span className="rk-type-caption found__kind">
                            {kindLabels[item.kind]}
                          </span>
                          <span className="rk-type-body found__text">
                            {when ? `${item.title}, ${shortDay(when)}` : item.title}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ListSection>
            )}
            {doc.status === 'needs_approval' && isParent && (
              <Button fullWidth onClick={() => setReviewOpen(true)}>
                Review
              </Button>
            )}
            {doc.status === 'needs_approval' && !isParent && (
              <p className="rk-type-body">Waiting for a parent to approve.</p>
            )}
            {doc.created.length > 0 && (
              <ListSection title="Created from this document">
                <ListGroup>
                  {doc.created.map((c, i) => (
                    <ListRow
                      key={i}
                      leading={<IconTile icon={kindIcons[c.kind]} />}
                      title={c.title}
                      subtitle={kindLabels[c.kind]}
                    />
                  ))}
                </ListGroup>
              </ListSection>
            )}
            {doc.hasFile && doc.text && (
              <details className="read-text rk-type-body-sm">
                <summary>
                  Read text
                  <IonIcon icon={chevronDownOutline} aria-hidden="true" />
                </summary>
                <p>{doc.text}</p>
              </details>
            )}
          </div>
        )}
      </IonContent>
      {doc && reviewOpen && (
        <ReviewProposalModal
          open
          documentId={doc.id}
          items={doc.proposal?.items ?? []}
          onClose={() => setReviewOpen(false)}
          onDone={() => {
            setReviewOpen(false)
            void load()
          }}
        />
      )}
      <ConfirmSheet
        open={deleteOpen}
        title="Delete this document?"
        detail="Tasks made from it stay."
        confirmLabel="Delete"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setDeleteOpen(false)}
      />
      <Toast open={toast !== ''} message={toast} onDismiss={() => setToast('')} />
    </IonPage>
  )
}
