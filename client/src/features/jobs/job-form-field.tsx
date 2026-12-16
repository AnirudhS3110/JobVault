import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface JobFormFieldProps {
  /** The id of the control inside, so the label and the messages are tied to it. */
  id: string
  label: string
  /** The server's rule or an example, shown until there is an error. */
  help?: string
  error?: string
  /** Text at the right of the help line, for example a character counter. */
  aside?: ReactNode
  required?: boolean
  className?: string
  children: ReactNode
}

/** A label, a control and one line below it that is the help text, or the error once there is one. */
export function JobFormField({ id, label, help, error, aside, required = false, className, children }: JobFormFieldProps) {
  const helpId = `${id}-help`
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id}>
        {label}
        {required && <span className="font-normal text-muted-foreground">(required)</span>}
      </Label>
      {children}
      {(error || help || aside) && (
        <div className="flex items-start justify-between gap-3 text-xs">
          <p id={helpId} className={error ? 'text-destructive' : 'text-muted-foreground'}>
            {error ?? help}
          </p>
          {aside}
        </div>
      )}
    </div>
  )
}
