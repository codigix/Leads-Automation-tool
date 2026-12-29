import { Users } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { buttonClass } from '../../components/common/Button.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import PageHeader from '../../components/layout/PageHeader.jsx'
import LeadsTable from '../../components/leads/LeadsTable.jsx'
import { useLeads } from '../../context/LeadsContext.jsx'

export default function LeadsPage() {
  const { leads } = useLeads()
  const search = useSearchParams()[0].get('q') ?? ''
  return (
    <>
      <PageHeader title="Your leads" description="The businesses you saved. They are kept in this browser only." />
      {leads.length > 0 ? (
        <LeadsTable key={search} initialText={search} title="All leads" description="Update a status to track your progress" leads={leads.toReversed()} />
      ) : (
        <div className="rounded-xl border border-line bg-white pb-10 text-center">
          <EmptyState icon={Users} title="No saved leads yet">Search for businesses, then select Save on the ones you want to keep.</EmptyState>
          <Link to="/lead-generation" className={buttonClass()}>Discover Businesses</Link>
        </div>
      )}
    </>
  )
}
