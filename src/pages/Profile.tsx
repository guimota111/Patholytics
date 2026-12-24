import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LogOut } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { ErrorAlert } from '@/components/ui/Alert'
import { useAuth } from '@/hooks/useAuth'
import { UsageStats } from '@/components/stats/UsageStats'
import { SUPPORTED_LANGUAGES, normalizeLanguage, type Language } from '@/i18n'
import { cn } from '@/lib/cn'

const TABS = ['account', 'stats'] as const

export default function ProfilePage() {
  const { t, i18n } = useTranslation()
  const { user, profile, updateProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const tab = params.get('tab') === 'stats' ? 'stats' : 'account'

  const [displayName, setDisplayName] = useState('')
  const [language, setLanguage] = useState<Language>(normalizeLanguage(i18n.language))
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [errorKey, setErrorKey] = useState<string | null>(null)

  // Seed the form once the profile document arrives.
  useEffect(() => {
    if (!profile) return
    setDisplayName(profile.displayName)
    setLanguage(profile.language)
  }, [profile])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorKey(null)
    setStatus('saving')
    try {
      await updateProfile({ displayName: displayName.trim() })
      setStatus('saved')
    } catch {
      setErrorKey('auth.errors.generic')
      setStatus('idle')
    }
  }

  // O idioma troca na hora, como no menu da conta — sem precisar de "Salvar".
  const changeLanguage = async (next: Language) => {
    setLanguage(next)
    await i18n.changeLanguage(next)
    try {
      await updateProfile({ language: next })
    } catch {
      setErrorKey('auth.errors.generic')
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  const createdAt = profile?.createdAt?.toDate()
  const memberSince = createdAt
    ? new Intl.DateTimeFormat(normalizeLanguage(i18n.language), {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(createdAt)
    : '—'

  return (
    <div className="shell py-10">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t('profile.title')}</h1>
        <p className="mt-1.5 text-sm text-ink-muted">{t(tab === 'stats' ? 'stats.subtitle' : 'profile.subtitle')}</p>
      </header>

      <nav aria-label={t('profile.tabsLabel')} className="mt-6 flex gap-6 border-b border-line">
        {TABS.map((id) => (
          <Link
            key={id}
            to={id === 'account' ? '/profile' : '/profile?tab=stats'}
            aria-current={tab === id ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 pb-2.5 text-sm transition-colors',
              tab === id ? 'border-accent font-medium text-ink' : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {t(`profile.tabs.${id}`)}
          </Link>
        ))}
      </nav>

      {tab === 'stats' ? (
        <div className="mt-8">
          <UsageStats />
        </div>
      ) : (
      <div className="mt-8 grid max-w-2xl gap-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('profile.accountSection')}</CardTitle>
            </CardHeader>
            <CardBody className="space-y-5">
              {errorKey && <ErrorAlert>{t(errorKey)}</ErrorAlert>}

              <Input
                className="sm:max-w-md"
                label={t('profile.displayName')}
                value={displayName}
                placeholder={t('profile.displayNamePlaceholder')}
                onChange={(event) => {
                  setDisplayName(event.target.value)
                  setStatus('idle')
                }}
              />

              <div className="space-y-1.5">
                <label htmlFor="language" className="block text-sm font-medium text-ink">
                  {t('profile.preferredLanguage')}
                </label>
                <select
                  id="language"
                  value={language}
                  onChange={(event) => void changeLanguage(event.target.value as Language)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink transition-colors hover:border-line-strong sm:max-w-xs"
                >
                  {SUPPORTED_LANGUAGES.map((code) => (
                    <option key={code} value={code}>
                      {t(`languages.${code}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 border-t border-line pt-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-muted">{t('common.email')}</span>
                  <span className="truncate text-ink">{user?.email ?? '—'}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-muted">{t('profile.memberSince')}</span>
                  <span className="tabular text-ink">{memberSince}</span>
                </div>
              </div>
            </CardBody>
          </Card>

          <div className="flex items-center gap-3">
            <Button type="submit" loading={status === 'saving'}>
              {status === 'saving' ? t('common.saving') : t('common.save')}
            </Button>
            {status === 'saved' && (
              <span className="text-sm text-success" role="status">
                {t('profile.updated')}
              </span>
            )}
          </div>
        </form>

        <div className="space-y-6">
          {/* O cartão de plano volta quando houver cobrança; até lá era um botão desativado e ruído. */}

          <div className="border-t border-line pt-6">
            <Button variant="secondary" onClick={() => void handleSignOut()}>
              <LogOut className="size-4" aria-hidden />
              {t('profile.signOut')}
            </Button>
          </div>
        </div>
      </div>
      )}
    </div>
  )
}
