import { IonButton, IonIcon, IonTextarea } from '@ionic/react'
import { alertCircleOutline, attachOutline, documentTextOutline, sendOutline } from 'ionicons/icons'
import type { ReactNode } from 'react'
import { Badge, type Tone } from './badge'
import { IconTile } from './icon-tile'
import { Markdown } from './markdown'
import { ProgressBar } from './progress-bar'

export type ChatBubbleProps = {
  from: 'user' | 'agent'
  children: ReactNode
  /** User bubbles only. A failed send shows "Not sent · Retry" under the bubble. */
  failed?: boolean
  onRetry?: () => void
}

export function ChatBubble({ from, children, failed = false, onRetry }: ChatBubbleProps) {
  return (
    <div className={`rk-msg rk-msg--${from}`}>
      <div className={`rk-bubble rk-bubble--${from} rk-type-body`}>
        <span className="rk-sr-only">{from === 'user' ? 'You: ' : 'Kinora: '}</span>
        {from === 'agent' && typeof children === 'string' ? <Markdown text={children} /> : children}
      </div>
      {failed && (
        <button
          type="button"
          className="rk-msg__failed rk-focusable rk-type-caption"
          onClick={onRetry}
        >
          <IonIcon icon={alertCircleOutline} aria-hidden="true" />
          Not sent · Retry
        </button>
      )}
    </div>
  )
}

export function TypingIndicator() {
  return (
    <div className="rk-msg rk-msg--agent" role="status">
      <div className="rk-bubble rk-bubble--agent rk-typing" aria-hidden="true">
        <span className="rk-typing__dot rk-anim" />
        <span className="rk-typing__dot rk-anim" />
        <span className="rk-typing__dot rk-anim" />
      </div>
      <span className="rk-sr-only">Kinora is typing</span>
    </div>
  )
}

export type CitationProps = {
  title: string
  onPress: () => void
}

/** Source line under an agent answer. Tap opens the document. */
export function Citation({ title, onPress }: CitationProps) {
  return (
    <button type="button" className="rk-citation rk-focusable rk-type-caption" onClick={onPress}>
      <IonIcon icon={documentTextOutline} aria-hidden="true" />
      <span className="rk-sr-only">Source: </span>
      {title}
    </button>
  )
}

export type UploadBubbleProps = {
  fileName: string
  /** 0 to 1. Leave out for an indeterminate bar. */
  progress?: number
  /** For example "Uploading…" or "Reading…". Announced politely. */
  statusText: string
}

export function UploadBubble({ fileName, progress, statusText }: UploadBubbleProps) {
  return (
    <div className="rk-msg rk-msg--user">
      <div className="rk-bubble rk-bubble--user rk-upload">
        <div className="rk-upload__file rk-type-label">
          <IonIcon icon={documentTextOutline} aria-hidden="true" />
          {fileName}
        </div>
        <ProgressBar value={progress} label={`Upload progress: ${fileName}`} onPrimary />
        <span className="rk-upload__status rk-type-caption" role="status">
          {statusText}
        </span>
      </div>
    </div>
  )
}

export type ExamplePromptProps = {
  icon: string
  children: string
  onPress: () => void
}

/** Empty chat: tapping sends the prompt. */
export function ExamplePrompt({ icon, children, onPress }: ExamplePromptProps) {
  return (
    <button type="button" className="rk-prompt rk-focusable" onClick={onPress}>
      <IonIcon icon={icon} aria-hidden="true" />
      {children}
    </button>
  )
}

export type ChatComposerProps = {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onAttach: () => void
  placeholder?: string
  disabled?: boolean
}

/** Attach, growing input (up to 4 lines), send. Send looks inactive while the input is empty. */
export function ChatComposer({
  value,
  onChange,
  onSend,
  onAttach,
  placeholder = 'Type a message',
  disabled = false,
}: ChatComposerProps) {
  const empty = value.trim().length === 0

  return (
    <div className="rk-composer">
      <IonButton
        className="rk-composer__btn"
        fill="clear"
        aria-label="Attach file or photo"
        disabled={disabled}
        onClick={onAttach}
      >
        <IonIcon slot="icon-only" icon={attachOutline} />
      </IonButton>
      <IonTextarea
        className="rk-composer__input rk-type-body"
        value={value}
        rows={1}
        autoGrow
        placeholder={placeholder}
        disabled={disabled}
        aria-label="Message"
        onIonInput={(e) => onChange(String(e.detail.value ?? ''))}
      />
      <IonButton
        className={
          empty
            ? 'rk-composer__btn rk-composer__btn--empty'
            : 'rk-composer__btn rk-composer__btn--ready'
        }
        fill="clear"
        aria-label="Send message"
        aria-disabled={empty || disabled}
        onClick={empty || disabled ? undefined : onSend}
      >
        <IonIcon slot="icon-only" icon={sendOutline} />
      </IonButton>
    </div>
  )
}

export type ProposalItem = {
  icon: string
  text: string
}

export type ProposalCardProps = {
  icon?: string
  title: string
  summary: string
  items: ProposalItem[]
  status?: { label: string; tone: Tone }
  action?: { label: string; onPress: () => void }
}

/** Document with action items, shown in chat. Parents get the action button, others see the status. */
export function ProposalCard({
  icon = documentTextOutline,
  title,
  summary,
  items,
  status,
  action,
}: ProposalCardProps) {
  return (
    <div className="rk-msg rk-msg--agent">
      <article className="rk-proposal">
        <header className="rk-proposal__head">
          <IconTile icon={icon} />
          <div>
            <h3 className="rk-type-heading">{title}</h3>
            <p className="rk-type-caption rk-proposal__summary">{summary}</p>
          </div>
        </header>
        <ul className="rk-proposal__items rk-type-body-sm">
          {items.map((it) => (
            <li key={it.text}>
              <IonIcon icon={it.icon} aria-hidden="true" />
              {it.text}
            </li>
          ))}
        </ul>
        {status && <Badge tone={status.tone}>{status.label}</Badge>}
        {action && (
          <IonButton className="rk-btn rk-btn--filled" expand="block" onClick={action.onPress}>
            {action.label}
          </IonButton>
        )}
      </article>
    </div>
  )
}
