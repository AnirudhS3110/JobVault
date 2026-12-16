import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { TagInput } from '@/components/shared/tag-input'

const MESSAGES = { duplicate: 'Already added.', tooLong: 'Too long.', tooMany: 'Too many.' }

function Harness({
  initial = [],
  maxItems = 3,
  maxLength = 8,
  onChange = () => undefined,
}: {
  initial?: string[]
  maxItems?: number
  maxLength?: number
  onChange?: (values: string[]) => void
}) {
  const [values, setValues] = useState<string[]>(initial)
  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <label htmlFor="skills">Skills</label>
      <TagInput
        id="skills"
        listLabel="Chosen skills"
        values={values}
        maxItems={maxItems}
        maxLength={maxLength}
        messages={MESSAGES}
        onChange={(next) => {
          setValues(next)
          onChange(next)
        }}
      />
    </form>
  )
}

const tags = () => screen.queryAllByRole('listitem').map((item) => item.textContent)

describe('TagInput', () => {
  it('adds a tag with Enter and empties the box', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByLabelText('Skills'), 'Go{Enter}')

    expect(tags()).toEqual(['Go'])
    expect(screen.getByLabelText('Skills')).toHaveValue('')
  })

  it('adds a tag when a comma is typed', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByLabelText('Skills'), 'Go,Rust,')

    expect(tags()).toEqual(['Go', 'Rust'])
  })

  it('does not submit the form on Enter', async () => {
    const user = userEvent.setup()
    const submitted = vi.fn()
    render(
      <form onSubmit={submitted}>
        <TagInput id="s" listLabel="Skills" values={[]} onChange={() => undefined} maxItems={3} maxLength={8} messages={MESSAGES} />
      </form>,
    )
    await user.type(screen.getByRole('textbox'), 'Go{Enter}')
    expect(submitted).not.toHaveBeenCalled()
  })

  it('splits pasted text at commas and line breaks', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByLabelText('Skills'))
    await user.paste('Go, Rust\nC++')

    expect(tags()).toEqual(['Go', 'Rust', 'C++'])
  })

  it('adds what is typed when the box loses focus', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Harness />
        <button type="button">Save</button>
      </>,
    )
    await user.type(screen.getByLabelText('Skills'), 'Go')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(tags()).toEqual(['Go'])
  })

  it('refuses a repeat in any letter case, says why, and keeps the typed text', async () => {
    const user = userEvent.setup()
    render(<Harness initial={['Go']} />)
    await user.type(screen.getByLabelText('Skills'), 'go{Enter}')

    expect(tags()).toEqual(['Go'])
    expect(screen.getByRole('status')).toHaveTextContent('Already added.')
    expect(screen.getByLabelText('Skills')).toHaveValue('go')
    expect(screen.getByLabelText('Skills')).toBeInvalid()
  })

  it('refuses a tag longer than the limit and accepts one of exactly the limit', async () => {
    const user = userEvent.setup()
    render(<Harness maxLength={8} />)
    await user.type(screen.getByLabelText('Skills'), 'abcdefghi{Enter}')
    expect(tags()).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent('Too long.')

    await user.clear(screen.getByLabelText('Skills'))
    await user.type(screen.getByLabelText('Skills'), 'abcdefgh{Enter}')
    expect(tags()).toEqual(['abcdefgh'])
  })

  it('refuses a tag past the maximum number', async () => {
    const user = userEvent.setup()
    render(<Harness initial={['a', 'b', 'c']} maxItems={3} />)
    await user.type(screen.getByLabelText('Skills'), 'd{Enter}')

    expect(tags()).toEqual(['a', 'b', 'c'])
    expect(screen.getByRole('status')).toHaveTextContent('Too many.')
  })

  it('keeps the good pieces of a paste and reports the refused one', async () => {
    const user = userEvent.setup()
    render(<Harness maxLength={4} />)
    await user.click(screen.getByLabelText('Skills'))
    await user.paste('Go, Kubernetes, Rust')

    expect(tags()).toEqual(['Go', 'Rust'])
    expect(screen.getByLabelText('Skills')).toHaveValue('Kubernetes')
    expect(screen.getByRole('status')).toHaveTextContent('Too long.')
  })

  it('removes the last tag with Backspace in an empty box, but not while there is text', async () => {
    const user = userEvent.setup()
    render(<Harness initial={['Go', 'Rust']} />)
    const box = screen.getByLabelText('Skills')

    await user.type(box, 'x{Backspace}')
    expect(tags()).toEqual(['Go', 'Rust'])
    await user.keyboard('{Backspace}')
    expect(tags()).toEqual(['Go'])
  })

  it('removes a tag with its own button and returns focus to the box', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness initial={['Go', 'Rust']} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Remove Go' }))

    expect(tags()).toEqual(['Rust'])
    expect(onChange).toHaveBeenLastCalledWith(['Rust'])
    expect(screen.getByLabelText('Skills')).toHaveFocus()
  })

  it('shows tags as plain text', () => {
    render(<Harness initial={['<b>bold</b>']} />)
    expect(screen.getByText('<b>bold</b>')).toBeInTheDocument()
    expect(document.querySelector('b')).toBeNull()
  })
})
