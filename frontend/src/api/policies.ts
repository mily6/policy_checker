import { apiRequest } from './http'

export type PolicyDomain = 'PROCUREMENT' | 'VENDOR_RISK' | 'DATA_SECURITY' | 'FINANCE'
export type PolicyStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED'

export type PolicyUserSummary = {
  id: string
  username: string
  email: string
  first_name: string
  last_name: string
}

export type Policy = {
  id: string
  name: string
  description: string
  domain: PolicyDomain
  status: PolicyStatus
  owner: PolicyUserSummary
  current_version: PolicyVersionSummary | null
  versions_count: number
  rules_count: number
  created_at: string
  updated_at: string
}

export type PolicyVersionSummary = {
  id: string
  version_number: number
  status: PolicyStatus
  effective_from: string | null
  effective_to: string | null
}

export type PolicyVersion = PolicyVersionSummary & {
  policy: string
  policy_name: string
  policy_domain: PolicyDomain
  author: PolicyUserSummary
  change_summary: string
  rules_count: number
  created_at: string
  updated_at: string
}

export type PaginatedPolicies = {
  count: number
  next: string | null
  previous: string | null
  results: Policy[]
}

export type PaginatedPolicyVersions = {
  count: number
  next: string | null
  previous: string | null
  results: PolicyVersion[]
}

export type PolicyPayload = {
  name: string
  description: string
  domain: PolicyDomain
}

export type PolicyVersionCreatePayload = {
  change_summary?: string
  clone_from_current: boolean
}

export type PolicyVersionRejectPayload = {
  reason?: string
}

export type PolicyVersionUnarchivePayload = {
  comment: string
}

export function listPolicies() {
  return apiRequest<PaginatedPolicies>('/policies/')
}

export function createPolicy(payload: PolicyPayload) {
  return apiRequest<Policy>('/policies/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function updatePolicy(id: string, payload: PolicyPayload) {
  return apiRequest<Policy>(`/policies/${id}/`, {
    body: JSON.stringify(payload),
    method: 'PATCH',
  })
}

export function archivePolicy(id: string) {
  return apiRequest<Policy>(`/policies/${id}/archive/`, {
    method: 'POST',
  })
}

export function listPolicyVersions() {
  return apiRequest<PaginatedPolicyVersions>('/policy-versions/')
}

export function createPolicyVersion(policyId: string, payload: PolicyVersionCreatePayload) {
  return apiRequest<PolicyVersion>(`/policies/${policyId}/create_version/`, {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function submitPolicyVersionForReview(id: string) {
  return apiRequest<PolicyVersion>(`/policy-versions/${id}/submit_for_review/`, {
    method: 'POST',
  })
}

export function publishPolicyVersion(id: string) {
  return apiRequest<PolicyVersion>(`/policy-versions/${id}/publish/`, {
    method: 'POST',
  })
}

export function rejectPolicyVersion(id: string, payload: PolicyVersionRejectPayload) {
  return apiRequest<PolicyVersion>(`/policy-versions/${id}/reject/`, {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function archivePolicyVersion(id: string) {
  return apiRequest<PolicyVersion>(`/policy-versions/${id}/archive/`, {
    method: 'POST',
  })
}

export function unarchivePolicyVersion(id: string, payload: PolicyVersionUnarchivePayload) {
  return apiRequest<PolicyVersion>(`/policy-versions/${id}/unarchive/`, {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}
