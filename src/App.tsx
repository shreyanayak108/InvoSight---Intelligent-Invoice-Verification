import { Suspense, lazy } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppShell } from './components/Layout.tsx';
import { InvoSightProvider, useInvoSight } from './context/InvoSightContext.tsx';

const OverviewPage = lazy(() => import('./pages/OverviewPage.tsx'));
const ExtractionPage = lazy(() => import('./pages/ExtractionPage.tsx'));
const HistoryPage = lazy(() => import('./pages/HistoryPage.tsx'));
const ValidationReportsPage = lazy(() => import('./pages/ValidationReportsPage.tsx'));
const AccuracyAnalyticsPage = lazy(() => import('./pages/AccuracyAnalyticsPage.tsx'));
const SampleDocumentsPage = lazy(() => import('./pages/SampleDocumentsPage.tsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.tsx'));

function PageSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading view">
      <div className="h-8 w-64 bg-[#E5E3DC] rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-28 bg-white border border-[#E5E3DC] rounded-xl" />
        ))}
      </div>
      <div className="h-72 bg-white border border-[#E5E3DC] rounded-xl" />
    </div>
  );
}

function ActivePageView() {
  const { activePage } = useInvoSight();

  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activePage}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {activePage === 'overview' && <OverviewPage />}
          {activePage === 'extraction' && <ExtractionPage />}
          {activePage === 'history' && <HistoryPage />}
          {activePage === 'reports' && <ValidationReportsPage />}
          {activePage === 'analytics' && <AccuracyAnalyticsPage />}
          {activePage === 'samples' && <SampleDocumentsPage />}
          {activePage === 'settings' && <SettingsPage />}
        </motion.div>
      </AnimatePresence>
    </Suspense>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <InvoSightProvider>
        <AppShell>
          <ActivePageView />
        </AppShell>
      </InvoSightProvider>
    </MotionConfig>
  );
}
