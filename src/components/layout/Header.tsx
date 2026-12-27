import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router';
import {
  LayoutDashboard,
  Calendar,
  FolderKanban,
  Users,
  Settings,
  LogOut,
  Plus,
  ChevronDown,
  UserPlus,
} from 'lucide-react';
import { useAuth, useWorkspace } from '@/lib/auth';

/**
 * NAV-001 — Desktop & Mobile Header
 * Desktop: workspace identity | primary nav | account/actions
 * Mobile: lightweight — no duplication of bottom nav, workspace identity remains
 * Quick Create: Single "+ New" dropdown for Project / Client creation across viewports
 */

const navLinks = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban, end: false },
  { to: '/calendar', label: 'Schedule', icon: Calendar, end: false },
  { to: '/clients', label: 'Clients', icon: Users, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
] as const;

export const Header: React.FC = () => {
  const { signOut, user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const userInitial = (user?.user_metadata?.full_name || user?.email || 'U')
    .charAt(0)
    .toUpperCase();
  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Studio Owner';

  useEffect(() => {
    if (!isCreateOpen) return;
    const menuItems = () => Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') ?? []);
    menuItems()[0]?.focus();
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsCreateOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsCreateOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'Tab') {
        setIsCreateOpen(false);
        triggerRef.current?.focus();
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) && menuRef.current?.contains(document.activeElement)) {
        const items = menuItems();
        if (!items.length) return;
        e.preventDefault();
        const index = items.findIndex(item => item === document.activeElement);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCreateOpen]);

  return (
    <header
      className="sticky top-0 z-40 w-full border-b border-border-subtle bg-surface-elevated"
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Workspace Identity */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {/* Wordmark — text-only, no camera cliché */}
          <div
            className="flex h-7 w-7 items-center justify-center rounded-md text-primary-foreground text-sm font-semibold shrink-0"
            style={{ background: 'var(--color-primary)' }}
            aria-hidden="true"
          >
            L
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-text-primary leading-tight truncate">
              {currentWorkspace?.name || 'Lumina Studio'}
            </span>
            <span className="hidden sm:block text-xs text-text-muted leading-tight truncate">
              Photography workspace
            </span>
          </div>
        </div>

        {/* NAV-003 — Desktop Primary Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 shrink-0"
        >
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-2 rounded-md px-3 h-10 text-sm font-medium',
                    'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isActive
                      ? 'bg-primary-subtle text-primary-text font-medium'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface-muted',
                  ].join(' ')
                }
                style={{ transitionDuration: 'var(--duration-fast)' }}
              >
                <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{link.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Contextual Actions & User Account */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Quick Create Dropdown — unified action trigger across desktop & mobile */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              ref={triggerRef}
              data-testid="header-create-trigger"
              aria-controls={isCreateOpen ? 'header-create-menu' : undefined}
              aria-expanded={isCreateOpen}
              aria-haspopup="menu"
              onClick={() => setIsCreateOpen((prev) => !prev)}
              className="motion-press inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-primary-border bg-primary-subtle text-primary-text min-h-11 md:min-h-8 px-2.5 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:bg-primary/10 transition-colors"
              title="Create new project or client"
              aria-label="Create new"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>New</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-150 ${isCreateOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {isCreateOpen && (
              <div
                id="header-create-menu"
                role="menu"
                aria-orientation="vertical"
                aria-label="Create new"
                data-testid="header-create-menu"
                className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-border-subtle bg-surface-elevated p-1 shadow-lg z-50 animate-in fade-in zoom-in-95 duration-100 origin-top-right"
              >
                <button
                  type="button"
                  data-testid="header-new-project-item"
                  role="menuitem"
                  onClick={() => {
                    setIsCreateOpen(false);
                    navigate('/projects/new');
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 min-h-11 rounded-lg px-2.5 py-2 text-xs font-medium text-text-primary hover:bg-surface-muted transition-colors text-left"
                >
                  <FolderKanban className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
                  <span>New Project</span>
                </button>
                <button
                  type="button"
                  data-testid="header-new-client-item"
                  role="menuitem"
                  onClick={() => {
                    setIsCreateOpen(false);
                    navigate('/clients/new');
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 min-h-11 rounded-lg px-2.5 py-2 text-xs font-medium text-text-primary hover:bg-surface-muted transition-colors text-left"
                >
                  <UserPlus className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
                  <span>Add Client</span>
                </button>
              </div>
            )}
          </div>

          {/* User identity chip */}
          <div className="flex items-center gap-1.5">
            <div
              className="hidden xl:flex h-10 items-center gap-2 px-2 text-xs font-medium text-text-secondary"
              title={user?.email || 'Authenticated user'}
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-primary-foreground text-xs font-medium"
                style={{ background: 'var(--color-primary)' }}
                aria-hidden="true"
              >
                {userInitial}
              </span>
              <span className="max-w-[120px] truncate text-text-primary">{userName}</span>
            </div>

            <button
              type="button"
              data-testid="header-signout-button"
              onClick={() => signOut()}
              aria-label="Sign out of Lumina"
              title="Sign out"
              className="flex h-11 w-11 md:h-8 md:w-8 cursor-pointer items-center justify-center rounded-md text-text-muted border border-transparent hover:border-status-danger-border hover:bg-status-danger-subtle hover:text-status-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{ transitionDuration: 'var(--duration-fast)' }}
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
