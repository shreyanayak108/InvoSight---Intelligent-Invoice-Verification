import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useInvoSight } from '../context/InvoSightContext.tsx';
import { SAMPLE_DOCUMENTS } from '../shared/sampleDocuments.ts';
import type { PageId } from '../shared/types.ts';
import { formatMoney } from '../shared/validation.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

interface NavItem {
  id: PageId;
  label: string;
  breadcrumb: string;
  Icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', breadcrumb: 'Overview', Icon: LayoutDashboard },
  { id: 'extraction', label: 'Document Extraction', breadcrumb: 'Extraction Workspace', Icon: FileText },
  { id: 'history', label: 'Document History', breadcrumb: 'History', Icon: Clock },
  { id: 'reports', label: 'Validation Reports', breadcrumb: 'Validation Reports', Icon: FileCheck2 },
  { id: 'analytics', label: 'Accuracy Analytics', breadcrumb: 'Accuracy Analytics', Icon: BarChart3 },
  { id: 'samples', label: 'Sample Documents', breadcrumb: 'Sample Library (15)', Icon: FileSpreadsheet },
  { id: 'settings', label: 'Security & Settings', breadcrumb: 'Security & Settings', Icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activePage,
    setActivePage,
    documents,
    health,
    healthLoading,
    globalSearch,
    setGlobalSearch,
    openDocumentInPage,
    openSampleInExtraction,
  } = useInvoSight();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const currentNav = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { docs: [], samples: [] };

    const docs = documents
      .filter((d) => {
        const hay = [
          d.fileName,
          d.data.vendor.name,
          d.data.documentInfo.documentNumber,
          d.validation.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 4);

    const samples = SAMPLE_DOCUMENTS.filter((s) =>
      `${s.code} ${s.title} ${s.category} ${s.expectedStatus}`.toLowerCase().includes(q),
    ).slice(0, 4);

    return { docs, samples };
  }, [documents, globalSearch]);

  const reviewCount = useMemo(
    () => documents.filter((d) => d.validation.status !== 'VALID').length,
    [documents],
  );

  const geminiBadge = useMemo(() => {
    if (healthLoading) {
      return { label: 'Checking Gemini', tone: 'text-[#525B6E]' };
    }
    if (!health?.configured) {
      return { label: 'Offline Mode', tone: 'text-[#A96B11]' };
    }
    if (health.quotaExceeded) {
      return { label: 'Gemini Quota Paused', tone: 'text-[#A96B11]' };
    }
    return { label: 'Gemini Connected', tone: 'text-[#0B8A7D]' };
  }, [health, healthLoading]);

  const handleNavClick = (id: PageId) => {
    setActivePage(id);
    setMobileOpen(false);
  };

