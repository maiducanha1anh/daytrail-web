import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { useAutoRetry } from '../../useAutoRetry'
import { confirmAction } from '../../confirm'
import { haptic } from '../../effects'
import { morph } from '../../motion'
import type { GuardRegistrar } from '../../navigation'
import { ClipBadge, MediaView } from '../media/MediaView'
import { PrivateImage } from '../media/PrivateImage'
import type { MediaAsset } from '../media/types'
import { DialogFrame } from '../tasks/DialogFrame'
import { addDays, endOfWeek, formatLocalDate, moveToMonth, moveToYear, parseLocalDate, startOfWeek, toLocalDateKey, todayKey } from '../tasks/date'
import { journeyApi, keptJourney } from './api'
import { AlbumCover, MemoryDayCard } from './JourneyCards'
import { AlbumSettingsDialog, PhaseDialog } from './JourneyDialogs'
import { MonthStory } from './MonthStory'
import { MonthTrail } from './MonthTrail'
import { YearDoors } from './YearDoors'
import type { JourneyDayResponse, JourneyDaysResponse, JourneyMonthResponse, JourneyPhase, JourneyView, JourneyYearResponse } from './types'

const labels: Record<JourneyView, string> = { year: 'Năm', month: 'Tháng', week: 'Tuần', day: 'Ngày' }

function PencilIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></svg>
}

type JourneyLocation = { anchor: string; view: JourneyView }

function locationFromHash(): JourneyLocation {
  const fallback = { anchor: todayKey(), view: 'month' as const }
  if (!window.location.hash.startsWith('#journey')) return fallback
  const query = window.location.hash.split('?')[1]
  if (!query) return fallback
  const values = new URLSearchParams(query)
  const view = values.get('view')
  const anchor = values.get('date')
  return view && ['year', 'month', 'week', 'day'].includes(view) && anchor && parseLocalDate(anchor)
    ? { anchor, view: view as JourneyView }
    : fallback
}

function hashFor(location: JourneyLocation) {
  return `#journey?view=${location.view}&date=${location.anchor}`
}

function rangeFor(view: JourneyView, anchor: string) {
  const date = parseLocalDate(anchor) ?? new Date()
  if (view === 'year') return { from: `${date.getFullYear()}-01-01`, to: `${date.getFullYear()}-12-31` }
  if (view === 'month') return { from: toLocalDateKey(new Date(date.getFullYear(), date.getMonth(), 1)), to: toLocalDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0)) }
  if (view === 'week') return { from: startOfWeek(anchor), to: endOfWeek(anchor) }
  return { from: anchor, to: anchor }
}

function periodLabel(view: JourneyView, anchor: string, from: string, to: string) {
  const date = parseLocalDate(anchor)
  if (!date) return anchor
  if (view === 'year') return `Năm ${date.getFullYear()}`
  if (view === 'month') return `Tháng ${date.getMonth() + 1}, ${date.getFullYear()}`
  if (view === 'week') return `${formatLocalDate(from, { day: 'numeric', month: 'numeric' })} – ${formatLocalDate(to, { day: 'numeric', month: 'numeric', year: 'numeric' })}`
  return formatLocalDate(anchor, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })
}

function shifted(view: JourneyView, anchor: string, direction: number) {
  if (view === 'year') return moveToYear(anchor, direction)
  if (view === 'month') return moveToMonth(anchor, direction)
  return addDays(anchor, direction * (view === 'week' ? 7 : 1))
}

function messageFor(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 503) return 'Dữ liệu tạm thời gián đoạn. Hãy thử lại sau.'
    if (error.kind === 'network') return 'Không thể kết nối đến máy chủ. Hãy kiểm tra kết nối rồi thử lại.'
    return error.message
  }
  return 'Chưa thể tải Hành trình. Hãy thử lại.'
}

