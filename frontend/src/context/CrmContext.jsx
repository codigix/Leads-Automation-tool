import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import { createSampleStore } from '../constants/crmSample.js'
import { scrapeWebsite, searchBusinesses } from '../services/crmApi.js'
import { addFound, applySearch, crawlTick, parseCrmStore, patchBusiness, startDraft } from '../utils/crm.js'

const STORAGE_KEY = 'codigix-crm-sample'
const CrmContext = createContext(null)

export const useCrm = () => useContext(CrmContext)

export function CrmProvider({ children }) {
  const navigate = useNavigate()
  // The address decides which business is open, so a link or a refresh shows the same one.
  const businessId = matchPath('/:page/:businessId', useLocation().pathname)?.params.businessId
  const [store, setStore] = useState(() => parseCrmStore(localStorage.getItem(STORAGE_KEY)) ?? createSampleStore())
  const [saveFailed, setSaveFailed] = useState(false)
  const [busy, setBusy] = useState('')
  const [toast, setToast] = useState(null)
  const [searchError, setSearchError] = useState('')
  const timer = useRef()

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [store])

  const crawling = store.businesses.some((b) => b.crawl === 'Crawling')
  useEffect(() => {
    if (!crawling) return
    const interval = setInterval(() => setStore((s) => ({ ...s, businesses: s.businesses.map(crawlTick) })), 1500)
    return () => clearInterval(interval)
  }, [crawling])

  useEffect(() => {
    if (!toast) return
    const timeout = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timeout)
  }, [toast])

  useEffect(() => () => clearTimeout(timer.current), [])

  const value = {
    store,
    setStore,
    saveFailed,
    busy,
    toast: toast?.text,
    businessId,
    business: store.businesses.find((b) => b.id === businessId),
    notify: (text) => setToast({ text }),
    update: (id, patch) => setStore((s) => patchBusiness(s, id, patch)),
    openPage: (page, id = businessId) => navigate(`/${page}/${id}`),
    // Opens the composer for one company. `email` is the contact to write to, if the user chose one.
    sendToEmail(id, email) {
      setStore((s) => startDraft(s, id, email))
      navigate(`/email-studio/${id}`)
    },
    searchError,
    clearSearchError: () => setSearchError(''),
    async search(query) {
      setBusy('search')
      setSearchError('')
      try {
        const found = await searchBusinesses(query)
        setStore((s) => applySearch(s, query, found))
        setToast({ text: `${found.length} ${found.length === 1 ? 'business' : 'businesses'} found` })
      } catch (error) {
        setSearchError(error.message)
      } finally {
        setBusy('')
      }
    },
    // Reads the public contact pages of real websites. One that fails does not stop the others.
    async readWebsites(key, businesses) {
      const withSite = businesses.filter((b) => b.websiteUrl)
      setBusy(key)
      const outcomes = await Promise.allSettled(withSite.map((b) => scrapeWebsite(b.websiteUrl)))
      setStore((s) => outcomes.reduce((next, { value }, i) => (value ? addFound(next, withSite[i].id, value) : next), s))
      setBusy('')
      const read = outcomes.filter(({ value }) => value?.reached).length
      const noSite = businesses.length - withSite.length
      setToast({ text: `${read} of ${businesses.length} ${businesses.length === 1 ? 'website' : 'websites'} read${noSite ? `, ${noSite} without a website` : ''}${read < withSite.length ? `, ${withSite.length - read} could not be reached` : ''}` })
    },
    // shortcut: a short wait stands in for each missing backend service, replace with the real request once it exists.
    run(key, change, text) {
      setBusy(key)
      timer.current = setTimeout(() => {
        setStore(change)
        setBusy('')
        setToast({ text })
      }, 900)
    },
    // shortcut: the app has no sign-in yet, end the real session here once it does.
    logout() {
      if (!window.confirm('Log out and clear this session? Search results, leads and drafts saved in this browser will be removed.')) return
      setStore(createSampleStore())
      // A full load also clears what the pages hold themselves, such as form fields.
      window.location.assign('/')
    },
  }
  return <CrmContext value={value}>{children}</CrmContext>
}
