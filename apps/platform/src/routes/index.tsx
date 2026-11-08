import { Button } from '@apeii/ui/components/ui/button'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: () => (
    <div className="p-4">
      <Button>Hello platform</Button>
    </div>
  ),
})