  const sidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full bg-[#0B1020] text-white select-none">
      {/* Brand header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#222A40] shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="flex items-center gap-3 text-left min-w-0 focus-visible:outline-[#00C6AE]"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#00C6AE] to-[#008A78] flex items-center justify-center shrink-0 shadow-sm">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M5 4.5C5 3.67 5.67 3 6.5 3H14.5L19 7.5V19.5C19 20.33 18.33 21 17.5 21H6.5C5.67 21 5 20.33 5 19.5V4.5Z"
                stroke="#0B1020"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M8.5 13.5L11 16L15.5 11"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <div className="font-display font-bold text-[15px] tracking-tight text-white leading-tight truncate">
                InvoSight
              </div>
              <div className="text-[11px] text-[#8E99B2] leading-tight truncate mt-0.5">
                Intelligent Invoice Verification
              </div>
            </div>
          )}
        </button>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-md text-[#8E99B2] hover:text-white hover:bg-[#151B2D] transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-md text-[#8E99B2] hover:text-white hover:bg-[#151B2D] transition-colors shrink-0"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main Navigation">
        {NAV_ITEMS.map((item) => {
          const isActive = activePage === item.id;
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              title={collapsed && !isMobileDrawer ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors duration-150 whitespace-nowrap ${
                isActive
                  ? 'bg-[#222A40] text-white'
                  : 'text-[#9BA5BC] hover:text-white hover:bg-[#151B2D]'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#00C6AE]' : 'text-[#8E99B2]'
                }`}
                aria-hidden="true"
              />
              {(!collapsed || isMobileDrawer) && (
                <span className="truncate flex-1 text-left">{item.label}</span>
              )}
              {(!collapsed || isMobileDrawer) && item.id === 'reports' && reviewCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-[#E9B568]">
                  {reviewCount}
                </span>
              )}
              {(!collapsed || isMobileDrawer) && item.id === 'history' && documents.length > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-[#8E99B2]">
                  {documents.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom readiness summary */}
      {(!collapsed || isMobileDrawer) && (
        <div className="p-4 border-t border-[#222A40] bg-[#151B2D]/70 text-xs space-y-2 shrink-0">
          <div className="flex items-center justify-between text-[#CBD5E8]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00C6AE]" />
              Local Validator
            </span>
            <span className="font-mono text-[11px] text-[#48E0B4]">Ready</span>
          </div>
          <div className="flex items-center justify-between text-[#8E99B2]">
            <span>Sample Corpus</span>
            <span className="font-mono tabular-nums text-[#CBD5E8]">15 files</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F5F0] text-[#0B1020]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#222A40] sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0B1020]/70 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[270px] max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E5E3DC] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-[#10131D] hover:bg-[#F5F4F0] transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11.5px] text-[#525B6E] flex items-center gap-1.5 truncate">
                <span>InvoSight</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#10131D] font-medium truncate">{currentNav.breadcrumb}</span>
              </div>
              <h1 className="font-display text-[15px] sm:text-base font-semibold text-[#10131D] truncate leading-snug">
                {currentNav.label}
              </h1>
            </div>
          </div>

          {/* Search & Service Status */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Global Document Search */}
            <div className="relative hidden md:block w-64 lg:w-72">
              <Search
                className="w-4 h-4 text-[#525B6E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search vendor, invoice #, sample..."
                aria-label="Global document search"
                className="w-full h-9 pl-9 pr-3 text-sm bg-[#F5F4F0] border border-[#E5E3DC] rounded-lg text-[#10131D] placeholder:text-[#525B6E] focus:bg-white focus:border-[#0B8A7D] transition-colors"
              />

              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute right-0 mt-1.5 w-96 bg-white border border-[#E5E3DC] rounded-lg shadow-lg overflow-hidden z-40">
                  {searchResults.docs.length === 0 && searchResults.samples.length === 0 ? (
                    <div className="p-4 text-xs text-[#525B6E]">
                      No processed documents or samples match “{globalSearch}”.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E5E3DC] max-h-80 overflow-y-auto">
                      {searchResults.docs.length > 0 && (
                        <div className="p-2">
                          <div className="px-2 py-1 text-[11px] font-medium text-[#525B6E]">
                            Processed Documents
                          </div>
                          {searchResults.docs.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onMouseDown={() => {
                                openDocumentInPage(doc.id, 'reports');
                                setGlobalSearch('');
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[#F5F4F0] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[#10131D] truncate">
                                  {doc.data.vendor.name || doc.fileName}
                                </div>
                                <div className="text-[11px] text-[#525B6E] font-mono tabular-nums truncate">
                                  {doc.data.documentInfo.documentNumber || 'Receipt'} ·{' '}
                                  {formatMoney(
                                    doc.data.financials.grandTotal,
                                    doc.data.documentInfo.currency,
                                  )}
                                </div>
                              </div>
                              <StatusIndicator status={doc.validation.status} compact />
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.samples.length > 0 && (
                        <div className="p-2">
                          <div className="px-2 py-1 text-[11px] font-medium text-[#525B6E]">
                            Sample Library
                          </div>
                          {searchResults.samples.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onMouseDown={() => {
                                openSampleInExtraction(s.id);
                                setGlobalSearch('');
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[#F5F4F0] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[#10131D] truncate">
                                  {s.code} · {s.title}
                                </div>
                                <div className="text-[11px] text-[#525B6E] truncate">
                                  {s.category}
                                </div>
                              </div>
                              <StatusIndicator status={s.expectedStatus} compact />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Real Gemini Service Status Button */}
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#E5E3DC] hover:bg-[#F5F4F0] transition-colors whitespace-nowrap shrink-0"
              title="Inspect Gemini service & security configuration"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#6A5BD6]" aria-hidden="true" />
              <span className={geminiBadge.tone}>{geminiBadge.label}</span>
            </button>

            {/* Primary CTA */}
            {activePage !== 'extraction' && (
              <button
                type="button"
                onClick={() => setActivePage('extraction')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1020] hover:bg-[#151B2D] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 text-[#00C6AE] shrink-0" aria-hidden="true" />
                <span>Upload Invoice</span>
              </button>
            )}
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
