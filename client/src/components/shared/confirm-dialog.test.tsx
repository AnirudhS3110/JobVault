import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'

function Harness({ isPending = false, onConfirm = () => undefined }: { isPending?: boolean; onConfirm?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Remove</button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Remove this job?"
        description="This cannot be undone."
        confirmLabel="Remove job"
        destructive
        isPending={isPending}
        onConfirm={onConfirm}
      />
    </>
  )
}

async function openDialog() {
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
  return screen.findByRole('alertdialog', { name: 'Remove this job?' })
}

describe('ConfirmDialog', () => {
  it('is an alert dialog with its description, and starts with focus on Cancel', async () => {
    render(<Harness />)
    const dialog = await openDialog()

    expect(dialog).toHaveAccessibleDescription('This cannot be undone.')
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('keeps Tab inside the dialog', async () => {
    render(<Harness />)
    await openDialog()

    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Remove job' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Remove job' })).toHaveFocus()
  })

  it('closes on Escape and gives focus back to the button that opened it', async () => {
    render(<Harness />)
    await openDialog()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Remove' })).toHaveFocus()
  })

  it('closes on Cancel without confirming', async () => {
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    await openDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('calls onConfirm once and stays open until the caller closes it', async () => {
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    await openDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Remove job' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('disables both buttons and ignores Escape while pending', async () => {
    const onOpenChange = vi.fn()
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Remove this job?"
        description="This cannot be undone."
        confirmLabel="Remove job"
        isPending
        onConfirm={() => undefined}
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove job' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('shows its description as text', async () => {
    render(
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="Delete"
        description="<script>alert(1)</script>"
        confirmLabel="Delete"
        onConfirm={() => undefined}
      />,
    )
    expect(await screen.findByText('<script>alert(1)</script>')).toBeInTheDocument()
  })
})

describe('ConfirmDialog extras', () => {
  function Extras({ confirmDisabled }: { confirmDisabled: boolean }) {
    return (
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="Choose"
        description="Pick one."
        confirmLabel="Go"
        confirmDisabled={confirmDisabled}
        onConfirm={() => undefined}
      >
        <p>Extra content</p>
      </ConfirmDialog>
    )
  }

  it('shows content between the description and the buttons', () => {
    render(<Extras confirmDisabled={false} />)
    expect(screen.getByText('Extra content')).toBeInTheDocument()
    expect(screen.getByRole('alertdialog')).toContainElement(screen.getByText('Extra content'))
  })

  it('keeps only the confirm button disabled while confirmDisabled is set', () => {
    render(<Extras confirmDisabled />)
    expect(screen.getByRole('button', { name: 'Go' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled()
  })
})
