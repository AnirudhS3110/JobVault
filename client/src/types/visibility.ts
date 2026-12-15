/** Who can see a job (docs/API.md "Jobs"). New jobs default to PRIVATE on the server. */
export const VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const

export type Visibility = (typeof VISIBILITIES)[number]