export function JourneyPage({ onEditJournal, onUnauthorized, registerNavigationGuard }: {
  onEditJournal: (date: string) => void
  onUnauthorized: () => void
  registerNavigationGuard: GuardRegistrar
}) {
  const initial = useMemo(() => locationFromHash(), [])
  const [view, setView] = useState<JourneyView>(initial.view)
  const [anchor, setAnchor] = useState(initial.anchor)
  const [yearData, setYearData] = useState<JourneyYearResponse>()
  const [monthData, setMonthData] = useState<JourneyMonthResponse>()
  const [daysData, setDaysData] = useState<JourneyDaysResponse>()
  const [dayData, setDayData] = useState<JourneyDayResponse>()
  const [showAllMonthDays, setShowAllMonthDays] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [activeImage, setActiveImage] = useState<MediaAsset>()
  const [albumSettings, setAlbumSettings] = useState(false)
  const [showPhases, setShowPhases] = useState(false)
  const [phases, setPhases] = useState<JourneyPhase[]>([])
  const [phasesLoaded, setPhasesLoaded] = useState(false)
  const [phaseDialog, setPhaseDialog] = useState<JourneyPhase | 'new'>()
  const [activePhase, setActivePhase] = useState<JourneyPhase>()
  const [phaseDays, setPhaseDays] = useState<JourneyDaysResponse>()
  const [mutating, setMutating] = useState(false)
  const [story, setStory] = useState<{ month: string; title?: string }>()
  const requestRef = useRef(0)
  const controllerRef = useRef<AbortController | undefined>(undefined)
  const { from, to } = useMemo(() => rangeFor(view, anchor), [anchor, view])

  const navigate = useCallback((next: JourneyLocation, replace = false) => {
    const currentState = { ...(window.history.state ?? {}), journey: { anchor, view }, journeyScrollY: window.scrollY }
    window.history.replaceState(currentState, '', hashFor({ anchor, view }))
    const nextState = { ...(window.history.state ?? {}), journey: next, journeyScrollY: 0 }
    if (replace) window.history.replaceState(nextState, '', hashFor(next))
    else window.history.pushState(nextState, '', hashFor(next))
    setView(next.view)
    setAnchor(next.anchor)
    setShowAllMonthDays(false)
    setShowPhases(false)
    window.scrollTo({ top: 0 })
  }, [anchor, view])

  useEffect(() => {
    window.history.replaceState({ ...(window.history.state ?? {}), journey: initial, journeyScrollY: window.scrollY }, '', hashFor(initial))
    const pop = (event: PopStateEvent) => {
      const next = event.state?.journey as JourneyLocation | undefined
      const location = next && parseLocalDate(next.anchor) ? next : locationFromHash()
      setView(location.view)
      setAnchor(location.anchor)
      setShowAllMonthDays(false)
      setShowPhases(false)
      window.setTimeout(() => window.scrollTo({ top: Number(event.state?.journeyScrollY ?? 0) }), 0)
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [initial])

  const load = useCallback(async (keepError = false) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const requestId = ++requestRef.current
    if (!keepError) setError('')
    const parsed = parseLocalDate(anchor) ?? new Date()
    const show = (result: JourneyDayResponse | JourneyDaysResponse | JourneyMonthResponse | JourneyYearResponse) => {
      if (view === 'year') setYearData(result as JourneyYearResponse)
      else if (view === 'month') setMonthData(result as JourneyMonthResponse)
      else if (view === 'week') setDaysData(result as JourneyDaysResponse)
      else setDayData(result as JourneyDayResponse)
    }
    const kept = view === 'year'
      ? keptJourney.year(parsed.getFullYear())
      : view === 'month'
        ? keptJourney.month(parsed.getFullYear(), parsed.getMonth() + 1)
        : view === 'week'
          ? keptJourney.days(from, to)
          : keptJourney.day(anchor)
    if (kept) show(kept)
    setLoading(!kept)
    try {
      const result = view === 'year'
        ? await journeyApi.year(parsed.getFullYear(), controller.signal)
        : view === 'month'
          ? await journeyApi.month(parsed.getFullYear(), parsed.getMonth() + 1, controller.signal)
          : view === 'week'
            ? await journeyApi.days(from, to, 1, controller.signal)
            : await journeyApi.day(anchor, controller.signal)
      if (controller.signal.aborted || requestId !== requestRef.current) return
      show(result)
      setError('')
    } catch (caught) {
      if (controller.signal.aborted || requestId !== requestRef.current) return
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(messageFor(caught))
    } finally {
      if (!controller.signal.aborted && requestId === requestRef.current) setLoading(false)
    }
  }, [anchor, from, onUnauthorized, to, view])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0)
    return () => { window.clearTimeout(timer); requestRef.current += 1; controllerRef.current?.abort() }
  }, [load])

  useAutoRetry(error !== '', () => void load(true))

  async function loadAllMonthDays(page = 1) {
    if (loadingMore) return
    setLoadingMore(true)
    setError('')
    try {
      const next = await journeyApi.days(from, to, page)
      setDaysData((current) => page === 1 ? next : { ...next, days: [...(current?.days ?? []), ...next.days] })
      setShowAllMonthDays(true)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(messageFor(caught))
    } finally {
      setLoadingMore(false)
    }
  }

  // The door grows into the whole screen; behind it the page has already turned to that month.
  function enterMonth(number: number, door: HTMLElement) {
    const month = `${anchor.slice(0, 4)}-${String(number).padStart(2, '0')}`
    const album = yearData?.months.find((item) => item.month === number)
    haptic()
    morph(door.querySelector<HTMLElement>('.door-frame'), () => {
      navigate({ anchor: `${month}-01`, view: 'month' })
      if (album && album.dayCount > 0) setStory({ month, title: album.customTitle })
    }, () => document.querySelector<HTMLElement>('.story-world'))
  }

  async function toggleHighlight() {
    const entry = dayData?.entry
    if (!entry || mutating) return
    setMutating(true)
    setError('')
    try {
      if (entry.highlight) await journeyApi.removeHighlight(entry.highlight.id)
      else if (entry.journalId) await journeyApi.addHighlight(entry.journalId)
      await load()
      setNotice(entry.highlight ? 'Đã bỏ đánh dấu nổi bật.' : 'Đã lưu nhật ký này vào ký ức nổi bật.')
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(messageFor(caught))
    } finally {
      setMutating(false)
    }
  }

  async function openPhases() {
    setShowPhases(true)
    if (phasesLoaded) return
    try {
      const result = await journeyApi.listPhases()
      setPhases(result.phases)
      setPhasesLoaded(true)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(messageFor(caught))
    }
  }

  async function openPhase(phase: JourneyPhase) {
    setActivePhase(phase)
    setPhaseDays(undefined)
    try {
      setPhaseDays(await journeyApi.phaseDays(phase.id, 1))
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(messageFor(caught))
    }
  }

  async function loadMorePhase() {
    if (!activePhase || !phaseDays || loadingMore || phaseDays.pagination.page >= phaseDays.pagination.pages) return
    setLoadingMore(true)
    try {
      const next = await journeyApi.phaseDays(activePhase.id, phaseDays.pagination.page + 1)
      setPhaseDays({ ...next, days: [...phaseDays.days, ...next.days] })
    } catch (caught) { setError(messageFor(caught)) } finally { setLoadingMore(false) }
  }

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 6_000)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function deletePhase(phase: JourneyPhase) {
    if (!await confirmAction(`Xóa giai đoạn “${phase.name}”? Nhật ký và ảnh gốc vẫn được giữ.`, 'Xóa')) return
    try {
      await journeyApi.deletePhase(phase.id)
      setPhases((current) => current.filter((item) => item.id !== phase.id))
      if (activePhase?.id === phase.id) { setActivePhase(undefined); setPhaseDays(undefined) }
      setNotice('Đã xóa giai đoạn. Nhật ký và ảnh vẫn được giữ.')
    } catch (caught) { setError(messageFor(caught)) }
  }

  return <section className="journey-page" aria-labelledby="journey-title">
    <header className="journey-heading"><div><h1 id="journey-title">Hành trình</h1><p>Những ngày bạn muốn giữ lại.</p></div><button className="secondary-button compact" type="button" aria-expanded={showPhases} onClick={() => showPhases ? setShowPhases(false) : void openPhases()}>Giai đoạn</button></header>
    <div className="journey-controls content-card">
      <div className="calendar-view-switch" aria-label="Chế độ Album">{(Object.keys(labels) as JourneyView[]).map((item) => <button key={item} type="button" className={view === item ? 'active' : ''} onClick={() => navigate({ anchor, view: item })} aria-pressed={view === item}>{labels[item]}</button>)}</div>
      <div className="calendar-period-nav"><button className="icon-button" type="button" aria-label="Khoảng trước" onClick={() => navigate({ anchor: shifted(view, anchor, -1), view })}>‹</button><h2>{periodLabel(view, anchor, from, to)}</h2><button className="icon-button" type="button" aria-label="Khoảng sau" onClick={() => navigate({ anchor: shifted(view, anchor, 1), view })}>›</button></div>
      <button className="secondary-button compact" type="button" onClick={() => navigate({ anchor: todayKey(), view })}>Hôm nay</button>
    </div>

    {notice && <p className="form-message success" role="status">{notice}</p>}
    {error && <div className="load-error" role="alert"><p>{error}</p><button className="secondary-button" type="button" onClick={() => void load()}>Thử lại</button></div>}

    {showPhases ? <section className="memory-phases content-card" aria-labelledby="memory-phases-title">
      <div className="section-heading"><div><h2 id="memory-phases-title">Giai đoạn cá nhân</h2><p>Những khoảng thời gian bạn muốn gom lại để đọc riêng.</p></div><button className="primary-button compact" type="button" onClick={() => setPhaseDialog('new')}>+ Tạo giai đoạn</button></div>
      {activePhase ? <div className="phase-detail"><button className="text-button" type="button" onClick={() => { setActivePhase(undefined); setPhaseDays(undefined) }}>← Danh sách giai đoạn</button><h3>{activePhase.name}</h3><p className="muted-copy">{formatLocalDate(activePhase.startDate)} – {formatLocalDate(activePhase.endDate)}</p>{activePhase.introduction && <p className="phase-introduction">{activePhase.introduction}</p>}{activePhase.summary && <blockquote className="phase-summary">{activePhase.summary}</blockquote>}
        <div className="memory-day-grid">{phaseDays?.days.map((day) => <MemoryDayCard key={day.date} day={day} onOpen={() => navigate({ anchor: day.date, view: 'day' })} onOpenImage={setActiveImage} onUnauthorized={onUnauthorized} />)}</div>
        {phaseDays && phaseDays.pagination.page < phaseDays.pagination.pages && <button className="secondary-button journey-more" type="button" disabled={loadingMore} onClick={() => void loadMorePhase()}>{loadingMore ? 'Đang tải…' : 'Xem thêm ngày'}</button>}
      </div> : phases.length === 0 ? <div className="empty-state"><span className="empty-icon" aria-hidden="true">✦</span><h3>Chưa có giai đoạn</h3><p>Gom nhật ký và ảnh trong một khoảng thời gian, như một chuyến đi hay một học kỳ.</p></div> : <div className="phase-card-grid">{phases.map((phase) => <article className="phase-card" key={phase.id}>{phase.coverImage && <button type="button" className="phase-card-cover" onClick={() => setActiveImage(phase.coverImage ?? undefined)}><PrivateImage path={phase.coverImage.thumbnailUrl} alt={phase.coverImage.caption || `Ảnh bìa ${phase.name}`} onUnauthorized={onUnauthorized} /></button>}<button className="phase-card-main" type="button" onClick={() => void openPhase(phase)}><h3>{phase.name}</h3><span>{formatLocalDate(phase.startDate, { day: '2-digit', month: '2-digit', year: 'numeric' })} – {formatLocalDate(phase.endDate, { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>{phase.introduction && <p className="phase-introduction">{phase.introduction}</p>}</button><div className="inline-actions"><button type="button" onClick={() => setPhaseDialog(phase)}>Sửa</button><button className="danger-link" type="button" onClick={() => void deletePhase(phase)}>Xóa</button></div></article>)}</div>}
    </section> : loading ? <div className="content-card loading-block"><span className="spinner" aria-hidden="true" />Đang mở Hành trình…</div> : <>
      {view === 'year' && yearData && <YearDoors key={yearData.year} data={yearData} onEnter={enterMonth} onUnauthorized={onUnauthorized} />}

      {view === 'month' && monthData && <div className="memory-month-view"><MonthTrail key={anchor.slice(0, 7)} month={anchor.slice(0, 7)} onOpenDay={(date) => navigate({ anchor: date, view: 'day' })} onUnauthorized={onUnauthorized} /><section className="memory-album-hero content-card"><div className="memory-hero-cover"><AlbumCover album={monthData.album} onUnauthorized={onUnauthorized} /></div><div className="memory-hero-copy">{monthData.album.customTitle && <p className="eyebrow">{periodLabel('month', anchor, from, to)}</p>}<h2>{monthData.album.title}</h2>{monthData.album.excerpt && <button className="memory-excerpt" type="button" onClick={() => navigate({ anchor: monthData.album.excerpt?.date ?? anchor, view: 'day' })}><q>{monthData.album.excerpt.text}</q><span>{formatLocalDate(monthData.album.excerpt.date)}</span></button>}{monthData.album.dayCount > 0 && <button className="primary-button enter-month" type="button" onClick={() => setStory({ month: anchor.slice(0, 7), title: monthData.album.customTitle })}>Bước vào tháng {monthData.album.month}</button>}<button className="album-edit-button" type="button" onClick={() => setAlbumSettings(true)}><PencilIcon />Chỉnh album</button></div></section>
        {monthData.previewDays.length === 0 ? <div className="content-card empty-state"><span className="empty-icon" aria-hidden="true">✦</span><h2>Tháng này chưa có ký ức</h2><p>Nhật ký và ảnh khoảnh khắc của bạn sẽ tự xuất hiện tại đây.</p></div> : <><div className="section-heading"><div><h2>Những ngày đáng nhớ</h2><p>Một vài ngày trong tháng này.</p></div></div><div className="memory-day-grid">{monthData.previewDays.map((day) => <MemoryDayCard key={day.date} day={day} onOpen={() => navigate({ anchor: day.date, view: 'day' })} onOpenImage={setActiveImage} onUnauthorized={onUnauthorized} />)}</div>
          <button className="secondary-button journey-more" type="button" onClick={() => void loadAllMonthDays(1)}>Xem tất cả ngày</button></>}
        {showAllMonthDays && daysData && <section className="memory-all-days content-card"><div className="section-heading"><div><h2>Tất cả ngày trong tháng</h2><p>{daysData.pagination.total} ngày có nhật ký hoặc ảnh.</p></div><button className="text-button" type="button" onClick={() => setShowAllMonthDays(false)}>Thu gọn</button></div><div className="memory-day-grid">{daysData.days.map((day) => <MemoryDayCard key={day.date} day={day} onOpen={() => navigate({ anchor: day.date, view: 'day' })} onOpenImage={setActiveImage} onUnauthorized={onUnauthorized} />)}</div>{daysData.pagination.page < daysData.pagination.pages && <button className="secondary-button journey-more" type="button" disabled={loadingMore} onClick={() => void loadAllMonthDays(daysData.pagination.page + 1)}>{loadingMore ? 'Đang tải…' : 'Xem thêm ngày'}</button>}</section>}
      </div>}

      {view === 'week' && daysData && (daysData.days.length === 0 ? <div className="content-card empty-state"><span className="empty-icon" aria-hidden="true">✦</span><h2>Tuần này chưa có ký ức</h2><p>Nhật ký và ảnh khoảnh khắc của bạn sẽ tự xuất hiện tại đây.</p></div> : <div className="memory-week-list">{daysData.days.map((day) => <MemoryDayCard key={day.date} day={day} onOpen={() => navigate({ anchor: day.date, view: 'day' })} onOpenImage={setActiveImage} onUnauthorized={onUnauthorized} />)}</div>)}

      {view === 'day' && dayData && <article className={`memory-day-detail content-card${dayData.entry?.highlight ? ' is-highlight' : ''}`}><div className="section-heading"><div><p className="eyebrow">Ký ức ngày</p><h2>{formatLocalDate(anchor)}</h2></div>{dayData.entry?.journalId && <button className="highlight-button" type="button" disabled={mutating} aria-pressed={Boolean(dayData.entry.highlight)} onClick={() => void toggleHighlight()}>{dayData.entry.highlight ? '★ Nổi bật' : '☆ Đánh dấu'}</button>}</div>{dayData.entry ? <>{dayData.entry.content && <div className="memory-journal-content">{dayData.entry.content}</div>}{dayData.entry.images.length > 0 && <div className="memory-day-images">{dayData.entry.images.map((image) => <figure key={image.id}><button type="button" onClick={() => setActiveImage(image)}><PrivateImage path={image.thumbnailUrl} alt={image.caption || `Ảnh ngày ${anchor}`} onUnauthorized={onUnauthorized} /><ClipBadge image={image} /></button>{image.caption && <figcaption>{image.caption}</figcaption>}</figure>)}</div>}<button className="primary-button compact" type="button" onClick={() => onEditJournal(anchor)}>{dayData.entry.journalId ? 'Sửa trong nhật ký' : 'Viết nhật ký ngày này'}</button></> : <div className="empty-state"><span className="empty-icon" aria-hidden="true">✦</span><h3>Ngày này chưa có ký ức</h3><p>Bạn có thể viết nhật ký hoặc thêm ảnh cho ngày này trong Lịch.</p><button className="primary-button compact" type="button" onClick={() => onEditJournal(anchor)}>Mở nhật ký</button></div>}</article>}
    </>}

    {story && <MonthStory month={story.month} title={story.title} onClose={() => setStory(undefined)} onUnauthorized={onUnauthorized} />}
    {albumSettings && monthData && <AlbumSettingsDialog album={monthData.album} from={from} to={to} onClose={() => setAlbumSettings(false)} onSaved={(saved) => { setMonthData(saved); setNotice('Đã cập nhật album tháng.') }} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />}
    {phaseDialog && <PhaseDialog phase={phaseDialog === 'new' ? undefined : phaseDialog} onClose={() => setPhaseDialog(undefined)} onSaved={(saved) => { setPhases((current) => [saved, ...current.filter((item) => item.id !== saved.id)]); setPhasesLoaded(true); setNotice('Đã lưu giai đoạn.') }} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />}
    {activeImage && <DialogFrame labelledBy="memory-image-title" onClose={() => setActiveImage(undefined)}><h2 id="memory-image-title">{activeImage.caption || (activeImage.videoUrl ? 'Video trong ngày' : 'Ảnh trong ngày')}</h2><MediaView className="journey-image-full" image={activeImage} alt={activeImage.caption || 'Ảnh trong ngày'} onUnauthorized={onUnauthorized} /></DialogFrame>}
  </section>
}
