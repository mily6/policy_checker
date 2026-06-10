import { apiRequest } from './http'

export type DashboardMetric = {
  label: string
  value: string
  trend: string
  tone: 'green' | 'amber' | 'red' | 'blue'
}

export type DashboardTopFiredRule = {
  rule_name: string
  fired_count: number
}

export type DashboardSummary = {
  generated_at: string
  scope: string
  total_requests: number
  created_last_7_days: number
  auto_approved: number
  automation_rate: number
  needs_review: number
  rejected: number
  high_urgency_review: number
  missing_information: number
  average_decision_time_hours: number | null
  top_missing_field: string | null
  top_missing_fields: string[]
  top_fired_rules: DashboardTopFiredRule[]
  total_policies: number
  policies_created_last_7_days: number
  draft_policy_versions: number
  policy_versions_in_review: number
  published_policy_versions: number
  archived_policy_versions: number
  total_rules: number
  enabled_rules: number
  global_total_policies: number
  global_policies_created_last_7_days: number
  global_draft_policy_versions: number
  global_policy_versions_in_review: number
  global_published_policy_versions: number
  global_archived_policy_versions: number
  global_total_rules: number
  global_enabled_rules: number
  cards: DashboardMetric[]
  policy_cards: DashboardMetric[]
  global_policy_cards: DashboardMetric[]
}

export function getDashboardSummary() {
  return apiRequest<DashboardSummary>('/dashboard/summary/')
}
