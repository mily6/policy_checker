import { apiRequest } from './http'

export type AuditActor = {
  id: string
  username: string
  email: string
  first_name: string
  last_name: string
}

export type AuditEvent = {
  id: string
  action: string
  resource_type: string
  resource_id: string | null
  request_id: string | null
  request_title: string | null
  actor: AuditActor | null
  metadata: Record<string, unknown>
  occurred_at: string
}

export type PaginatedAuditEvents = {
  count: number
  next: string | null
  previous: string | null
  results: AuditEvent[]
}

export type AuditExport = {
  generated_at: string
  generated_by: string
  count: number
  results: AuditEvent[]
}

export function listAuditEvents() {
  return apiRequest<PaginatedAuditEvents>('/audit/events/?ordering=-occurred_at')
}

export function exportAuditEvents() {
  return apiRequest<AuditExport>('/audit/events/export/?ordering=-occurred_at')
}
