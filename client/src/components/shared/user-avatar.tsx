import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { isHttpsUrl } from '@/lib/web-url'

interface UserAvatarProps {
  name: string
  /** The Google picture URL, or `null` when the account has none. Anything but an https address is ignored. */
  picture: string | null | undefined
  size?: 'default' | 'large'
}

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
  return letters.join('').toUpperCase() || '?'
}

/**
 * The signed-in person's round picture, or their initials. Decorative: the name is always written next to it.
 * A picture is loaded only from https and without a referrer, like `CreatorBadge`.
 */
export function UserAvatar({ name, picture, size = 'default' }: UserAvatarProps) {
  const source = picture && isHttpsUrl(picture) ? picture : null

  return (
    <Avatar aria-hidden="true" className={cn(size === 'large' && 'size-20')}>
      {/* Google's image host can refuse requests that carry a referrer, so none is sent. */}
      {source && <AvatarImage src={source} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback className={cn(size === 'large' && 'text-2xl')}>{initials(name)}</AvatarFallback>
    </Avatar>
  )
}
