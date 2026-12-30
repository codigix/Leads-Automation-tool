import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from './components/layout/MainLayout.jsx'
import { LeadsProvider } from './context/LeadsContext.jsx'
import DashboardPage from './pages/dashboard/DashboardPage.jsx'
import EmailFinderPage from './pages/email-finder/EmailFinderPage.jsx'
import LeadGenerationPage from './pages/lead-generation/LeadGenerationPage.jsx'
import LeadsPage from './pages/leads/LeadsPage.jsx'

export default function App() {
  return (
    <LeadsProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/lead-generation" element={<LeadGenerationPage />} />
            <Route path="/email-finder" element={<EmailFinderPage />} />
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </LeadsProvider>
  )
}
