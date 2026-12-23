import { Route, Routes } from 'react-router';
import { NavBar } from './components/NavBar.jsx';
import { NoticesProvider } from './notices/NoticesContext.jsx';
import { ProtectedRoute } from './auth/ProtectedRoute.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.jsx';
import { ResetPasswordPage } from './pages/ResetPasswordPage.jsx';
import { PrivacyPage } from './pages/PrivacyPage.jsx';
import { DirectoryPage } from './pages/DirectoryPage.jsx';
import { FacilityDetailPage } from './pages/FacilityDetailPage.jsx';
import { BookPage } from './pages/BookPage.jsx';
import { MyBookingsPage } from './pages/MyBookingsPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { EventsPage } from './pages/EventsPage.jsx';
import { EventPage } from './pages/EventPage.jsx';
import { AdminEventsPage } from './pages/AdminEventsPage.jsx';
import { AdminEventPage } from './pages/AdminEventPage.jsx';
import { AccountPage } from './pages/AccountPage.jsx';
import { NoticesPage } from './pages/NoticesPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { AdminFacilitiesPage } from './pages/AdminFacilitiesPage.jsx';
import { AdminFacilityEditPage } from './pages/AdminFacilityEditPage.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { AdminLogPage } from './pages/AdminLogPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <NoticesProvider>
      <NavBar />
      <main className="container">
        <Routes>
          <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/facilities" element={<ProtectedRoute><DirectoryPage /></ProtectedRoute>} />
          <Route path="/facilities/:id" element={<ProtectedRoute><FacilityDetailPage /></ProtectedRoute>} />
          <Route path="/facilities/:id/book" element={<ProtectedRoute><BookPage /></ProtectedRoute>} />
          <Route path="/my-bookings" element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>} />
          <Route path="/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
          <Route path="/events/:id" element={<ProtectedRoute><EventPage /></ProtectedRoute>} />
          <Route path="/notices" element={<ProtectedRoute><NoticesPage /></ProtectedRoute>} />
          <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminPage /></ProtectedRoute>} />
          <Route path="/admin/facilities" element={<ProtectedRoute roles={['admin']}><AdminFacilitiesPage /></ProtectedRoute>} />
          <Route path="/admin/facilities/:id" element={<ProtectedRoute roles={['admin']}><AdminFacilityEditPage /></ProtectedRoute>} />
          <Route path="/admin/events" element={<ProtectedRoute roles={['admin']}><AdminEventsPage /></ProtectedRoute>} />
          <Route path="/admin/events/new" element={<ProtectedRoute roles={['admin']}><AdminEventPage /></ProtectedRoute>} />
          <Route path="/admin/events/:id" element={<ProtectedRoute roles={['admin']}><AdminEventPage /></ProtectedRoute>} />
          <Route path="/admin/dashboard" element={<ProtectedRoute roles={['admin']}><AdminDashboardPage /></ProtectedRoute>} />
          <Route path="/admin/log" element={<ProtectedRoute roles={['admin']}><AdminLogPage /></ProtectedRoute>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </NoticesProvider>
  );
}
