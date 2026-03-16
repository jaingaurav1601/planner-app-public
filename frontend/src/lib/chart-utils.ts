import { format } from 'date-fns'

export function formatChartDate(dateStr: string): string {
  try {
    return format(new Date(dateStr), 'MMM d')
  } catch {
    return dateStr
  }
}
