import { App as NativeApp } from '@capacitor/app'
import { Fragment, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AuthPanel, type AuthMode } from './AuthPanel'
import loginHero from './assets/auth/login-hero.webp'
import loginHeroMobile from './assets/auth/login-hero-mobile.webp'
import registerHero from './assets/auth/register-hero.webp'
import registerHeroMobile from './assets/auth/register-hero-mobile.webp'
import { ApiError, dayTrailApi, type DayTrailUser } from './api'
import { AccountLinkPanel, type AccountLink } from './features/account/AccountLinkPanel'
import { ForgotPasswordPanel } from './features/account/ForgotPasswordPanel'
import { CalendarPage } from './features/calendar/CalendarPage'
import { forgetRecentJournals, JournalOwnerContext, sendWaiting, waitingDates } from './features/journals/offline'
import { sendMoments, startOutbox, unsentMoments } from './features/moments/outbox'
import { PrivateImage } from './features/media/PrivateImage'
import { profileApi } from './features/profile/api'
import type { Profile } from './features/profile/types'
import { confirmAction } from './confirm'
import { forgetImages } from './features/media/images'
import { forgetKept, keptAnswer } from './kept'
import { readAhead } from './later'
import { useSlideIn } from './motion'
import { AppLock } from './native/AppLock'
import { takePhoto } from './native/camera'
import { lastUser, rememberUser } from './native/lastUser'
import { isNativeApp } from './native/platform'
import { onReminderOpened, setReminder } from './native/reminder'
import { clearSessionToken } from './native/session'
import { answerTaskReminder, clearTaskReminders } from './native/taskReminders'
import { useTaskReminders } from './native/useTaskReminders'
import { Logo } from './Logo'
import { TabIcon } from './TabIcon'
import type { GuardRegistrar, NavigationGuard } from './navigation'
import { TodayPage } from './features/today/TodayPage'
import { CameraScreen, JourneyPage, MomentComposer, MomentsPage, ProfilePage, SearchDialog } from './screens'
import { useResume } from './useResume'

type HealthState = 'checking' | 'ready' | 'degraded' | 'offline'
type Section = 'Hôm nay' | 'Lịch' | 'Khoảnh khắc' | 'Hành trình' | 'Hồ sơ'
type SessionState =
  | { status: 'checking' }
  | { status: 'error'; message: string }
  | { status: 'guest'; message?: string }
  | { status: 'authenticated'; user: DayTrailUser }

const sections: Section[] = ['Hôm nay', 'Lịch', 'Khoảnh khắc', 'Hành trình']

function initialAccountLink(): AccountLink | undefined {
  const [route, query = ''] = window.location.hash.slice(1).split('?')
  if (route !== 'reset-password' && route !== 'verify-email') return undefined
  const token = new URLSearchParams(query).get('token') ?? undefined
  return { kind: route === 'reset-password' ? 'reset' : 'verify', token }
}

function initialSection(): Section {
  if (window.location.hash.startsWith('#profile')) return 'Hồ sơ'
  if (window.location.hash.startsWith('#journey')) return 'Hành trình'
  if (window.location.hash.startsWith('#calendar')) return 'Lịch'
  return 'Hôm nay'
}

function HealthBadge() {
  const [health, setHealth] = useState<HealthState>('checking')

  useEffect(() => {
    let controller: AbortController | undefined
    let disposed = false
    async function checkServices() {
      controller?.abort()
      controller = new AbortController()
      try {
        await dayTrailApi.health(controller.signal)
        try {
          await dayTrailApi.ready(controller.signal)
          if (!disposed) setHealth('ready')
        } catch (error: unknown) {
          if (!disposed && !(error instanceof Error && error.name === 'AbortError')) setHealth('degraded')
        }
      } catch (error: unknown) {
        if (!disposed && !(error instanceof Error && error.name === 'AbortError')) setHealth('offline')
      }
    }
    void checkServices()
    const timer = window.setInterval(() => void checkServices(), 60_000)
    return () => {
      disposed = true
      window.clearInterval(timer)
      controller?.abort()
    }
  }, [])

  const label = health === 'ready' ? 'Dữ liệu sẵn sàng' : health === 'degraded' ? 'Dữ liệu gián đoạn' : health === 'offline' ? 'Không kết nối API' : 'Đang kiểm tra dịch vụ'
  const title = health === 'degraded' ? 'API đang chạy nhưng database chưa sẵn sàng.' : undefined
  return <span className={`status ${health === 'ready' ? 'ok' : health === 'degraded' ? 'degraded' : health === 'offline' ? 'error' : ''}`} title={title}>
    <span aria-hidden="true">●</span> {label}
  </span>
}

