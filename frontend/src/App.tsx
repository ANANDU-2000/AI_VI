import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import Admin from './pages/Admin';
import AlgorithmDetail from './pages/AlgorithmDetail';
import Algorithms from './pages/Algorithms';
import Dashboard from './pages/Dashboard';
import InspectionDashboard from './pages/InspectionDashboard';
import Reports from './pages/Reports';
import Tickets from './pages/Tickets';
import Validation from './pages/Validation';

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/input" element={<InspectionDashboard />} />
            <Route path="/detection" element={<Navigate to="/input" replace />} />
            <Route path="/tickets" element={<Tickets />} />
            <Route path="/algorithms" element={<Algorithms />} />
            <Route path="/algorithms/:id" element={<AlgorithmDetail />} />
            <Route path="/validation" element={<Validation />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
