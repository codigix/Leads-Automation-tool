import { ArrowLeft, ArrowRight, ExternalLink, Globe, Lock, LoaderCircle, Maximize, Minimize, MonitorOff, RotateCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Card } from './ui.jsx'

const LOAD_LIMIT = 20000
const toolButton = 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-ink transition-colors enabled:hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-35'
const openLink = 'inline-flex min-h-10 items-center gap-2 rounded-lg border px-4 py-2 font-semibold transition hover:-translate-y-0.5 hover:shadow-md'

function Fallback({ business: b, title, text, children }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 overflow-y-auto bg-canvas p-6 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-violet-100 text-violet-700"><MonitorOff size={22} aria-hidden="true" /></span>
      <div><p className="font-heading font-semibold">{title}</p><p className="mt-1 max-w-md text-muted">{text}</p></div>
      <div className="flex flex-wrap justify-center gap-2.5">
        {b.websiteUrl && <a href={b.websiteUrl} target="_blank" rel="noreferrer" className={`${openLink} border-primary bg-primary text-white`}><ExternalLink size={15} aria-hidden="true" /> Open original website</a>}
        {!b.websiteUrl && b.mapsUrl && <a href={b.mapsUrl} target="_blank" rel="noreferrer" className={`${openLink} border-line bg-white`}><ExternalLink size={15} aria-hidden="true" /> View on Google Maps</a>}
        {children}
      </div>
    </div>
  )
}

