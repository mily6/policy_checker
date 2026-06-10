import { apiRequest } from './http'
import type { UserSummary } from './requests'

export type OverrideAttachment = {
  id: string
  original_filename: string
  attachment_type: string
}

export type ManualOverride = {
  id: string
  request: string
  evaluation_id: string | null
  original_decision: string
  new_decision: string
  reason: string
  comment: string
  created_by: UserSummary
  approved_by: UserSummary
  attachment: OverrideAttachment | null
  created_at: string
  updated_at: string
}

export function listRequestOverrides(requestId: string) {
  return apiRequest<ManualOverride[]>(`/requests/${requestId}/overrides/`)
}
