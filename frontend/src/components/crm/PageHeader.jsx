import { ArrowLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BUSINESS_PAGES, SEARCH_PATH } from '../../constants/crm.js'
import { useCrm } from '../../context/CrmContext.jsx'

const crumbLink = 'rounded hover:text-primary hover:underline'

// `page` is one of BUSINESS_PAGES; without it this is the header of the search page.
export default function PageHeader({ page, title, description, children }) {
  const { business } = useCrm()
  const label = BUSINESS_PAGES.find((item) => item.page === page)?.label ?? title
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {page && (
          <nav aria-label="Breadcrumb" className="mb-1.5">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
              <li><Link to={SEARCH_PATH} className={crumbLink}>Business Search</Link></li>
              <li className="flex items-center gap-1.5"><ChevronRight size={13} aria-hidden="true" />{page === 'business-analysis' ? business.name : <Link to={`/business-analysis/${business.id}`} className={crumbLink}>{business.name}</Link>}</li>
              <li aria-current="page" className="flex items-center gap-1.5 font-semibold text-ink"><ChevronRight size={13} aria-hidden="true" />{label}</li>
            </ol>
          </nav>
        )}
        <div className="flex items-center gap-2.5">
          {page && <Link to={SEARCH_PATH} aria-label="Back to Business Search" title="Back to Business Search" className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-white transition-colors hover:border-primary/50 hover:text-primary"><ArrowLeft size={16} aria-hidden="true" /></Link>}
          <h1 className="text-xl">{label}</h1>
        </div>
        <p className="text-muted">{description}</p>
      </div>
      {children}
    </div>
  )
}
