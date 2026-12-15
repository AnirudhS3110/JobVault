
# JobVault — System Architecture

## 1. Architecture Overview

JobVault uses a feature-oriented architecture with layered responsibilities inside each backend module.

The system contains:
- React frontend.
- Express REST API.
- MongoDB database.
- Redis and BullMQ queue.
- Separate Node.js extraction worker.
- Playwright and Chromium.
- Optional Gemini API integration.

## 2. Backend Architecture

The Express API handles:
- Authentication.
- User profile.
- Job CRUD operations.
- Job discovery and search.
- Bookmarks and application tracking.
- Dashboard statistics.
- Extraction task creation and status retrieval.

The extraction worker handles:
- Receiving extraction jobs from BullMQ.
- Opening publicly accessible pages with Playwright.
- Extracting metadata and page content.
- Structuring information.
- Optional Gemini-assisted extraction.
- Persisting extraction results and task status.

The worker must not run inside the API request handler.

## 3. Request Flow

Routes
  -> Middleware
  -> Controller
  -> Service
  -> Repository (where useful)
  -> Mongoose Model
  -> MongoDB

Responsibilities:

### Routes
Define HTTP endpoints and attach middleware.

### Middleware
Authentication, authorization, validation and request-level concerns.

### Controllers
Handle HTTP requests and responses. Keep controllers thin.

### Services
Contain business logic and coordinate operations.

### Repositories
Encapsulate reusable database queries where meaningful.

### Models
Define Mongoose schemas and persistence structure.

### Validators
Define request and input validation using Zod.

## 4. Suggested Backend Structure

server/
  src/
    config/
    modules/
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        auth.validation.ts
        user.model.ts
      jobs/
        jobs.routes.ts
        jobs.controller.ts
        jobs.service.ts
        jobs.validation.ts
        job.model.ts
      applications/
      extraction/
      dashboard/
    middlewares/
    utils/
    types/
    workers/
      extraction.worker.ts
    app.ts
    server.ts

The worker is a separate process entry point within the server package initially. It can be deployed independently while sharing the same codebase.

## 5. Extraction Architecture

1. Client submits a job URL.
2. API validates the URL.
3. API creates an ExtractionTask record.
4. API adds a task to BullMQ.
5. API immediately returns the task ID.
6. Worker processes the task.
7. Worker updates the extraction result and task status.
8. Client polls the extraction status endpoint.
9. Client reviews and edits extracted information.
10. Client confirms the job and selects visibility.
11. API creates the Job record.

Do not create a published Job automatically when extraction finishes.

### Extraction Stages

- QUEUED
- URL_VALIDATED
- OPENING_PAGE
- EXTRACTING_METADATA
- NORMALIZING
- COMPLETED
- FAILED

Do not display fabricated percentage progress.

## 6. AI-Assisted Extraction

Use a hybrid extraction strategy:

1. Playwright retrieves publicly accessible page content.
2. Parse metadata, JSON-LD and relevant DOM content.
3. Optionally send suitable content to Gemini for structured extraction.
4. Validate the output using Zod.
5. Return extracted data for user verification.

AI extraction is optional. Missing information must remain null.

Never bypass access controls, authentication barriers, CAPTCHAs or website restrictions.

## 7. Frontend Architecture

Use feature-oriented organization.

client/src/
  app/
  features/
    auth/
    jobs/
    applications/
    profile/
  components/
    ui/
    shared/
  layouts/
  services/
  hooks/
  lib/
  types/
  utils/

Use:
- TanStack Query for server state.
- React Context for authentication state.
- React Hook Form and Zod for forms.
- Axios through a centralized API client.
- Local React state for local UI interactions.

## 8. Communication

- Frontend communicates with backend through REST APIs.
- API communicates with the worker through BullMQ and Redis.
- Worker persists results in MongoDB.
- Frontend polls extraction status in V1.
- WebSockets are not required for V1.

## 9. Security

- Validate all incoming input.
- Enforce resource ownership.
- Protect private jobs.
- Secure authentication cookies.
- Restrict CORS to trusted origins.
- Prevent SSRF in URL extraction.
- Block private and loopback IP destinations.
- Revalidate redirect destinations.
- Set browser navigation and execution timeouts.
- Limit extraction concurrency and resource usage.
- Keep credentials out of logs and queue payloads.
