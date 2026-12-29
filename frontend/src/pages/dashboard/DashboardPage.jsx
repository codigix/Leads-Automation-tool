import { Building2, ChartLine, GlobeOff, Mail, Trophy } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import BarList from '../../components/dashboard/BarList.jsx'
import PipelineCard from '../../components/dashboard/PipelineCard.jsx'
import StatCard from '../../components/dashboard/StatCard.jsx'
import TrendChart from '../../components/dashboard/TrendChart.jsx'
import PageHeader from '../../components/layout/PageHeader.jsx'
import DiscoveryForm from '../../components/leads/DiscoveryForm.jsx'
import { SOURCES } from '../../constants/leads.js'
import { useLeads } from '../../context/LeadsContext.jsx'
import { leadEmails } from '../../services/leads.js'
import { dailyCounts } from '../../utils/leadStore.js'
import ReadyToContact from './ReadyToContact.jsx'
import RecentSearches from './RecentSearches.jsx'

export default function DashboardPage() {
  const { leads } = useLeads()
  const navigate = useNavigate()

  const savedAt = (list) => list.map((lead) => lead.savedAt)
  const withEmail = leads.filter((lead) => leadEmails(lead).length > 0)
  const withoutWebsite = leads.filter((lead) => !lead.website)
  const converted = leads.filter((lead) => lead.status === 'Converted')
  const conversionRate = leads.length ? Math.round((converted.length / leads.length) * 100) : 0

  const share = (count) => (leads.length ? `${Math.round((count / leads.length) * 100)}% of leads` : 'No leads yet')

  return (
    <>
      <PageHeader title="Find business leads" description="Search Google Places and collect emails, phones and domain age." />
      <DiscoveryForm onStart={() => navigate('/lead-generation')} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={Building2} label="Saved leads" note={leads.length ? 'In your list' : 'No leads yet'} dates={savedAt(leads)} color="bg-primary" />
        <StatCard icon={Mail} label="With email" note={share(withEmail.length)} dates={savedAt(withEmail)} color="bg-pink" />
        <StatCard icon={GlobeOff} label="No website" note={share(withoutWebsite.length)} dates={savedAt(withoutWebsite)} color="bg-olive" />
        <StatCard icon={Trophy} label="Converted" note={share(converted.length)} dates={converted.map((lead) => lead.statusAt)} color="bg-ink" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <Panel title="Leads saved" description="Saved per day, last 14 days">
            {leads.length > 0 ? (
              <TrendChart
                series={[
                  { label: 'All leads', days: dailyCounts(savedAt(leads), 14), text: 'text-primary', dot: 'bg-primary' },
                  { label: 'With email', days: dailyCounts(savedAt(withEmail), 14), text: 'text-pink', dot: 'bg-pink' },
                ]}
              />
            ) : (
              <EmptyState icon={ChartLine} title="No leads to chart yet">Leads you save will be counted here each day.</EmptyState>
            )}
          </Panel>
          <RecentSearches />
        </div>
        <div className="min-w-0 space-y-5">
          <PipelineCard leads={leads} conversionRate={conversionRate} />
          <ReadyToContact />
          <Panel title="Lead sources" description="Where your leads came from">
            <BarList
              items={SOURCES.map(({ name, color, connected }) => ({
                label: name,
                color,
                count: leads.filter((lead) => lead.source === name).length,
                note: connected ? undefined : 'Not connected',
              }))}
            />
          </Panel>
        </div>
      </div>
    </>
  )
}