function BrandHeader({ actions, navigation }: { actions?: ReactNode; navigation?: ReactNode }) {
  return <header className="site-header">
    <div className="brand"><Logo /><span>DayTrail</span></div>
    {navigation}
    <div className="header-actions">{!isNativeApp && <HealthBadge />}{actions}</div>
  </header>
}

function SessionChecking() {
  return <main className="app auth-layout">
    <BrandHeader />
    <section className="session-state" aria-live="polite" aria-busy="true">
      <span className="spinner" aria-hidden="true" />
      {isNativeApp ? <h1>Đang mở DayTrail…</h1> : <><h1>Đang kiểm tra phiên đăng nhập</h1>
      <p>DayTrail đang xác nhận tài khoản của bạn.</p></>}
    </section>
  </main>
}

function SessionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  useResume(onRetry)
  useEffect(() => {
    window.addEventListener('online', onRetry)
    return () => window.removeEventListener('online', onRetry)
  }, [onRetry])

  return <main className="app auth-layout">
    <BrandHeader />
    <section className="session-state error-state" role="alert">
      <span className="state-icon" aria-hidden="true">!</span>
      <h1>{isNativeApp ? 'Chưa mở được DayTrail' : 'Chưa thể kiểm tra phiên'}</h1>
      <p>{message}</p>
      <button className="primary-button compact" type="button" onClick={onRetry}>Thử lại</button>
    </section>
  </main>
}

function GuestView({ initialForgot = false, message, onAuthenticated }: { initialForgot?: boolean; message?: string; onAuthenticated: (user: DayTrailUser) => void }) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [forgot, setForgot] = useState(initialForgot)
  const content = mode === 'login'
    ? {
        description: 'Một nơi để sắp xếp hôm nay và giữ lại những điều đáng nhớ.',
        eyebrow: 'Những ngày của bạn',
        image: loginHero,
        mobileDescription: 'Giữ lại những điều đáng nhớ.',
        mobileImage: loginHeroMobile,
        title: 'Mở lại những ngày của bạn.',
      }
    : {
        description: 'Ghi lại suy nghĩ, lưu những bức ảnh và kể câu chuyện của mình.',
        eyebrow: 'Một khởi đầu nho nhỏ',
        image: registerHero,
        mobileDescription: 'Câu chuyện của bạn bắt đầu từ hôm nay.',
        mobileImage: registerHeroMobile,
        title: 'Trang đầu tiên của riêng bạn.',
      }

  return <main className="app auth-layout">
    <BrandHeader />
    <div className="auth-page">
      <section className="auth-intro" aria-labelledby="welcome-title">
        <div className="auth-intro-copy">
          <p className="eyebrow">{content.eyebrow}</p>
          <h2 id="welcome-title">{content.title}</h2>
          <p className="auth-description auth-description-desktop">{content.description}</p>
          <p className="auth-description auth-description-mobile">{content.mobileDescription}</p>
        </div>
        <picture className="auth-illustration" aria-hidden="true" key={mode}>
          <source media="(max-width: 900px)" srcSet={content.mobileImage} />
          <img src={content.image} alt="" width="1440" height="960" decoding="async" fetchPriority="high" />
        </picture>
      </section>
      {forgot
        ? <ForgotPasswordPanel onBack={() => setForgot(false)} />
        : <AuthPanel onAuthenticated={onAuthenticated} onForgotPassword={() => setForgot(true)} onModeChange={setMode} sessionMessage={message} />}
    </div>
    <Footer />
  </main>
}

