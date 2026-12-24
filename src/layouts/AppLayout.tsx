import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BarChart3, LayoutGrid, LogOut, Menu, MessageSquareWarning, Monitor, Moon, PanelLeftClose, Search, Sun, User as UserIcon, type LucideIcon } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { AppSidebar } from '@/components/AppSidebar'
import { ToolErrorBoundary } from '@/components/ToolErrorBoundary'
import { FeedbackProvider } from '@/components/feedback/FeedbackProvider'
import { SearchProvider } from '@/components/search/SearchProvider'
import { PinToggle } from '@/components/search/PinToggle'
import { useSearch } from '@/components/search/search-context'
import { canonicalPath, isToolPath, recordVisit, setUsageUser } from '@/lib/usage'
import { useAuth } from '@/hooks/useAuth'
import { useFeedback } from '@/hooks/useFeedback'
import { useDismiss } from '@/hooks/useClickOutside'
import { useTheme } from '@/hooks/useTheme'
import { SUPPORTED_LANGUAGES, normalizeLanguage, type Language } from '@/i18n'
import { THEME_PREFERENCES, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/cn'

/**
 * Signed-in shell: a persistent tool rail on the left, a dense top bar for
 * account controls. Navigation lives entirely in the rail, so the bar stays
 * empty of links and the content column runs the full remaining width. The
 * rail can be hidden outright, and the bar's first button brings it back.
 */
const COLLAPSED_KEY = 'patholytics.sidebar.v1'
/** Tailwind's `lg` breakpoint — where the drawer becomes the static rail. */
const DESKTOP_QUERY = '(min-width: 64rem)'

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === 'collapsed'
  } catch {
    return false
  }
}

function useDesktop(): boolean {
  const [desktop, setDesktop] = useState(() => (typeof window === 'undefined' ? true : window.matchMedia(DESKTOP_QUERY).matches))
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY)
    const onChange = () => setDesktop(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return desktop
}

export function AppLayout() {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const { user } = useAuth()
  const desktop = useDesktop()
  const currentPath = canonicalPath(pathname, search)

  // Recentes, fixados e contadores são da pessoa logada; cada troca de tela é uma visita.
  useEffect(() => {
    setUsageUser(user?.uid ?? null)
  }, [user?.uid])
  useEffect(() => {
    if (user) recordVisit(currentPath)
  }, [user, currentPath])
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  // Read synchronously so a hidden rail does not flash open on load.
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const toggleCollapsed = useCallback(() => {
    setCollapsed((value) => {
      const next = !value
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? 'collapsed' : 'expanded')
      } catch {
        // sem persistência a escolha vale só para esta sessão
      }
      return next
    })
  }, [])

  // One button, two jobs: opens the drawer on small screens, toggles the rail on large ones.
  const menuLabel = desktop ? t(collapsed ? 'nav.expandMenu' : 'nav.collapseMenu') : t('nav.openMenu')
  const onMenuButton = () => {
    if (desktop) toggleCollapsed()
    else setMenuOpen(true)
  }

  return (
    <FeedbackProvider>
    <SearchProvider>
    <div className="flex min-h-dvh bg-ground">
      <AppSidebar open={menuOpen} onClose={closeMenu} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-ground/85 backdrop-blur-sm">
          <div className="shell flex h-14 items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onMenuButton}
                aria-label={menuLabel}
                title={desktop ? menuLabel : undefined}
                aria-expanded={desktop ? !collapsed : menuOpen}
                className="-ml-1.5 flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-1.5 text-ink-muted transition-colors hover:bg-elevated hover:text-ink lg:h-9"
              >
                <Menu className="size-5 lg:hidden" aria-hidden />
                {collapsed ? (
                  // Menu escondido: um "☰ Menu" explícito, para a pessoa saber como trazê-lo de volta.
                  <span className="hidden items-center gap-1.5 lg:flex">
                    <Menu className="size-5" aria-hidden />
                    <span className="text-sm">{t('nav.menu')}</span>
                  </span>
                ) : (
                  <PanelLeftClose className="hidden size-5 lg:block" aria-hidden />
                )}
              </button>
              <Link to="/dashboard" aria-label={t('common.appName')} className={cn(!collapsed && 'lg:hidden')}>
                <Logo labelClassName="hidden min-[400px]:inline" />
              </Link>
            </div>

            <div className="flex min-w-0 flex-1 justify-center px-1 sm:px-4">
              <SearchButton />
            </div>

            <div className="flex items-center gap-1">
              {isToolPath(currentPath) && <PinToggle path={currentPath} label className="max-sm:size-11 max-sm:px-0" />}
              <ReportProblemButton />
              <AccountMenu />
            </div>
          </div>
        </header>

        <main className="flex-1">
          <ToolErrorBoundary resetKey={pathname}>
            <Outlet />
          </ToolErrorBoundary>
        </main>
      </div>
    </div>
    </SearchProvider>
    </FeedbackProvider>
  )
}

/** Abre a busca global; no celular vira só a lupa. */
function SearchButton() {
  const { t } = useTranslation()
  const { openSearch } = useSearch()
  return (
    <button
      type="button"
      onClick={() => openSearch()}
      aria-label={t('search.open')}
      className="flex size-11 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-elevated hover:text-ink md:h-9 md:w-full md:max-w-md md:justify-start md:gap-2 md:border md:border-line md:bg-surface md:px-3 md:hover:border-line-strong"
    >
      <Search className="size-4 shrink-0" aria-hidden />
      <span className="hidden flex-1 truncate text-left text-sm text-ink-faint md:inline">{t('search.placeholderShort')}</span>
    </button>
  )
}

