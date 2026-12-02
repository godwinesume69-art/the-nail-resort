export interface WeeklyScheduleDay {
  dayOfWeek: number
  isOpen: boolean
  openingTime: string
  closingTime: string
}

export interface StudioScheduleSettings {
  appointmentDurationMinutes: number
  defaultOpeningTime: string
  defaultClosingTime: string
  weeklyHours: WeeklyScheduleDay[]
}

export interface DateScheduleOverride {
  date: string
  closed: boolean | null
  openingTime: string | null
  closingTime: string | null
  blockedPeriods: Array<{
    id: string
    startTime: string
    endTime: string
  }>
}

export interface AdminScheduleResponse {
  timezone: string
  schedule: StudioScheduleSettings
  overrides: DateScheduleOverride[]
}
