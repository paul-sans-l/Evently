import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { AuthProvider } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import AuthModal from './components/AuthModal.jsx';
import HomePage from './pages/HomePage.jsx';
import EventDetailPage from './pages/EventDetailPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import OrganizerPage from './pages/OrganizerPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen flex flex-col bg-[#fafafc]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/events/:slug" element={<EventDetailPage />} />
              <Route path="/bookings" element={<DashboardPage />} />
              <Route path="/organizer" element={<OrganizerPage />} />
            </Routes>
          </main>
          <footer className="no-print border-t border-slate-200 bg-white">
            <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:px-6 lg:px-8">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Sparkles className="h-4 w-4 text-rose-500" />
                Evently Marketplace — Live Events &amp; Verified QR Ticketing
              </div>
              <div>
                Atomic ticket reservation · Unique per-ticket QR codes · Organizer Studio
              </div>
            </div>
          </footer>
          <AuthModal />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