/** Atalho global: relata o erro da tela em que a pessoa está. */
function ReportProblemButton() {
  const { t } = useTranslation()
  const { report } = useFeedback()
  return (
    <button
      type="button"
      onClick={() => report()}
      title={t('feedback.title')}
      className="flex size-11 items-center justify-center gap-1.5 rounded-md text-sm text-ink-muted transition-colors hover:bg-elevated hover:text-ink sm:size-auto sm:px-2.5 sm:py-2"
    >
      <MessageSquareWarning className="size-4" aria-hidden />
      <span className="hidden sm:inline">{t('feedback.button')}</span>
      <span className="sr-only sm:hidden">{t('feedback.button')}</span>
    </button>
  )
}

function initialsOf(name: string, email: string | null): string {
  const source = name.trim() || email?.split('@')[0] || '?'
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  const letters = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : source.slice(0, 2)
  return letters.toUpperCase()
}

const THEME_ICONS: Record<ThemePreference, LucideIcon> = { light: Sun, dark: Moon, system: Monitor }
const LANGUAGE_SHORT: Record<Language, string> = { en: 'EN', 'pt-BR': 'PT' }

/** Uma linha do menu com um seletor segmentado (tema, idioma). */
function MenuSegment<T extends string>({
  label,
  options,
  value,
  onChange,
  render,
}: {
  label: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  render: (option: T) => { content: ReactNode; title: string }
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2">
      <span className="text-sm text-ink-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-md border border-line bg-surface p-0.5">
        {options.map((option) => {
          const { content, title } = render(option)
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={option === value}
              title={title}
              aria-label={title}
              onClick={() => onChange(option)}
              className={cn(
                'flex h-7 min-w-7 items-center justify-center rounded px-1.5 text-xs font-medium transition-colors',
                option === value ? 'bg-elevated text-ink shadow-sm' : 'text-ink-faint hover:text-ink',
              )}
            >
              {content}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function AccountMenu() {
  const { t, i18n } = useTranslation()
  const { user, profile, signOut, updateProfile } = useAuth()
  const { preference, setPreference } = useTheme()
  const language = normalizeLanguage(i18n.language)

  // Mesmo comportamento do seletor do site: troca na hora e grava no perfil.
  const changeLanguage = async (next: Language) => {
    if (next === language) return
    await i18n.changeLanguage(next)
    try {
      await updateProfile({ language: next })
    } catch (error) {
      console.error('Failed to persist language preference', error)
    }
  }
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => setOpen(false), [])
  useDismiss(containerRef, open, close)

  const displayName = profile?.displayName || user?.displayName || ''
  const email = user?.email ?? null

  const handleSignOut = async () => {
    setOpen(false)
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex min-h-11 items-center gap-2 rounded-md py-1 pl-1 pr-1.5 transition-colors hover:bg-elevated sm:min-h-0"
      >
        <span className="flex size-7 items-center justify-center rounded-full border border-accent/30 bg-accent-soft text-[0.6875rem] font-semibold text-accent-ink">
          {initialsOf(displayName, email)}
        </span>
        <span className="hidden max-w-32 truncate text-sm text-ink-muted sm:inline">
          {displayName || email}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1.5 w-[min(16.5rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-line bg-elevated shadow-pop"
        >
          <div className="border-b border-line px-3 py-3">
            <p className="truncate text-sm font-medium text-ink">{displayName || '—'}</p>
            <p className="truncate text-xs text-ink-faint">{email}</p>
          </div>

          <div className="py-1">
            <Link
              to="/profile"
              role="menuitem"
              onClick={close}
              className="flex items-center gap-2 px-3 py-2.5 text-sm text-ink-muted transition-colors hover:bg-raised hover:text-ink"
            >
              <UserIcon className="size-4" aria-hidden />
              {t('nav.profile')}
            </Link>
            <Link
              to="/profile?tab=stats"
              role="menuitem"
              onClick={close}
              className="flex items-center gap-2 px-3 py-2.5 text-sm text-ink-muted transition-colors hover:bg-raised hover:text-ink"
            >
              <BarChart3 className="size-4" aria-hidden />
              {t('profile.tabs.stats')}
            </Link>
            <Link
              to="/"
              role="menuitem"
              onClick={close}
              className="flex items-center gap-2 px-3 py-2.5 text-sm text-ink-muted transition-colors hover:bg-raised hover:text-ink"
            >
              <LayoutGrid className="size-4" aria-hidden />
              {t('nav.backToSite')}
            </Link>
          </div>

          <div className="border-t border-line py-1">
            <MenuSegment
              label={t('common.theme')}
              options={THEME_PREFERENCES}
              value={preference}
              onChange={setPreference}
              render={(option) => {
                const Icon = THEME_ICONS[option]
                return { content: <Icon className="size-3.5" aria-hidden />, title: t(`theme.${option}`) }
              }}
            />
            <MenuSegment
              label={t('common.language')}
              options={SUPPORTED_LANGUAGES}
              value={language}
              onChange={(next) => void changeLanguage(next)}
              render={(option) => ({ content: LANGUAGE_SHORT[option], title: t(`languages.${option}`) })}
            />
          </div>

          <div className="border-t border-line py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleSignOut()}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-ink-muted transition-colors hover:bg-raised hover:text-danger"
            >
              <LogOut className="size-4" aria-hidden />
              {t('nav.logout')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
