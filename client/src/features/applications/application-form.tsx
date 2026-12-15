import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  applicationFormSchema,
  type ApplicationFormInput,
  type ApplicationFormValues,
} from '@/features/applications/application-form-schema'
import { toDateInput } from '@/features/applications/application-labels'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import type { ApplicationChanges } from '@/features/applications/applications-api'
import {
  APPLIED_DATE_HELP,
  APPLIED_DATE_LABEL,
  CLEAR_DATE,
  NOTES_HELP,
  NOTES_LABEL,
  NOTES_MAX,
  SAVE_CHANGES,
  SAVING_CHANGES,
  notesCounter,
} from '@/features/applications/applications-copy'
import { useUpdateApplication } from '@/features/applications/use-update-application'
import { describeError } from '@/lib/describe-error'
import { isApiError } from '@/services/api-error'

const FIELDS = ['notes', 'appliedAt'] as const
type FieldName = (typeof FIELDS)[number]

/** Puts the server's per-field messages (`details: [{ path, message }]`) next to the fields they are about. */
function serverFieldErrors(error: unknown): { field: FieldName; message: string }[] {
  if (!isApiError(error) || error.code !== 'VALIDATION_ERROR' || !Array.isArray(error.details)) return []
  return error.details.flatMap((detail: unknown) => {
    if (typeof detail !== 'object' || detail === null) return []
    const { path, message } = detail as { path?: unknown; message?: unknown }
    const field = FIELDS.find((name) => name === path)
    return field && typeof message === 'string' ? [{ field, message }] : []
  })
}

interface ApplicationFormProps {
  application: TrackedApplication
  /** Tells the sheet whether there are unsaved edits, so closing it can ask first. */
  onDirtyChange: (dirty: boolean) => void
}

/**
 * Notes (at most 5000 characters) and the applied date (`YYYY-MM-DD`, clearable). Only the fields that changed are
 * sent. The server fills in the applied date the first time a job moves to Applied; if that happens while the form
 * is open it shows up here unless the person is editing that field.
 */
export function ApplicationForm({ application, onDirtyChange }: ApplicationFormProps) {
  const update = useUpdateApplication(application.id)
  const serverNotes = (application.notes ?? '').trim()
  const serverDate = toDateInput(application.appliedAt)

  const form = useForm<ApplicationFormInput, unknown, ApplicationFormValues>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues: { notes: serverNotes, appliedAt: serverDate },
  })
  const { register, handleSubmit, reset, setError, setValue, control, formState } = form
  const { errors, isDirty, isSubmitting } = formState

  useEffect(() => {
    reset({ notes: serverNotes, appliedAt: serverDate }, { keepDirtyValues: true })
  }, [serverNotes, serverDate, reset])
  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange])
  useEffect(() => () => onDirtyChange(false), [onDirtyChange])

  const notesLength = (useWatch({ control, name: 'notes' }) ?? '').length
  const appliedAt = useWatch({ control, name: 'appliedAt' }) ?? ''

  const submit = handleSubmit(async (values) => {
    const changes: ApplicationChanges = {}
    if (values.notes !== serverNotes) changes.notes = values.notes || null
    if (values.appliedAt !== serverDate) changes.appliedAt = values.appliedAt || null
    if (Object.keys(changes).length === 0) {
      reset(values)
      return
    }
    try {
      const record = await update.mutateAsync(changes)
      reset({ notes: (record.notes ?? '').trim(), appliedAt: toDateInput(record.appliedAt) })
    } catch (error) {
      const fieldErrors = serverFieldErrors(error)
      if (fieldErrors.length === 0 && isApiError(error) && error.code === 'VALIDATION_ERROR') {
        setError('root', { message: describeError(error) })
      }
      for (const { field, message } of fieldErrors) setError(field, { message })
    }
  })

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="application-notes">{NOTES_LABEL}</Label>
        <Textarea
          id="application-notes"
          rows={6}
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby="application-notes-help application-notes-count"
          {...register('notes')}
        />
        <div className="flex items-start justify-between gap-3 text-xs">
          <p id="application-notes-help" className={errors.notes ? 'text-destructive' : 'text-muted-foreground'}>
            {errors.notes?.message ?? NOTES_HELP}
          </p>
          <p
            id="application-notes-count"
            className={notesLength > NOTES_MAX ? 'shrink-0 text-destructive tabular-nums' : 'shrink-0 text-muted-foreground tabular-nums'}
          >
            {notesCounter(notesLength)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="application-applied-at">{APPLIED_DATE_LABEL}</Label>
        <div className="flex items-center gap-2">
          <Input
            id="application-applied-at"
            type="date"
            className="max-w-48"
            aria-invalid={errors.appliedAt ? true : undefined}
            aria-describedby="application-applied-at-help"
            {...register('appliedAt')}
          />
          {appliedAt !== '' && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setValue('appliedAt', '', { shouldDirty: true, shouldValidate: true })}>
              {CLEAR_DATE}
            </Button>
          )}
        </div>
        <p id="application-applied-at-help" className={errors.appliedAt ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
          {errors.appliedAt?.message ?? APPLIED_DATE_HELP}
        </p>
      </div>

      {errors.root?.message && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" disabled={!isDirty || isSubmitting} className="self-start">
        {isSubmitting ? SAVING_CHANGES : SAVE_CHANGES}
      </Button>
    </form>
  )
}
