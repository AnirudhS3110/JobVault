import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" description="The page you are looking for does not exist or has moved." />
      <Button asChild>
        <Link to="/">Back to home</Link>
      </Button>
    </>
  )
}
