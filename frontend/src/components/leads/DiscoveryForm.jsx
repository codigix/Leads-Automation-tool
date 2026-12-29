import { Building2, LoaderCircle, MapPin, Search, Tag } from 'lucide-react'
import { CATEGORIES } from '../../constants/leads.js'
import { useLeads } from '../../context/LeadsContext.jsx'
import Button from '../common/Button.jsx'
import { Field } from '../common/Field.jsx'

export default function DiscoveryForm({ onStart }) {
  const { discover, loading } = useLeads()

  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    discover({
      category: form.get('category').trim(),
      keyword: form.get('keyword').trim(),
      location: form.get('location').trim(),
      maxResults: form.get('max_results'),
      onlyNew: form.has('only_new'),
    })
    onStart?.()
  }

  return (
    <form name="discovery" onSubmit={handleSubmit} className="rounded-xl border border-line bg-white p-5 shadow-xs">
      <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_7rem_auto]">
        <Field label="Business category" icon={Building2} name="category" list="categories" placeholder="Cafe" pattern=".*\S.*" title="Enter a category" required />
        <Field label="Location" icon={MapPin} name="location" placeholder="Pune" pattern=".*\S.*" title="Enter a location" required />
        <Field label="Keyword (optional)" icon={Tag} name="keyword" placeholder="organic" />
        <Field label="Max results" name="max_results" type="number" min="1" max="60" defaultValue="10" required />
        <div className="grid sm:col-span-2 xl:col-span-1">
          <Button disabled={loading}>
            {loading ? <LoaderCircle size={16} aria-hidden="true" className="motion-safe:animate-spin" /> : <Search size={16} aria-hidden="true" />}
            {loading ? 'Discovering…' : 'Discover Businesses'}
          </Button>
        </div>
      </div>
      <datalist id="categories">
        {CATEGORIES.map((category) => <option key={category} value={category} />)}
      </datalist>
      <label className="mt-4 flex w-fit cursor-pointer items-start gap-2 text-muted">
        <input name="only_new" type="checkbox" className="mt-0.5 size-4 accent-primary" />
        Only new businesses: website 1–2 years old, or no website (slower, checks up to 60 places)
      </label>
    </form>
  )
}
