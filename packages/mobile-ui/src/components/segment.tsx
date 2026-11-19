import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/react'

export type SegmentProps<T extends string> = {
  items: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}

export function Segment<T extends string>({ items, value, onChange, label }: SegmentProps<T>) {
  return (
    <IonSegment
      className="rk-segment"
      value={value}
      aria-label={label}
      onIonChange={(e) => {
        const next = e.detail.value

        if (next !== undefined && next !== null) onChange(String(next) as T)
      }}
    >
      {items.map((item) => (
        <IonSegmentButton key={item.value} value={item.value}>
          <IonLabel className="rk-type-label">{item.label}</IonLabel>
        </IonSegmentButton>
      ))}
    </IonSegment>
  )
}
