import { apiRequest } from './http'

export type RuleSeverity = 'INFO' | 'WARNING' | 'BLOCKER'
export type ConditionJoiner = 'ALL' | 'ANY'

export type Rule = {
  id: string
  policy_version: {
    id: string
    policy_name: string
    version_number: number
    status: string
  }
  name: string
  description: string
  severity: RuleSeverity
  condition_joiner: ConditionJoiner
  condition: Record<string, unknown>
  effect: Array<Record<string, unknown>>
  reason: string
  enabled: boolean
  priority: number
  created_at: string
  updated_at: string
}

export type PaginatedRules = {
  count: number
  next: string | null
  previous: string | null
  results: Rule[]
}

export type RuleTestPayload = {
  input_data: Record<string, unknown>
  policy_version_id?: string | null
}

export type RulePayload = {
  policy_version_id: string
  name: string
  description: string
  severity: RuleSeverity
  condition_joiner: ConditionJoiner
  condition: Record<string, unknown>
  effect: Array<Record<string, unknown>>
  reason: string
  enabled: boolean
  priority: number
}

export type RuleImportItem = Omit<RulePayload, 'policy_version_id'>

export type RuleExport = {
  schema_version: number
  exported_at: string
  exported_by: string
  count: number
  rules: RuleImportItem[]
}

export type RuleImportPayload = {
  policy_version_id: string
  replace_existing: boolean
  rules: RuleImportItem[]
}

export type RuleImportResult = {
  imported_count: number
  policy_version_id: string
  rules: Rule[]
}

export type RuleTestResult = {
  decision: string
  matched_rules: Array<Record<string, unknown>>
  unmatched_rules: Array<Record<string, unknown>>
  missing_fields: string[]
  required_approvers: string[]
  reasons: string[]
  next_steps: string[]
  reason_codes: string[]
  risk_points: number
  facts: Record<string, unknown>
  applied_policy_versions: Array<Record<string, string>>
  rules_tested: number
}

export function listRules() {
  return apiRequest<PaginatedRules>('/rules/')
}

export function createRule(payload: RulePayload) {
  return apiRequest<Rule>('/rules/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function updateRule(id: string, payload: RulePayload) {
  return apiRequest<Rule>(`/rules/${id}/`, {
    body: JSON.stringify(payload),
    method: 'PATCH',
  })
}

export function deleteRule(id: string) {
  return apiRequest<null>(`/rules/${id}/`, {
    method: 'DELETE',
  })
}

export function testRules(payload: RuleTestPayload) {
  return apiRequest<RuleTestResult>('/rules/test/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function exportRules(policyVersionId?: string) {
  const query = policyVersionId ? `?policy_version=${encodeURIComponent(policyVersionId)}` : ''
  return apiRequest<RuleExport>(`/rules/export/${query}`)
}

export function importRules(payload: RuleImportPayload) {
  return apiRequest<RuleImportResult>('/rules/import/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}
