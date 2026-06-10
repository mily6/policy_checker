import { apiRequest } from './http'

export type PurchaseRequestPayload = {
  title: string
  description: string
  type: string | null
  category: string | null
  annual_cost: number | null
  currency: string | null
  department: string
  business_owner_id: string | null
  vendor_name: string
  vendor_country: string
  vendor_risk: string
  processes_personal_data: boolean
  data_categories: string[]
  data_classification: string
  has_dpa: boolean | null
  personal_data_transfer_outside_eea: boolean | null
  security_questionnaire_required: boolean
  urgency: string
  justification: string
}

export type ReviewAction =
  | 'APPROVE'
  | 'APPROVE_WITH_EXCEPTION'
  | 'REJECT'
  | 'REQUEST_INFORMATION'

export type PurchaseRequestReviewPayload = {
  action: ReviewAction
  comment: string
  reason?: string
  approved_by_id?: string | null
  attachment_id?: string | null
  visibility?: 'PUBLIC' | 'INTERNAL'
}

export type PurchaseRequestResponse = {
  id: string
  title: string
  description: string
  type: string | null
  category: string | null
  annual_cost: string | null
  currency: string | null
  department: string
  vendor_name: string
  vendor_country: string
  vendor_risk: string
  processes_personal_data: boolean
  data_categories: string[]
  data_classification: string
  has_dpa: boolean | null
  personal_data_transfer_outside_eea: boolean | null
  security_questionnaire_required: boolean
  urgency: string
  justification: string
  input_data: Record<string, unknown>
  status: string
  decision: string | null
  requester?: UserSummary
  business_owner?: UserSummary | null
  budget_owner?: UserSummary | null
  created_at?: string
  updated_at?: string
  submitted_at?: string | null
  last_evaluated_at?: string | null
  missing_submit_fields: string[]
  latest_evaluation: LatestEvaluation | null
}

export type LatestEvaluation = {
  id: string
  decision: string
  evaluated_at?: string
  duration_ms: number | null
  input_snapshot?: Record<string, unknown>
  applied_policy_versions: string[]
  result_snapshot: Record<string, unknown>
  rule_matches: RuleMatch[]
}

export type RuleMatch = {
  rule_name: string
  matched: boolean
  reason: string
  missing_fields: string[]
  required_approvers: string[]
  risk_points: number
  reason_codes: string[]
  priority: number
}

export type UserSummary = {
  id: string
  username: string
  email: string
  first_name: string
  last_name: string
}

export type PaginatedPurchaseRequests = {
  count: number
  next: string | null
  previous: string | null
  results: PurchaseRequestResponse[]
}

export type PurchaseRequestFilters = {
  category?: string
  missing_information?: boolean
  ordering?: string
  status?: string
  urgency?: string
  vendor?: string
}

export function listPurchaseRequests(filters: PurchaseRequestFilters = {}) {
  const params = new URLSearchParams()
  params.set('ordering', filters.ordering ?? '-updated_at')

  for (const [key, value] of Object.entries(filters)) {
    if (key === 'ordering' || value === undefined || value === '' || value === false) {
      continue
    }

    params.set(key, String(value))
  }

  return apiRequest<PaginatedPurchaseRequests>(`/requests/?${params.toString()}`)
}

export function getPurchaseRequest(id: string) {
  return apiRequest<PurchaseRequestResponse>(`/requests/${id}/`)
}

export function createPurchaseRequest(payload: PurchaseRequestPayload) {
  return apiRequest<PurchaseRequestResponse>('/requests/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function updatePurchaseRequest(id: string, payload: PurchaseRequestPayload) {
  return apiRequest<PurchaseRequestResponse>(`/requests/${id}/`, {
    body: JSON.stringify(payload),
    method: 'PATCH',
  })
}

export function submitPurchaseRequest(id: string) {
  return apiRequest<PurchaseRequestResponse>(`/requests/${id}/submit/`, {
    method: 'POST',
  })
}

export function reviewPurchaseRequest(id: string, payload: PurchaseRequestReviewPayload) {
  return apiRequest<PurchaseRequestResponse>(`/requests/${id}/review/`, {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}
