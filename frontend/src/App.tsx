import { Link, Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { PageHeader } from './components/PageHeader';
import { AuthGate } from './features/auth/AuthGate';
import { ContactPage } from './features/contacts/ContactPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ContactsPage } from './features/contacts/ContactsPage';
import { DealPage } from './features/deals/DealPage';
import { DealsPage } from './features/deals/DealsPage';
import { OrganizationPage } from './features/organizations/OrganizationPage';
import { OrganizationsPage } from './features/organizations/OrganizationsPage';
import { PipelinePage } from './features/pipeline/PipelinePage';

function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="panel state-panel">
        <p className="state-text">There's no page at this address.</p>
        <Link to="/" className="back-link">
          Go to the dashboard
        </Link>
      </div>
    </>
  );
}

export function App() {
  return (
    <AuthGate>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="organizations" element={<OrganizationsPage />} />
          <Route path="organizations/:id" element={<OrganizationPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="contacts/:id" element={<ContactPage />} />
          <Route path="deals" element={<DealsPage />} />
          <Route path="deals/:id" element={<DealPage />} />
          <Route path="pipeline" element={<PipelinePage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthGate>
  );
}
