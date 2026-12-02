import { useEffect, useState } from 'react'
import type {
  AdminScheduleResponse,
  DateScheduleOverride,
  StudioScheduleSettings,
} from './types/schedule'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

async function responseError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { message?: string }
    return body.message || fallback
  } catch {
    return fallback
  }
}

export default function AdminSchedule() {
  const [schedule, setSchedule] = useState<StudioScheduleSettings | null>(null)
  const [timezone, setTimezone] = useState('')
  const [overrides, setOverrides] = useState<DateScheduleOverride[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [dateStatus, setDateStatus] = useState<'weekly' | 'open' | 'closed'>('closed')
  const [dateOpening, setDateOpening] = useState('')
  const [dateClosing, setDateClosing] = useState('')
  const [blockStart, setBlockStart] = useState('')
  const [blockEnd, setBlockEnd] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/admin/schedule', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response, 'Could not load studio hours.'))
        return response.json() as Promise<AdminScheduleResponse>
      })
      .then((data) => {
        setSchedule(data.schedule)
        setTimezone(data.timezone)
        setOverrides(data.overrides)
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof DOMException && loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Could not load studio hours.')
      })
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [])

  const updateDay = (dayOfWeek: number, patch: Partial<StudioScheduleSettings['weeklyHours'][number]>) => {
    setSchedule((current) => current && ({
      ...current,
      weeklyHours: current.weeklyHours.map((day) =>
        day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day,
      ),
    }))
  }

  const saveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!schedule) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/schedule/settings', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...schedule,
          appointmentDurationMinutes: Number(schedule.appointmentDurationMinutes),
        }),
      })
      if (!response.ok) throw new Error(await responseError(response, 'Studio hours could not be saved.'))
      const data = await response.json() as { schedule: StudioScheduleSettings }
      setSchedule(data.schedule)
      setNotice('Studio schedule saved.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Studio hours could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const updateOverride = (override: DateScheduleOverride) => {
    setOverrides((current) => [
      ...current.filter((item) => item.date !== override.date),
      override,
    ].sort((first, second) => first.date.localeCompare(second.date)))
  }

  const saveDateOverride = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedDate) return
    if (Boolean(dateOpening) !== Boolean(dateClosing)) {
      setError('Enter both date opening and closing times, or leave both empty.')
      setNotice('')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/schedule/overrides/${encodeURIComponent(selectedDate)}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          closed: dateStatus === 'weekly' ? null : dateStatus === 'closed',
          ...(dateOpening && dateClosing ? { openingTime: dateOpening, closingTime: dateClosing } : {}),
        }),
      })
      if (!response.ok) throw new Error(await responseError(response, 'The date override could not be saved.'))
      const data = await response.json() as { override: DateScheduleOverride }
      updateOverride(data.override)
      setNotice('Date override saved.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The date override could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const addBlockedPeriod = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedDate) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/schedule/overrides/${encodeURIComponent(selectedDate)}/blocks`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startTime: blockStart, endTime: blockEnd }),
      })
      if (!response.ok) throw new Error(await responseError(response, 'The blocked period could not be saved.'))
      const data = await response.json() as { override: DateScheduleOverride }
      updateOverride(data.override)
      setBlockStart('')
      setBlockEnd('')
      setNotice('Blocked period added.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The blocked period could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const removeBlockedPeriod = async (date: string, blockId: string) => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/schedule/overrides/${encodeURIComponent(date)}/blocks/${encodeURIComponent(blockId)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error(await responseError(response, 'The blocked period could not be removed.'))
      const data = await response.json() as { override: DateScheduleOverride }
      updateOverride(data.override)
      setNotice('Blocked period removed.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The blocked period could not be removed.')
    } finally {
      setSaving(false)
    }
  }

  const removeDateOverride = async (date: string) => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/schedule/overrides/${encodeURIComponent(date)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error(await responseError(response, 'The date override could not be removed.'))
      setOverrides((current) => current.filter((override) => override.date !== date))
      setNotice('Date override removed; weekly hours apply again.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The date override could not be removed.')
    } finally {
      setSaving(false)
    }
  }

  const selectOverride = (override: DateScheduleOverride) => {
    setSelectedDate(override.date)
    setDateStatus(override.closed === null ? 'weekly' : override.closed ? 'closed' : 'open')
    setDateOpening(override.openingTime ?? '')
    setDateClosing(override.closingTime ?? '')
  }

  if (loading) return <p className="studio-admin-loading" role="status">Loading studio schedule…</p>
  if (!schedule) return <p className="studio-admin-error" role="alert">{error || 'Studio schedule is unavailable.'}</p>

  return (
    <section className="studio-admin-schedule" aria-label="Studio schedule">
      {error && <p className="studio-admin-error" role="alert">{error}</p>}
      {notice && <p className="studio-admin-menu-notice" role="status">{notice}</p>}

      <form className="studio-admin-schedule-panel" onSubmit={(event) => void saveSettings(event)}>
        <header className="studio-admin-panel-heading">
          <div>
            <p className="eyebrow">STUDIO SCHEDULE</p>
            <h2>Weekly hours</h2>
          </div>
          <span>Timezone: {timezone}</span>
        </header>

        <section className="studio-admin-schedule-settings" aria-labelledby="appointment-settings-title">
          <h3 id="appointment-settings-title">Appointment settings</h3>
          <label>
            Appointment duration (minutes)
            <input
              type="number"
              min="15"
              max="720"
              step="15"
              value={schedule.appointmentDurationMinutes}
              onChange={(event) => setSchedule({ ...schedule, appointmentDurationMinutes: Number(event.target.value) })}
              required
            />
          </label>
          <label>
            Default opening time
            <input
              type="time"
              value={schedule.defaultOpeningTime}
              onChange={(event) => setSchedule({ ...schedule, defaultOpeningTime: event.target.value })}
              required
            />
          </label>
          <label>
            Default closing time
            <input
              type="time"
              value={schedule.defaultClosingTime}
              onChange={(event) => setSchedule({ ...schedule, defaultClosingTime: event.target.value })}
              required
            />
          </label>
        </section>

        <div className="studio-admin-weekly-hours">
          {WEEKDAYS.map((dayName, dayOfWeek) => {
            const day = schedule.weeklyHours.find((item) => item.dayOfWeek === dayOfWeek)
            if (!day) return null
            return (
              <div className="studio-admin-weekly-row" key={dayOfWeek}>
                <label className="studio-admin-day-toggle">
                  <input
                    type="checkbox"
                    checked={day.isOpen}
                    onChange={(event) => updateDay(dayOfWeek, { isOpen: event.target.checked })}
                  />
                  <strong>{dayName}</strong>
                </label>
                <label>
                  <span className="sr-only">{dayName} opening time</span>
                  <input
                    type="time"
                    value={day.openingTime}
                    onChange={(event) => updateDay(dayOfWeek, { openingTime: event.target.value })}
                    disabled={!day.isOpen}
                    required
                  />
                </label>
                <label>
                  <span className="sr-only">{dayName} closing time</span>
                  <input
                    type="time"
                    value={day.closingTime}
                    onChange={(event) => updateDay(dayOfWeek, { closingTime: event.target.value })}
                    disabled={!day.isOpen}
                    required
                  />
                </label>
                <span>{day.isOpen ? 'Open' : 'Closed'}</span>
              </div>
            )
          })}
        </div>
        <div className="studio-admin-schedule-actions">
          <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save weekly schedule'}</button>
        </div>
      </form>

      <section className="studio-admin-schedule-panel" aria-labelledby="date-overrides-title">
        <header className="studio-admin-panel-heading">
          <div>
            <p className="eyebrow">DATE OVERRIDES</p>
            <h2 id="date-overrides-title">Exceptions and blocked periods</h2>
          </div>
        </header>

        <form className="studio-admin-date-form" onSubmit={(event) => void saveDateOverride(event)}>
          <label>
            Date
            <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} required />
          </label>
          <label>
            Availability
            <select value={dateStatus} onChange={(event) => setDateStatus(event.target.value as typeof dateStatus)}>
              <option value="closed">Closed all day</option>
              <option value="open">Open (override weekly hours)</option>
              <option value="weekly">Follow weekly hours</option>
            </select>
          </label>
          <label>
            Date opening time (optional)
            <input type="time" value={dateOpening} onChange={(event) => setDateOpening(event.target.value)} />
          </label>
          <label>
            Date closing time (optional)
            <input type="time" value={dateClosing} onChange={(event) => setDateClosing(event.target.value)} />
          </label>
          <button type="submit" disabled={saving || !selectedDate}>Save date override</button>
        </form>

        <form className="studio-admin-date-form studio-admin-block-form" onSubmit={(event) => void addBlockedPeriod(event)}>
          <label>
            Block starts
            <input type="time" value={blockStart} onChange={(event) => setBlockStart(event.target.value)} required />
          </label>
          <label>
            Block ends
            <input type="time" value={blockEnd} onChange={(event) => setBlockEnd(event.target.value)} required />
          </label>
          <button type="submit" disabled={saving || !selectedDate}>Add blocked period for selected date</button>
        </form>

        {overrides.length === 0 ? (
          <p className="studio-admin-empty">No date overrides have been added.</p>
        ) : (
          <div className="studio-admin-overrides">
            {overrides.map((override) => (
              <article className="studio-admin-override" key={override.date}>
                <div className="studio-admin-override-heading">
                  <button type="button" onClick={() => selectOverride(override)}>{override.date}</button>
                  <span>{override.closed === true ? 'Closed' : override.closed === false ? 'Open override' : 'Weekly hours'}</span>
                  {override.openingTime && override.closingTime && (
                    <span>{override.openingTime}–{override.closingTime}</span>
                  )}
                  <button type="button" className="studio-admin-secondary-button" onClick={() => void removeDateOverride(override.date)} disabled={saving}>
                    Use weekly hours
                  </button>
                </div>
                {override.blockedPeriods.map((period) => (
                  <div className="studio-admin-blocked-period" key={period.id}>
                    <span>{period.startTime}–{period.endTime} blocked</span>
                    <button type="button" onClick={() => void removeBlockedPeriod(override.date, period.id)} disabled={saving}>
                      Remove block
                    </button>
                  </div>
                ))}
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}
