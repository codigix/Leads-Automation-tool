import { ChartColumn, ChartLine } from 'lucide-react'
import { useState } from 'react'
import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import BarList from '../../components/dashboard/BarList.jsx'
import ColumnChart from '../../components/dashboard/ColumnChart.jsx'
import PipelineCard from '../../components/dashboard/PipelineCard.jsx'
import TrendChart from '../../components/dashboard/TrendChart.jsx'
import { DOMAIN_STATUSES, SOURCES } from '../../constants/leads.js'
import { leadSources } from '../../services/leads.js'
import { conversionFunnel, monthlyCounts, ratingBands, topTypes } from '../../utils/dashboard.js'
import { dailyCounts } from '../../utils/leadStore.js'

const month = new Intl.DateTimeFormat(undefined, { month: 'short' })
const PERIODS = ['Daily', 'Monthly']

function GenerationTrend({ found, saved }) {
  const [period, setPeriod] = useState('Daily')
  const monthly = period === 'Monthly'
  const count = (dates) => (monthly ? monthlyCounts(dates, 12) : dailyCounts(dates, 14))
  return (
    <Panel
      title="Lead generation"
      description={monthly ? 'New leads per month, last 12 months' : 'New leads per day, last 14 days'}
      action={(
        <div role="group" aria-label="Period" className="flex rounded-lg border border-line bg-canvas p-0.5 text-xs font-medium">
          {PERIODS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={period === name}
              onClick={() => setPeriod(name)}
              className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${period === name ? 'bg-white text-primary shadow-xs' : 'text-muted hover:text-ink'}`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    >
      {found.length > 0 ? (
        <TrendChart
          monthly={monthly}
          series={[
            { label: 'Total found', days: count(found), text: 'text-primary', dot: 'bg-primary' },
            { label: 'Saved', days: count(saved), text: 'text-pink', dot: 'bg-pink' },
          ]}
        />
      ) : (
        <EmptyState icon={ChartLine} title="No leads to chart yet">Businesses you find and save will be counted here.</EmptyState>
      )}
    </Panel>
  )
}

export default function Analytics({ leads, found }) {
  const total = leads.length
  const percent = (count) => `${Math.round((count / total) * 100)}%`
  const converted = leads.filter((lead) => lead.status === 'Converted')
  const imported = leads.filter((lead) => lead.source === 'Imported').length
  const trend = <GenerationTrend found={found} saved={leads.map((lead) => lead.savedAt)} />

  if (total === 0) {
    return (
      <>
        {trend}
        <Panel title="Lead analytics" description="Status, sources, conversion, ratings and business types">
          <EmptyState icon={ChartColumn} title="No saved leads yet">Save leads from a search, or import a file, to see these charts.</EmptyState>
        </Panel>
      </>
    )
  }

  const sources = SOURCES.map(({ name, color }) => ({ label: name, color, count: leads.filter((lead) => leadSources(lead).includes(name)).length }))
  if (imported) sources.push({ label: 'Imported', color: 'bg-olive', count: imported })
  const withShare = (color) => (item) => ({ color, note: percent(item.count), ...item })

  return (
    <>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">{trend}</div>
        <PipelineCard leads={leads} conversionRate={Math.round((converted.length / total) * 100)} />
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Lead sources" description="A lead can have details from both sources">
          <BarList items={sources.map(withShare())} />
        </Panel>
        <Panel title="Conversion performance" description="Saved leads that reached each stage, by current status">
          <BarList items={conversionFunnel(leads).map(withShare('bg-primary'))} />
        </Panel>
        <Panel title="Conversions" description="Leads converted per month, last 6 months">
          <ColumnChart
            summary="Leads converted per month"
            color="bg-pink-deep"
            items={monthlyCounts(converted.map((lead) => lead.statusAt), 6).map(({ date, count }) => ({ label: month.format(date), count }))}
          />
        </Panel>
        <Panel title="Google ratings" description="Saved leads by star rating">
          <ColumnChart summary="Saved leads by star rating" color="bg-primary" items={ratingBands(leads)} />
        </Panel>
        <Panel title="Business types" description="Most common types you saved">
          <BarList items={topTypes(leads).map(withShare('bg-primary'))} />
        </Panel>
        <Panel title="Website age" description="Saved leads by how old their domain is">
          <BarList
            items={DOMAIN_STATUSES.map((status) => ({ label: status, count: leads.filter((lead) => lead.domain_age.status === status).length })).map(withShare('bg-primary'))}
          />
        </Panel>
      </div>
    </>
  )
}
