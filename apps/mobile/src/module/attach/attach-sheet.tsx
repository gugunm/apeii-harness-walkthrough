import { BottomSheet, SheetRow } from '@apeii/mobile-ui'
import { cameraOutline, documentAttachOutline } from 'ionicons/icons'

type AttachSheetProps = {
  open: boolean
  onClose: () => void
  onPick?: (fileName: string) => void
}

// S1. Picking only reports a sample file name: real upload comes with milestone 9.
export function AttachSheet({ open, onClose, onPick }: AttachSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Add to chat">
      <SheetRow
        icon={cameraOutline}
        label="Camera"
        onPress={() => {
          onPick?.('School trip letter.jpg')
          onClose()
        }}
      />
      <SheetRow
        icon={documentAttachOutline}
        label="File (image or PDF, max 10 MB)"
        onPress={onClose}
      />
    </BottomSheet>
  )
}
