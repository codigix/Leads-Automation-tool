import { Bookmark, Building2, Globe, LoaderCircle, Mail, Phone, Trophy } from 'lucide-react'
import Alert from '../../components/common/Alert.jsx'
import StatCard from '../../components/dashboard/StatCard.jsx'
import { useLeads } from '../../context/LeadsContext.jsx'
import { leadEmails, leadPhones } from '../../services/leads.js'
import { foundDates } from '../../utils/dashboard.js'
import Analytics from './Analytics.jsx'
import QuickActions from './QuickActions.jsx'
import RecentActivity from './RecentActivity.jsx'
import RecentLeads from './RecentLeads.jsx'
import WelcomeHeader from './WelcomeHeader.jsx'

export default function DashboardPage() {
  const { leads, searches, loading, error } = useLeads()
  const found = foundDates(searches, leads)
  const converted = leads.filter((lead) => lead.status === 'Converted')
  const savedAt = (list) => list.map((lead) => lead.savedAt)
  const share = (list) => (leads.length ? `${Math.round((list.length / leads.length) * 100)}% of saved` : 'No leads yet')
  const contactCard = (icon, label, has) => {
    const list = leads.filter(has)
    return <StatCard icon={icon} label={label} note={share(list)} dates={savedAt(list)} color="bg-primary" />
  }

  return (
    <>
      <WelcomeHeader />
      {error && <Alert>{error}</Alert>}
      {loading && (
        <p role="status" className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-4 py-3 shadow-xs">
          <LoaderCircle size={17} aria-hidden="true" className="shrink-0 text-primary motion-safe:animate-spin" />
          Discovering businesses. These numbers will update when the search finishes.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard icon={Building2} label="Total Leads" note={found.length ? 'Found in recent searches or saved' : 'No leads yet'} dates={found} color="bg-primary" />
        <StatCard icon={Bookmark} label="Saved Leads" note={leads.length ? 'In your list' : 'No leads yet'} dates={savedAt(leads)} color="bg-pink" />
        {contactCard(Mail, 'Leads With Email', (lead) => leadEmails(lead).length > 0)}
        {contactCard(Phone, 'Leads With Phone', (lead) => leadPhones(lead).length > 0)}
        {contactCard(Globe, 'Leads With Website', (lead) => lead.website)}
        <StatCard icon={Trophy} label="Converted Leads" note={share(converted)} dates={converted.map((lead) => lead.statusAt)} color="bg-ink" />
      </div>

      <Analytics leads={leads} found={found} />

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2"><RecentActivity searches={searches} leads={leads} /></div>
        <QuickActions />
      </div>

      <RecentLeads leads={leads} />
    </>
  )
}
