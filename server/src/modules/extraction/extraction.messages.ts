import type { ExtractionErrorCode } from './extraction.model.js';

const MANUAL = 'You can enter the job details manually instead.';

/**
 * The only text a user ever sees for a failed extraction. Fixed sentences: raw errors, URLs and
 * stack traces never reach the task document or the API response.
 */
export const EXTRACTION_ERROR_MESSAGES: Record<ExtractionErrorCode, string> = {
  SITE_RESTRICTED: `Automatic extraction is not available for this website. ${MANUAL}`,
  ACCESS_RESTRICTED: `This page needs a login or blocks automated access, so it could not be read. ${MANUAL}`,
  URL_BLOCKED: `This address cannot be opened for extraction. ${MANUAL}`,
  PAGE_TIMEOUT: `The page took too long to load. ${MANUAL}`,
  NAVIGATION_FAILED: `The page could not be opened. ${MANUAL}`,
  UNSUPPORTED_CONTENT: `This link does not point to a web page that can be read. ${MANUAL}`,
  NOTHING_EXTRACTED: `No job details could be found on this page. ${MANUAL}`,
  TASK_TIMEOUT: `Extraction did not finish in time. ${MANUAL}`,
  WORKER_ERROR: `Extraction failed unexpectedly. ${MANUAL}`,
  QUEUE_UNAVAILABLE: `Extraction is temporarily unavailable. ${MANUAL}`,
};
