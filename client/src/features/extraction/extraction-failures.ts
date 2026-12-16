import {
  LIMIT_BODY,
  LIMIT_TITLE,
  START_ERROR_TITLE,
  UNAVAILABLE_BODY,
  UNAVAILABLE_TITLE,
  URL_NOT_ALLOWED_MESSAGE,
} from '@/features/extraction/extraction-copy'
import { URL_INVALID } from '@/features/jobs/job-form-copy'
import { describeError } from '@/lib/describe-error'
import { isApiError } from '@/services/api-error'

/** What the person can do next. Entering the job by hand is offered for every failure. */
export type FailureAction = 'retry' | 'another-link'

export interface FailureInfo {
  title: string
  /** The server's own sentence (fixed and user-safe), shown as plain text; our wording only if it sent none. */
  body: string
  /** Extra actions besides "Enter it by hand", which is always there. */
  actions: readonly FailureAction[]
}

interface FailureRule {
  title: string
  fallbackBody: string
  actions: readonly FailureAction[]
}

const MANUAL_HINT = 'You can enter the job details by hand instead.'

const RULES: Record<string, FailureRule> = {
  SITE_RESTRICTED: { title: "This site can't be read automatically", fallbackBody: `Automatic extraction is not available for this website. ${MANUAL_HINT}`, actions: [] },
  ACCESS_RESTRICTED: { title: 'The page needs a sign-in or blocks readers', fallbackBody: `The page needs a login or blocks automated access. ${MANUAL_HINT}`, actions: [] },
  URL_BLOCKED: { title: "That address isn't a public web page", fallbackBody: `This address cannot be opened. ${MANUAL_HINT}`, actions: ['another-link'] },
  PAGE_TIMEOUT: { title: "The page didn't load", fallbackBody: `The page took too long to load. ${MANUAL_HINT}`, actions: ['retry'] },
  NAVIGATION_FAILED: { title: "The page didn't load", fallbackBody: `The page could not be opened. ${MANUAL_HINT}`, actions: ['retry'] },
  UNSUPPORTED_CONTENT: { title: "That link isn't a web page", fallbackBody: `The link does not point to a page that can be read. ${MANUAL_HINT}`, actions: ['another-link'] },
  NOTHING_EXTRACTED: { title: 'No job details found on the page', fallbackBody: `Nothing that looks like a job could be found. ${MANUAL_HINT}`, actions: ['another-link'] },
  TASK_TIMEOUT: { title: "Reading the page didn't finish", fallbackBody: `Reading did not finish in time. ${MANUAL_HINT}`, actions: ['retry'] },
  WORKER_ERROR: { title: "Reading the page didn't finish", fallbackBody: `Reading failed unexpectedly. ${MANUAL_HINT}`, actions: ['retry'] },
  QUEUE_UNAVAILABLE: { title: "Reading the page didn't finish", fallbackBody: `Reading is temporarily unavailable. ${MANUAL_HINT}`, actions: ['retry'] },
}

const UNKNOWN_RULE: FailureRule = { title: 'Reading the page failed', fallbackBody: `Something went wrong while reading the page. ${MANUAL_HINT}`, actions: ['retry'] }

/** Branches on the task's error code, never on its message (docs/API.md section 1). */
export function describeTaskFailure(error: { code: string; message: string } | null | undefined): FailureInfo {
  const rule = (error && RULES[error.code]) || UNKNOWN_RULE
  const sentence = error?.message.trim()
  return { title: rule.title, body: sentence ? sentence : rule.fallbackBody, actions: rule.actions }
}

/** What a failed `POST /api/extractions` means for the page. */
export type StartFailure =
  | { kind: 'field'; message: string }
  | { kind: 'restricted'; message: string }
  | { kind: 'limit'; title: string; body: string }
  | { kind: 'unavailable'; title: string; body: string }
  | { kind: 'other'; title: string; body: string }

export function describeStartError(error: unknown): StartFailure {
  if (isApiError(error)) {
    switch (error.code) {
      case 'VALIDATION_ERROR':
        return { kind: 'field', message: URL_INVALID }
      case 'URL_NOT_ALLOWED':
        return { kind: 'field', message: URL_NOT_ALLOWED_MESSAGE }
      case 'SITE_RESTRICTED':
        return { kind: 'restricted', message: error.message }
      case 'EXTRACTION_LIMIT_REACHED':
        return { kind: 'limit', title: LIMIT_TITLE, body: LIMIT_BODY }
      case 'EXTRACTION_UNAVAILABLE':
        return { kind: 'unavailable', title: UNAVAILABLE_TITLE, body: UNAVAILABLE_BODY }
    }
  }
  return { kind: 'other', title: START_ERROR_TITLE, body: describeError(error) }
}
