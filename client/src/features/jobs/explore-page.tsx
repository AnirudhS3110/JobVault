import { SearchX, Telescope } from 'lucide-react'
import { useRef } from 'react'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { Button } from '@/components/ui/button'
import { JobList } from '@/features/jobs/job-list'
import {
  CLEAR_SEARCH,
  EXPLORE_DESCRIPTION,
  EXPLORE_TITLE,
  FIRST_PAGE,
  LOAD_JOBS_ERROR_TITLE,
  LOADING_JOBS_LABEL,
  NO_JOBS_DESCRIPTION,
  NO_JOBS_TITLE,
  NO_MATCH_DESCRIPTION,
  NO_MATCH_TITLE,
  PAGE_BEYOND_END_DESCRIPTION,
  PAGE_BEYOND_END_TITLE,
  resultsSummary,
} from '@/features/jobs/jobs-copy'
import { SearchBar } from '@/features/jobs/search-bar'
import { useExploreJobs } from '@/features/jobs/use-explore-jobs'
import { useExploreParams } from '@/features/jobs/use-explore-params'

/** Public jobs, newest first, with search and pages kept in the URL (`?q=&page=`). */
export function ExplorePage() {
  const { params, setQuery, setPage } = useExploreParams()
  const { q, page } = params
  const jobs = useExploreJobs(params)
  const resultsRef = useRef<HTMLDivElement>(null)

  const changePage = (next: number) => {
    setPage(next)
    resultsRef.current?.scrollIntoView?.({ block: 'start' })
  }

  const renderResults = () => {
    if (jobs.isError) {
      return <ErrorState error={jobs.error} title={LOAD_JOBS_ERROR_TITLE} onRetry={() => void jobs.refetch()} isRetrying={jobs.isFetching} />
    }
    if (!jobs.data) return <LoadingSkeleton label={LOADING_JOBS_LABEL} count={6} />

    const { jobs: rows, pagination } = jobs.data
    if (rows.length === 0 && page > 1) {
      return (
        <EmptyState
          icon={SearchX}
          title={PAGE_BEYOND_END_TITLE}
          description={PAGE_BEYOND_END_DESCRIPTION}
          action={<Button variant="outline" onClick={() => changePage(1)}>{FIRST_PAGE}</Button>}
        />
      )
    }
    if (rows.length === 0) {
      return q ? (
        <EmptyState
          icon={SearchX}
          title={NO_MATCH_TITLE}
          description={`Nothing matched “${q}”. ${NO_MATCH_DESCRIPTION}`}
          action={<Button variant="outline" onClick={() => setQuery('')}>{CLEAR_SEARCH}</Button>}
        />
      ) : (
        <EmptyState icon={Telescope} title={NO_JOBS_TITLE} description={NO_JOBS_DESCRIPTION} />
      )
    }
    return (
      <>
        <p role="status" className="pb-3 text-sm text-muted-foreground">
          {resultsSummary(pagination.total, q)}
        </p>
        <JobList jobs={rows} isRefreshing={jobs.isPlaceholderData} />
        <Pagination pagination={pagination} onPageChange={changePage} />
      </>
    )
  }

  return (
    <>
      <PageHeader title={EXPLORE_TITLE} description={EXPLORE_DESCRIPTION} />
      <SearchBar query={q} onSearch={setQuery} />
      <div ref={resultsRef} className="scroll-mt-4">
        {renderResults()}
      </div>
    </>
  )
}