// Shows the company's own website. A browser never tells a page whether another site refused to be
// embedded, so the user can switch to the fallback, and nothing here claims that the preview worked.
export default function WebsitePreview({ business: b }) {
  const [frame, setFrame] = useState(0)
  const [state, setState] = useState('loading')
  const [steps, setSteps] = useState({ back: 0, forward: 0 })
  const [fullScreen, setFullScreen] = useState(false)
  const historyLength = useRef(0)
  const section = useRef(null)

  // An https page cannot embed an http one, and a sandboxed page must not share the CRM's own address.
  const url = b.websiteUrl
  const blocked = url && ((window.location.protocol === 'https:' && url.startsWith('http:')) || new URL(url).origin === window.location.origin)
  const showFrame = url && !blocked && state !== 'hidden' && state !== 'slow'

  useEffect(() => {
    if (!showFrame || state !== 'loading') return
    const timeout = setTimeout(() => setState('slow'), LOAD_LIMIT)
    return () => clearTimeout(timeout)
  }, [showFrame, state, frame])

  // Esc also leaves full screen, so the browser's own event decides what is shown.
  useEffect(() => {
    const update = () => setFullScreen(document.fullscreenElement === section.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  // Links followed inside the website add to the tab's history. Only those steps can be undone here,
  // so Back never leaves the CRM page.
  function handleLoad() {
    const added = state === 'loading' ? 0 : window.history.length - historyLength.current
    historyLength.current = window.history.length
    if (added > 0) setSteps((s) => ({ back: s.back + added, forward: 0 }))
    setState('loaded')
  }

  function reload() {
    setFrame(frame + 1)
    setSteps({ back: 0, forward: 0 })
    setState('loading')
  }

  function step(by) {
    setSteps((s) => ({ back: s.back + by, forward: s.forward - by }))
    window.history.go(by)
  }

  return (
    <Card className="overflow-hidden">
      <section ref={section} aria-label="Live website preview" className={`bg-white ${fullScreen ? 'flex h-full flex-col' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4.5 py-3">
          <h2 className="flex items-center gap-2 text-sm"><Globe size={16} aria-hidden="true" className="shrink-0 text-violet-700" /> Live Website Preview</h2>
          {url && <span role="status" className="text-xs text-muted">{!showFrame ? 'Preview not shown' : state === 'loading' ? 'Loading…' : 'Finished loading'}</span>}
        </div>
        {url && (
          <div className="flex items-center gap-1 border-y border-line bg-slate-100 px-2 py-1.5">
            <button type="button" aria-label="Back" title="Back" disabled={!showFrame || !steps.back} onClick={() => step(-1)} className={toolButton}><ArrowLeft size={16} aria-hidden="true" /></button>
            <button type="button" aria-label="Forward" title="Forward" disabled={!showFrame || !steps.forward} onClick={() => step(1)} className={toolButton}><ArrowRight size={16} aria-hidden="true" /></button>
            <button type="button" aria-label="Refresh" title="Reload the homepage" disabled={Boolean(blocked)} onClick={reload} className={toolButton}><RotateCw size={15} aria-hidden="true" /></button>
            <p title={url} className="mx-1 flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs">
              {url.startsWith('https:') && <Lock size={12} aria-hidden="true" className="shrink-0 text-green" />}
              <span className="truncate">{steps.back > 0 ? `${new URL(url).host} (another page)` : url}</span>
            </p>
            <a href={url} target="_blank" rel="noreferrer" aria-label="Open in new tab" title="Open in new tab" className={`${toolButton} hover:bg-slate-200`}><ExternalLink size={15} aria-hidden="true" /></a>
            {document.fullscreenEnabled && <button type="button" aria-label={fullScreen ? 'Exit full screen' : 'Full screen'} title={fullScreen ? 'Exit full screen' : 'Full screen'} disabled={!showFrame && !fullScreen} onClick={() => (fullScreen ? document.exitFullscreen() : section.current.requestFullscreen())} className={toolButton}>{fullScreen ? <Minimize size={15} aria-hidden="true" /> : <Maximize size={15} aria-hidden="true" />}</button>}
          </div>
        )}
        <div className={`relative ${fullScreen ? 'min-h-0 flex-1' : 'h-[340px] sm:h-[420px]'}`}>
          {showFrame && (
            <iframe key={frame} src={url} title={`Website of ${b.name}`} onLoad={handleLoad} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" className="size-full bg-white" />
          )}
          {showFrame && state === 'loading' && (
            <div className="absolute inset-0 flex flex-col gap-4 bg-white p-5">
              <div aria-hidden="true" className="flex flex-1 animate-pulse flex-col gap-4"><div className="h-9 rounded-lg bg-slate-100" /><div className="h-40 rounded-lg bg-slate-100" /><div className="grid flex-1 grid-cols-3 gap-4"><div className="rounded-lg bg-slate-100" /><div className="rounded-lg bg-slate-100" /><div className="rounded-lg bg-slate-100" /></div></div>
              <p className="flex items-center justify-center gap-2 text-muted"><LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> Loading {b.website}</p>
            </div>
          )}
          {!url && <Fallback business={b} title="No website listed" text="Google lists no website for this company, so there is nothing to preview." />}
          {blocked && <Fallback business={b} title="This website cannot be shown here" text="Its address is not secure (http), so the browser will not load it inside the CRM." />}
          {!blocked && state === 'slow' && <Fallback business={b} title="The website is taking too long" text="It did not finish loading in 20 seconds. It may be slow or offline."><button type="button" onClick={reload} className={`${openLink} cursor-pointer border-line bg-white`}>Try again</button></Fallback>}
          {!blocked && state === 'hidden' && <Fallback business={b} title="Preview not available" text="Some websites do not allow other pages to display them. You can still open this one in a new tab."><button type="button" onClick={reload} className={`${openLink} cursor-pointer border-line bg-white`}>Try the preview again</button></Fallback>}
        </div>
        {showFrame && state === 'loaded' && (
          <p className="border-t border-line bg-canvas px-4.5 py-2 text-xs text-muted">
            Blank, or “refused to connect”? This website may not allow previews. <button type="button" onClick={() => setState('hidden')} className="cursor-pointer font-semibold text-primary hover:underline">Show other options</button>
          </p>
        )}
      </section>
    </Card>
  )
}
