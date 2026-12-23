import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Search,
  Bell,
  ChevronRight,
  Settings,
  FileDown,
  UploadCloud,
  Check,
  X,
} from 'lucide-react';
import type { PageId, WorkspaceNotification, WorkspaceSettings } from '../../types/analytics';
import { NAV_ITEMS } from './Sidebar';
import { ENGINEER_AVATAR_SRC } from '../ui/LuxePrimitives';

export function TopHeader({
  activePage,
  searchQuery,
  onSearchChange,
  notifications,
  onMarkAllRead,
  onClearNotifications,
  onNavigate,
  onOpenMobileMenu,
  settings,
  hasDataset,
}: {
  activePage: PageId;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  notifications: WorkspaceNotification[];
  onMarkAllRead: () => void;
  onClearNotifications: () => void;
  onNavigate: (page: PageId) => void;
  onOpenMobileMenu: () => void;
  settings: WorkspaceSettings;
  hasDataset: boolean;
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const initials = settings.analystName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header className="sticky top-0 z-20 bg-[#FFF9FC]/88 backdrop-blur-md border-b border-[#F0E3EA] px-4 md:px-7 h-[72px] flex items-center justify-between gap-4">
      {/* Left: Title & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden p-2 rounded-xl bg-white border border-[#F0E3EA] text-[#493344] hover:bg-[#FCE7F3] cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-[11.5px] text-[#8D7B87] leading-none mb-1">
            <span>Workspace</span>
            <ChevronRight className="w-3 h-3 text-[#D9A7B8]" />
            <span className="text-[#BE6B91] font-medium truncate">{currentNav.shortLabel}</span>
          </div>
          <h1 className="text-base md:text-[19px] font-semibold text-[#493344] leading-tight tracking-tight truncate">
            {currentNav.label}
          </h1>
        </div>
      </div>

      {/* Right: Search, Notifications, Profile */}
      <div className="flex items-center gap-2.5 md:gap-3 shrink-0">
        {/* Global search */}
        <div className="hidden lg:flex items-center relative w-64 xl:w-72">
          <Search className="w-4 h-4 text-[#A6929F] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search rows, metrics, insights..."
            aria-label="Search workspace"
            className="w-full h-10 pl-10 pr-8 rounded-xl bg-white border border-[#F0E3EA] text-sm text-[#493344] placeholder:text-[#A6929F] focus:border-[#E879A9] focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 p-1 text-[#8D7B87] hover:text-[#493344] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="View analysis notifications"
            className="relative w-10 h-10 rounded-xl bg-white border border-[#F0E3EA] hover:border-[#D9A7B8] hover:bg-[#FCE7F3]/40 flex items-center justify-center text-[#493344] cursor-pointer transition-colors"
          >
            <Bell className="w-[18px] h-[18px]" strokeWidth={1.8} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E879A9] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-[#F0E3EA] shadow-[0_18px_42px_-12px_rgba(73,51,68,0.18)] overflow-hidden animate-luxe-enter z-40">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#F0E3EA]">
                <span className="text-sm font-semibold text-[#493344]">Analysis Log</span>
                <div className="flex items-center gap-3 text-xs">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="inline-flex items-center gap-1 text-[#BE6B91] hover:text-[#493344] font-medium cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark read
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearNotifications}
                      className="text-[#8D7B87] hover:text-[#493344] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#F5EAF0]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#8D7B87]">
                    No analysis events yet. Upload a dataset or apply filters to record activity here.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`px-4 py-3 text-left transition-colors ${
                        n.read ? 'bg-white' : 'bg-[#FFF5FA]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#493344]">{n.title}</span>
                        <span className="text-[10.5px] text-[#8D7B87] shrink-0 tabular-nums">
                          {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#8D7B87] leading-relaxed">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-xl bg-white border border-[#F0E3EA] hover:border-[#D9A7B8] cursor-pointer transition-colors"
          >
            {!avatarFailed ? (
              <img
                src={ENGINEER_AVATAR_SRC}
                alt={settings.analystName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[#F0E3EA]"
              />
            ) : (
              <span className="w-8 h-8 rounded-lg bg-[#FCE7F3] text-[#BE6B91] text-xs font-semibold flex items-center justify-center shrink-0">
                {initials || 'VE'}
              </span>
            )}
            <div className="hidden sm:block text-left leading-tight">
              <div className="text-xs font-semibold text-[#493344] max-w-[120px] truncate">
                {settings.analystName}
              </div>
              <div className="text-[10.5px] text-[#8D7B87] max-w-[120px] truncate">
                {settings.labName}
              </div>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#F0E3EA] shadow-[0_18px_42px_-12px_rgba(73,51,68,0.18)] p-1.5 animate-luxe-enter z-40">
              <button
                type="button"
                onClick={() => {
                  onNavigate('upload');
                  setProfileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#493344] hover:bg-[#FCE7F3]/60 cursor-pointer transition-colors"
              >
                <UploadCloud className="w-4 h-4 text-[#BE6B91]" />
                <span>{hasDataset ? 'Replace Dataset' : 'Upload Dataset'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('reports');
                  setProfileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#493344] hover:bg-[#FCE7F3]/60 cursor-pointer transition-colors"
              >
                <FileDown className="w-4 h-4 text-[#BE6B91]" />
                <span>Reports & Export</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('settings');
                  setProfileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#493344] hover:bg-[#FCE7F3]/60 cursor-pointer transition-colors"
              >
                <Settings className="w-4 h-4 text-[#BE6B91]" />
                <span>Workspace Settings</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
