/* ==========================================================================
   Dashboard.tsx — a home do app logado. Não repete a barra lateral: ela
   leva às ferramentas; a home leva ao que está DENTRO delas. Busca global,
   as telas fixadas, o que se abriu por último e as novidades. A grade de
   todas as ferramentas continua, recolhida no fim, para quem quer passear.
   ========================================================================== */

import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronDown, Clock, Info, Search, Sparkles, Star } from 'lucide-react'
import { ToolCard } from '@/components/ToolCard'
import { Badge } from '@/components/ui/Badge'
import { EntryRow } from '@/components/search/EntryRow'
import { WelcomeTips } from '@/components/search/WelcomeTips'
import { describePath } from '@/components/search/describe'
import { useSearch } from '@/components/search/search-context'
import { NEWS } from '@/data/news'
import { TOOL_CATEGORIES, toolsByCategory } from '@/data/tools'
import { useAuth } from '@/hooks/useAuth'
import { normalizeLanguage } from '@/i18n'
import { relativeTime } from '@/lib/relativeTime'
import { useSearchIndex } from '@/lib/search/useSearchIndex'
import { useUsage } from '@/lib/usage'
import type { ReactNode } from 'react'

import dashboardBanner from '@/assets/dashboard_banner.jpg'

const RECENTS_SHOWN = 6
const NEWS_SHOWN = 4

export default function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user, profile } = useAuth()
  const { openSearch } = useSearch()
  const index = useSearchIndex()
  const { recents, pins } = useUsage()
  const language = normalizeLanguage(i18n.language)

  const firstName = (profile?.displayName || user?.displayName || '').split(' ')[0]

  const pinned = useMemo(() => pins.map((p) => describePath(p.path, index, t)), [pins, index, t])
  const recent = useMemo(
    () => recents.slice(0, RECENTS_SHOWN).map((r) => ({ ...describePath(r.path, index, t), at: r.at })),
    [recents, index, t],
  )
  const dateFormat = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' })

  return (
    <div className="shell py-10">
      <header className="relative flex min-h-[13rem] flex-col justify-center overflow-hidden rounded-2xl border border-line bg-elevated p-6 shadow-sm sm:p-10">
        <div className="relative z-10 w-full max-w-lg">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            {firstName ? t('dashboard.greeting', { name: firstName }) : t('dashboard.greetingFallback')}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-ink-muted">{t('home.subtitle')}</p>

          <button
            type="button"
            onClick={() => openSearch()}
            className="mt-6 flex h-12 w-full items-center gap-3 rounded-lg border border-line-strong bg-surface px-4 text-left shadow-sm transition-colors hover:border-accent/50"
          >
            <Search className="size-5 shrink-0 text-ink-faint" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm text-ink-faint">{t('search.placeholder')}</span>
          </button>
        </div>

        <div
          className="pointer-events-none absolute top-0 right-0 bottom-0 hidden w-[50%] select-none md:block"
          style={{ maskImage: 'linear-gradient(to right, transparent, black 35%)', WebkitMaskImage: 'linear-gradient(to right, transparent, black 35%)' }}
        >
          <img src={dashboardBanner} alt="" className="h-full w-full object-cover opacity-90" draggable={false} />
        </div>
      </header>

      <WelcomeTips />

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel icon={Star} title={t('home.pinnedTitle')}>
          {pinned.length ? (
            <div className="space-y-0.5">
              {pinned.map((row) => (
                <EntryRow key={row.path} {...row} />
              ))}
            </div>
          ) : (
            <Empty>{t('home.pinnedEmpty')}</Empty>
          )}
        </Panel>

        <Panel icon={Clock} title={t('home.recentTitle')}>
          {recent.length ? (
            <div className="space-y-0.5">
              {recent.map((row) => (
                <EntryRow key={row.path} {...row} meta={relativeTime(row.at, language)} />
              ))}
            </div>
          ) : (
            <Empty>{t('home.recentEmpty')}</Empty>
          )}
        </Panel>
      </div>

      <section className="mt-6 rounded-lg border border-line bg-elevated shadow-card">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles className="size-4 text-accent" aria-hidden />
            {t('home.newsTitle')}
          </h2>
          <Link to="/profile?tab=stats" className="text-xs text-ink-muted transition-colors hover:text-ink">
            {t('home.statsLink')}
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {NEWS.slice(0, NEWS_SHOWN).map((item) => {
            const body = (
              <>
                <span className="w-16 shrink-0 whitespace-nowrap text-xs text-ink-faint">{dateFormat.format(new Date(`${item.date}T12:00:00`))}</span>
                <span className="min-w-0 flex-1 text-sm text-ink">{item.title[language] ?? item.title['pt-BR']}</span>
                {item.path && <ArrowRight className="size-4 shrink-0 text-ink-faint transition-colors group-hover:text-accent" aria-hidden />}
              </>
            )
            return (
              <li key={`${item.date}-${item.title['pt-BR']}`}>
                {item.path ? (
                  <Link to={item.path} className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-raised">
                    {body}
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 px-5 py-3">{body}</div>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      {/* Aberta para quem ainda não tem histórico; recolhida depois, porque a barra lateral já cumpre esse papel. */}
      <details className="group mt-10" open={recents.length === 0 && pins.length === 0 ? true : undefined}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 border-b border-line pb-3 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-sm font-semibold tracking-tight text-ink">{t('home.allToolsTitle')}</span>
            <span className="mt-0.5 block text-xs text-ink-faint">{t('home.allToolsHint')}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-ink-faint transition-transform group-open:rotate-180" aria-hidden />
        </summary>

        <div className="mt-8 space-y-10">
          {TOOL_CATEGORIES.map((category) => {
            const tools = toolsByCategory(category.id)
            if (tools.length === 0) return null
            return (
              <section key={category.id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <category.icon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                    <div>
                      <h3 className="text-sm font-semibold tracking-tight text-ink">{t(`tools.categories.${category.i18nKey}.name`)}</h3>
                      <p className="mt-0.5 text-xs text-ink-faint">{t(`tools.categories.${category.i18nKey}.description`)}</p>
                    </div>
                  </div>
                  <Badge>
                    <span className="tabular">{tools.length}</span>
                  </Badge>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {tools.map((tool) => (
                    <ToolCard key={tool.id} tool={tool} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </details>

      <p className="mt-14 flex items-start gap-2 border-t border-line pt-6 text-xs leading-relaxed text-ink-faint">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t('dashboard.disclaimer')}
      </p>
    </div>
  )
}

function Panel({ icon: Icon, title, children }: { icon: typeof Star; title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-elevated shadow-card">
      <h2 className="flex items-center gap-2 border-b border-line px-5 py-3 text-sm font-semibold text-ink">
        <Icon className="size-4 text-accent" aria-hidden />
        {title}
      </h2>
      <div className="p-2">{children}</div>
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-3 py-6 text-sm leading-relaxed text-ink-muted">{children}</p>
}
