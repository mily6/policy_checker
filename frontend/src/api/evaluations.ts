import { apiRequest } from './http'

export type EvaluationRuleMatch = {
  rule_name: string
  matched: boolean
  reason: string
  missing_fields: string[]
  required_approvers: string[]
  risk_points: number
  reason_codes: string[]
  priority: number
}

export type PolicyEvaluation = {
  id: string
  decision: string
  evaluated_at: string
  duration_ms: number | null
  input_snapshot: Record<string, unknown>
  applied_policy_versions: Array<Record<string, string> | string>
  result_snapshot: Record<string, unknown>
  rule_matches: EvaluationRuleMatch[]
}

export function listRequestEvaluations(requestId: string) {
  return apiRequest<PolicyEvaluation[]>(`/requests/${requestId}/evaluations/`)
}
