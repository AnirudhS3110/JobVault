import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UserAvatar } from '@/components/shared/user-avatar'

// jsdom never loads images, so Radix's Avatar would stay on its fallback forever. This stand-in for `Image`
// records what the avatar asks to load and answers "loaded", which is the only way to see the loading rules.
interface Request {
  src: string
  referrerPolicy: string
}
let requests: Request[] = []

class FakeImage extends EventTarget {
  referrerPolicy = ''
  crossOrigin: string | null = null
  complete = false
  naturalWidth = 0
  private source = ''
  get src() {
    return this.source
  }
  set src(value: string) {
    this.source = value
    requests.push({ src: value, referrerPolicy: this.referrerPolicy })
    queueMicrotask(() => {
      this.complete = true
      this.naturalWidth = 80
      this.dispatchEvent(new Event('load'))
    })
  }
}

beforeEach(() => {
  requests = []
  vi.stubGlobal('Image', FakeImage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('UserAvatar', () => {
  it('shows initials when there is no picture', () => {
    render(<UserAvatar name="Jane Doe" picture={null} />)
    expect(screen.getByText('JD')).toBeInTheDocument()
    expect(requests).toEqual([])
  })

  it('uses one initial for a one-word name and a question mark for an empty one', () => {
    const { rerender } = render(<UserAvatar name="Cher" picture={null} />)
    expect(screen.getByText('C')).toBeInTheDocument()

    rerender(<UserAvatar name="   " picture={null} />)
    expect(screen.getByText('?')).toBeInTheDocument()
  })

  it('is hidden from assistive technology: the name is always written beside it', () => {
    const { container } = render(<UserAvatar name="Jane Doe" picture={null} />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })

  it('loads an https picture, and sends no referrer', async () => {
    const { container } = render(<UserAvatar name="Jane Doe" picture="https://lh3.googleusercontent.com/a/photo" />)

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toEqual({ src: 'https://lh3.googleusercontent.com/a/photo', referrerPolicy: 'no-referrer' })
    // The picture is decorative (alt=""), so it has no `img` role to query by.
    await waitFor(() => expect(container.querySelector('img')).toHaveAttribute('src', 'https://lh3.googleusercontent.com/a/photo'))
    expect(container.querySelector('img')).toHaveAttribute('referrerpolicy', 'no-referrer')
  })

  it.each([
    ['http', 'http://example.com/photo.png'],
    ['javascript', 'javascript:alert(1)'],
    ['data', 'data:image/svg+xml,<svg onload=alert(1)>'],
    ['relative', '/photo.png'],
    ['text', 'not a url'],
  ])('never requests a %s picture and falls back to initials', (_kind, picture) => {
    render(<UserAvatar name="Jane Doe" picture={picture} />)

    expect(requests).toEqual([])
    expect(screen.getByText('JD')).toBeInTheDocument()
  })
})
