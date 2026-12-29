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
      <PageHeader title="Your leads" description="Every business you have discovered. Leads are saved in this browser only." />
      {leads.length > 0 ? (
        <LeadsTable key={search} initialText={search} title="All leads" description="Update a status to track your progress" leads={leads.toReversed()} />
      ) : (
        <div className="rounded-xl border border-line bg-white pb-10 text-center">
          <EmptyState icon={Users} title="No saved leads yet">Businesses you discover are saved here automatically.</EmptyState>
          <Link to="/lead-generation" className={buttonClass()}>Discover Businesses</Link>
        </div>
      )}
    </>
  )
}
