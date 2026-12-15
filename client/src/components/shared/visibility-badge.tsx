import { Globe, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Visibility } from '@/types/visibility'

/** Public or private, as an outlined pill so it is never mistaken for a tracker status tab. */
export function VisibilityBadge({ visibility, className }: { visibility: Visibility; className?: string }) {
  const Icon = visibility === 'PUBLIC' ? Globe : Lock

  return (
    <Badge variant="outline" data-visibility={visibility} className={className}>
      <Icon aria-hidden="true" />
      {visibility === 'PUBLIC' ? 'Public' : 'Private'}
    </Badge>
  )
}
