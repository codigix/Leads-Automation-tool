import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SEARCH_PATH } from './constants/crm.js'
import BusinessAnalysisPage from './pages/crm/BusinessAnalysisPage.jsx'
import BusinessSearchPage from './pages/crm/BusinessSearchPage.jsx'
import CrmLayout from './pages/crm/CrmLayout.jsx'
import EmailDiscoveryPage from './pages/crm/EmailDiscoveryPage.jsx'
import EmailReviewPage from './pages/crm/EmailReviewPage.jsx'
import EmailStudioPage from './pages/crm/EmailStudioPage.jsx'
import EmailTrackingPage from './pages/crm/EmailTrackingPage.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<CrmLayout />}>
          <Route path={SEARCH_PATH} element={<BusinessSearchPage />} />
          <Route path="/business-analysis/:businessId" element={<BusinessAnalysisPage />} />
          <Route path="/email-discovery/:businessId" element={<EmailDiscoveryPage />} />
          <Route path="/email-studio/:businessId" element={<EmailStudioPage />} />
          <Route path="/email-review/:businessId" element={<EmailReviewPage />} />
          <Route path="/email-tracking/:businessId" element={<EmailTrackingPage />} />
        </Route>
        <Route path="*" element={<Navigate to={SEARCH_PATH} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