function AccountLinkView({ link, onBack, onRequestNewReset, onResetComplete }: {
  link: AccountLink
  onBack: () => void
  onRequestNewReset: () => void
  onResetComplete: (message: string) => void
}) {
  return <main className="app auth-layout">
    <BrandHeader />
    <div className="auth-page account-link-page">
      <section className="auth-intro" aria-labelledby="account-link-intro-title">
        <div className="auth-intro-copy">
          <p className="eyebrow">Tài khoản riêng tư</p>
          <h2 id="account-link-intro-title">Trở lại hành trình của bạn.</h2>
          <p className="auth-description">Liên kết bảo mật chỉ được gửi qua email và chỉ dùng được một lần.</p>
        </div>
        <picture className="auth-illustration" aria-hidden="true">
          <source media="(max-width: 900px)" srcSet={loginHeroMobile} />
          <img src={loginHero} alt="" width="1440" height="960" decoding="async" />
        </picture>
      </section>
      <AccountLinkPanel link={link} onBack={onBack} onRequestNewReset={onRequestNewReset} onResetComplete={onResetComplete} />
    </div>
    <Footer />
  </main>
}

function AuthenticatedView({ user, onCredentialsChanged, onLogout, onSessionExpired, onUserChanged, logoutError, loggingOut }: {
  user: DayTrailUser
  onCredentialsChanged: (message: string) => void
  onLogout: () => void
  onSessionExpired: () => void
  onUserChanged: (user: DayTrailUser) => void
  logoutError?: string
  loggingOut: boolean
}) {
  const [section, setSection] = useState<Section>(() => initialSection())
  const [profile, setProfile] = useState<Profile | undefined>(() => keptAnswer<{ profile: Profile }>('/api/profile')?.profile)
  const [calendarJournalTarget, setCalendarJournalTarget] = useState<{ date: string; key: number }>()
  const [newPhoto, setNewPhoto] = useState<{ clip?: File; file: File; fromCamera: boolean; key: number }>()
  const [cameraOpen, setCameraOpen] = useState(false)
  const [momentRevision, setMomentRevision] = useState(0)
  const [toast, setToast] = useState<{ open?: () => void; text: string }>()
  const [searching, setSearching] = useState(false)
  useTaskReminders()
  useSlideIn(() => document.querySelector('.product-app > .site-header')?.nextElementSibling, section === 'Hồ sơ' ? sections.length : sections.indexOf(section))
  useEffect(() => {
    const timer = window.setTimeout(() => void readAhead(), 1_200)
    return () => window.clearTimeout(timer)
  }, [])
  const navigationGuardsRef = useRef(new Set<NavigationGuard>())

  const registerNavigationGuard: GuardRegistrar = useCallback((guard) => {
    navigationGuardsRef.current.add(guard)
    return () => {
      navigationGuardsRef.current.delete(guard)
    }
  }, [])

  const requestNavigation = useCallback((next: () => void) => {
    const guards = [...navigationGuardsRef.current]
    const run = (index: number) => {
      const guard = guards[index]
      if (guard) guard(() => run(index + 1))
      else next()
    }
    run(0)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void profileApi.get(controller.signal).then((result) => setProfile(result.profile)).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) onSessionExpired()
    })
    return () => controller.abort()
  }, [onSessionExpired])

  function selectSection(nextSection: Section) {
    if (nextSection === section) return
    requestNavigation(() => {
      if (nextSection === 'Lịch') setCalendarJournalTarget(undefined)
      setSection(nextSection)
      if (nextSection === 'Hồ sơ') window.history.replaceState(null, '', '#profile')
      else if (window.location.hash === '#profile') window.history.replaceState(null, '', '#')
    })
  }

  // Android back button: close the open dialog, then return to Today, then hide the app
  // without closing it, so an unsaved draft is still there when the user comes back.
  const goBackRef = useRef<() => void>(() => undefined)
  useEffect(() => {
    goBackRef.current = () => {
      if (document.querySelector('.app-lock')) void NativeApp.minimizeApp()
      else if (document.querySelector('[role="dialog"], .confirm-panel')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      else if (section !== 'Hôm nay') selectSection('Hôm nay')
      else void NativeApp.minimizeApp()
    }
  })
  useEffect(() => {
    if (!isNativeApp) return
    const listener = NativeApp.addListener('backButton', () => goBackRef.current())
    return () => void listener.then((handle) => handle.remove())
  }, [])

  // Tapping a reminder opens Today, where the tasks and the journal are; its buttons also do something.
  const openTodayRef = useRef<() => void>(() => undefined)
  useEffect(() => {
    openTodayRef.current = () => selectSection('Hôm nay')
  })
  useEffect(() => onReminderOpened((actionId, extra) => {
    openTodayRef.current()
    answerTaskReminder(actionId, extra).then((text) => {
      if (text) setToast({ text })
    }).catch(() => setToast({ text: 'Chưa làm được việc vừa chọn trên lời nhắc. Hãy thử lại trong app.' }))
  }), [])

  useEffect(() => {
    if (isNativeApp) window.scrollTo(0, 0)
  }, [section])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(undefined), 5_000)
    return () => window.clearTimeout(timer)
  }, [toast])

  // The photo is reviewed on top of the current screen, so a journal draft underneath stays as it is.
  function captureMoment() {
    setToast(undefined)
    setCameraOpen(true)
  }

  async function openPhoneCamera() {
    setCameraOpen(false)
    try {
      const file = await takePhoto()
      if (file) setNewPhoto({ file, fromCamera: true, key: Date.now() })
    } catch {
      setToast({ text: 'Chưa mở được máy ảnh. Hãy kiểm tra quyền máy ảnh của DayTrail.' })
    }
  }

  function momentArrived() {
    setMomentRevision((value) => value + 1)
    setToast({ open: section === 'Khoảnh khắc' ? undefined : () => selectSection('Khoảnh khắc'), text: 'Đã lưu khoảnh khắc.' })
  }

  function momentSaved(sent: boolean) {
    setNewPhoto(undefined)
    if (sent) momentArrived()
  }

  // Saved moments travel in the background, whatever screen is open.
  const momentArrivedRef = useRef(momentArrived)
  useEffect(() => { momentArrivedRef.current = momentArrived })
  useEffect(() => startOutbox(user.id, {
    onFailed: () => setToast({ text: 'Có ảnh chưa tải lên được. Chạm vào ảnh đó để xem lý do.' }),
    onSaved: () => momentArrivedRef.current(),
    onUnauthorized: onSessionExpired,
  }), [onSessionExpired, user.id])
  useEffect(() => {
    window.addEventListener('online', sendMoments)
    return () => window.removeEventListener('online', sendMoments)
  }, [])
  useResume(sendMoments)
  useEffect(() => {
    if (isNativeApp) return
    const warn = (event: BeforeUnloadEvent) => { if (unsentMoments(user.id) > 0) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [user.id])

  function openDayInCalendar(date: string) {
    requestNavigation(() => {
      setCalendarJournalTarget({ date, key: Date.now() })
      setSection('Lịch')
    })
  }

  function openMemory(date: string) {
    requestNavigation(() => {
      window.history.replaceState(null, '', `#journey?view=day&date=${date}`)
      setSection('Hành trình')
    })
  }

  // Send journals that were saved without a connection, as soon as there is one.
  const openDayRef = useRef(openDayInCalendar)
  useEffect(() => { openDayRef.current = openDayInCalendar })
  const deliver = useCallback(() => {
    if (!navigator.onLine || waitingDates(user.id).length === 0) return
    void sendWaiting(user.id).then(({ conflicts, sent }) => {
      const [date] = conflicts
      if (date) setToast({ open: () => openDayRef.current(date), text: 'Có nhật ký viết lúc mất mạng cần bạn đối chiếu.' })
      else if (sent > 0) setToast({ text: 'Đã gửi nhật ký viết lúc mất mạng.' })
    })
  }, [user.id])
  useEffect(() => {
    const timer = window.setTimeout(deliver, 0)
    window.addEventListener('online', deliver)
    return () => { window.clearTimeout(timer); window.removeEventListener('online', deliver) }
  }, [deliver])
  useResume(deliver)

  const handleProfileSaved = useCallback((nextProfile: Profile) => {
    setProfile(nextProfile)
    if (nextProfile.displayName !== user.displayName) {
      onUserChanged({ ...user, displayName: nextProfile.displayName, updatedAt: nextProfile.updatedAt })
    }
  }, [onUserChanged, user])

  const searchButton = <button className="header-avatar-button header-search" type="button" onClick={() => setSearching(true)} aria-label="Tìm kiếm">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
  </button>
  const profileButton = <button className="header-avatar-button" type="button" onClick={() => selectSection('Hồ sơ')} aria-label="Mở Góc của mình" aria-current={section === 'Hồ sơ' ? 'page' : undefined}>
    {profile?.avatar ? <PrivateImage className="header-avatar" path={profile.avatar.thumbnailUrl} alt="Ảnh đại diện" onUnauthorized={onSessionExpired} showRetry={false} /> : <span className="header-avatar header-avatar-fallback" aria-hidden="true">{user.displayName.trim().charAt(0).toUpperCase()}</span>}
  </button>

  const navigation = <nav className="tabs" aria-label="Điều hướng chính">{sections.map((item, index) => <Fragment key={item}>{isNativeApp && index === sections.length / 2 && <button className="capture-button" type="button" onClick={captureMoment} aria-label="Chụp khoảnh khắc"><TabIcon name="Chụp" /></button>}<button type="button" data-section={item} className={section === item ? 'active' : ''} onClick={() => selectSection(item)} aria-current={section === item ? 'page' : undefined}><TabIcon name={item} />{item}</button></Fragment>)}</nav>

  return <main className="app product-app">
    <BrandHeader navigation={navigation} actions={<div className="header-buttons">{searchButton}{profileButton}</div>} />
    {section === 'Hôm nay' && <TodayPage onOpenCalendar={() => selectSection('Lịch')} onOpenDay={openDayInCalendar} onOpenMemory={openMemory} onUnauthorized={onSessionExpired} registerNavigationGuard={registerNavigationGuard} requestNavigation={requestNavigation} />}
    {section === 'Lịch' && <CalendarPage momentRevision={momentRevision} key={calendarJournalTarget?.key ?? 'calendar'} initialJournalDate={calendarJournalTarget?.date} onUnauthorized={onSessionExpired} registerNavigationGuard={registerNavigationGuard} requestNavigation={requestNavigation} />}
    <Suspense fallback={<div className="loading-block" aria-busy="true"><span className="spinner" aria-hidden="true" /><span>Đang mở…</span></div>}>
    {section === 'Khoảnh khắc' && <MomentsPage revision={momentRevision} onPhotoChosen={(file) => setNewPhoto({ file, fromCamera: false, key: Date.now() })} onUnauthorized={onSessionExpired} />}
    {section === 'Hành trình' && <JourneyPage onEditJournal={openDayInCalendar} onUnauthorized={onSessionExpired} registerNavigationGuard={registerNavigationGuard} />}
    {section === 'Hồ sơ' && <ProfilePage user={user} loggingOut={loggingOut} logoutError={logoutError} onCredentialsChanged={onCredentialsChanged} onLogout={() => requestNavigation(onLogout)} onProfileSaved={handleProfileSaved} onUnauthorized={onSessionExpired} registerNavigationGuard={registerNavigationGuard} />}
    </Suspense>
    <Suspense fallback={null}>
    {searching && <SearchDialog onClose={() => setSearching(false)} onOpenDay={(date) => { setSearching(false); openDayInCalendar(date) }} onUnauthorized={onSessionExpired} />}
    {newPhoto && <MomentComposer key={newPhoto.key} clip={newPhoto.clip} file={newPhoto.file} onClose={() => setNewPhoto(undefined)} onRetake={newPhoto.fromCamera ? captureMoment : undefined} onSaved={momentSaved} onUnauthorized={onSessionExpired} />}
    {cameraOpen && <CameraScreen onCapture={(capture) => { setCameraOpen(false); setNewPhoto({ ...capture, fromCamera: true, key: Date.now() }) }} onClose={() => setCameraOpen(false)} onUsePhoneCamera={() => void openPhoneCamera()} />}
    </Suspense>
    {toast && <div key={toast.text} className="moment-toast" role="status"><span>{toast.text}</span>{toast.open && <button type="button" onClick={() => { setToast(undefined); toast.open?.() }}>Xem</button>}</div>}
    <Footer />
  </main>
}

function Footer() {
  return <footer>DayTrail · Dữ liệu cá nhân, riêng tư theo từng tài khoản</footer>
}

export function App() {
  const [accountLink, setAccountLink] = useState<AccountLink | undefined>(() => initialAccountLink())
  const [openRecovery, setOpenRecovery] = useState(false)
  const [session, setSession] = useState<SessionState>(() => {
    const user = lastUser()
    return user ? { status: 'authenticated', user } : { status: 'checking' }
  })
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string>()
  const requestIdRef = useRef(0)
  const controllerRef = useRef<AbortController | undefined>(undefined)

  useEffect(() => {
    if (session.status === 'authenticated') rememberUser(session.user)
    if (session.status !== 'guest') return
    rememberUser(undefined)
    forgetRecentJournals()
    forgetKept()
    forgetImages()
    // However the session ended, the previous account's tasks must stop ringing on this phone.
    void clearTaskReminders().catch(() => undefined)
  }, [session])

  useEffect(() => {
    if (!accountLink) return
    window.history.replaceState(null, '', '#account-action')
  }, [accountLink])

  useEffect(() => {
    const readLink = () => {
      const nextLink = initialAccountLink()
      if (nextLink) setAccountLink(nextLink)
    }
    window.addEventListener('hashchange', readLink)
    return () => window.removeEventListener('hashchange', readLink)
  }, [])

  const checkSession = useCallback((controller: AbortController, requestId: number) => {
    dayTrailApi.me(controller.signal)
      .then(({ user }) => {
        if (!controller.signal.aborted && requestId === requestIdRef.current) setSession({ status: 'authenticated', user })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) return
        if (error instanceof ApiError && error.status === 401) {
          setSession({ status: 'guest' })
          return
        }
        const message = error instanceof ApiError && error.kind === 'network'
          ? 'Không thể kết nối đến DayTrail. Hãy kiểm tra mạng rồi thử lại.'
          : error instanceof ApiError && error.status === 503
            ? 'DayTrail đang tạm gián đoạn. Bạn vẫn đang đăng nhập; hãy thử lại sau ít phút.'
            : 'Máy chủ chưa thể kiểm tra phiên. Vui lòng thử lại.'
        // Opened with the last account: the screens show themselves what cannot be loaded.
        setSession((current) => current.status === 'authenticated' ? current : { status: 'error', message })
      })
  }, [])

  const restoreSession = useCallback(() => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const requestId = ++requestIdRef.current
    setSession({ status: 'checking' })
    checkSession(controller, requestId)
  }, [checkSession])

  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    const requestId = ++requestIdRef.current
    checkSession(controller, requestId)
    return () => {
      requestIdRef.current += 1
      controllerRef.current?.abort()
    }
  }, [checkSession])

  function handleAuthenticated(user: DayTrailUser) {
    controllerRef.current?.abort()
    requestIdRef.current += 1
    setLogoutError(undefined)
    setOpenRecovery(false)
    setSession({ status: 'authenticated', user })
  }

  const handleSessionExpired = useCallback(() => {
    requestIdRef.current += 1
    controllerRef.current?.abort()
    setLogoutError(undefined)
    setSession({ status: 'guest', message: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.' })
  }, [])

  async function handleLogout() {
    if (loggingOut || session.status !== 'authenticated') return
    if (waitingDates(session.user.id).length > 0) {
      await sendWaiting(session.user.id)
      if (waitingDates(session.user.id).length > 0 && !await confirmAction('Còn nhật ký chưa gửi được lên máy chủ. Nội dung vẫn được giữ trên máy này cho đến khi bạn đăng nhập lại.', 'Vẫn đăng xuất')) return
    }
    if (unsentMoments(session.user.id) > 0 && !await confirmAction(isNativeApp
      ? 'Còn ảnh chưa tải lên xong. Ảnh vẫn được giữ trên máy này và sẽ tải tiếp khi bạn đăng nhập lại.'
      : 'Còn ảnh chưa tải lên xong. Ảnh sẽ mất nếu bạn đóng trang này trước khi đăng nhập lại.', 'Vẫn đăng xuất')) return
    setLoggingOut(true)
    setLogoutError(undefined)
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const requestId = ++requestIdRef.current
    try {
      await dayTrailApi.logout(controller.signal)
      await setReminder(null).catch(() => undefined)
      if (!controller.signal.aborted && requestId === requestIdRef.current) setSession({ status: 'guest', message: 'Bạn đã đăng xuất an toàn.' })
    } catch (error: unknown) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      setLogoutError(error instanceof ApiError && error.kind === 'network' ? 'Không thể kết nối đến máy chủ nên chưa xác nhận đăng xuất. Vui lòng thử lại.' : 'Đăng xuất chưa thành công. Vui lòng thử lại.')
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) setLoggingOut(false)
    }
  }

  const handleUserChanged = useCallback((user: DayTrailUser) => {
    setSession({ status: 'authenticated', user })
  }, [])

  const handleCredentialsChanged = useCallback((message: string) => {
    requestIdRef.current += 1
    controllerRef.current?.abort()
    setLogoutError(undefined)
    setSession({ status: 'guest', message })
  }, [])

  function leaveAccountLink() {
    setAccountLink(undefined)
    setOpenRecovery(false)
    window.history.replaceState(null, '', '#')
    restoreSession()
  }

  function requestNewResetLink() {
    setAccountLink(undefined)
    setOpenRecovery(true)
    window.history.replaceState(null, '', '#')
    setSession({ status: 'guest' })
  }

  function finishPasswordReset(message: string) {
    requestIdRef.current += 1
    controllerRef.current?.abort()
    setAccountLink(undefined)
    setOpenRecovery(false)
    window.history.replaceState(null, '', '#')
    setSession({ status: 'guest', message })
  }

  if (accountLink) return <AccountLinkView link={accountLink} onBack={leaveAccountLink} onRequestNewReset={requestNewResetLink} onResetComplete={finishPasswordReset} />

  if (session.status === 'checking') return <SessionChecking />
  if (session.status === 'error') return <SessionError message={session.message} onRetry={restoreSession} />
  if (session.status === 'guest') return <GuestView initialForgot={openRecovery} message={session.message} onAuthenticated={handleAuthenticated} />
  return <JournalOwnerContext value={session.user.id}>
    {isNativeApp && <AppLock onSignInAgain={() => { void clearSessionToken(); handleCredentialsChanged('Hãy đăng nhập lại để mở DayTrail.') }} />}
    <AuthenticatedView user={session.user} onCredentialsChanged={handleCredentialsChanged} onLogout={handleLogout} onSessionExpired={handleSessionExpired} onUserChanged={handleUserChanged} logoutError={logoutError} loggingOut={loggingOut} />
  </JournalOwnerContext>
}
