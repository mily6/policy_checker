import { apiRequest } from './http'
import type { UserOption } from './users'

export type RoleCode =
  | 'REQUESTER'
  | 'REVIEWER'
  | 'POLICY_OWNER'
  | 'POLICY_APPROVER'
  | 'ADMIN'
  | 'AUDITOR'

export type PaginatedAdminResponse<T> = {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export type AdminUser = {
  id: string
  username: string
  email: string
  first_name: string
  last_name: string
  role_codes: RoleCode[]
  is_active: boolean
  is_staff: boolean
  is_superuser: boolean
  date_joined: string
  updated_at: string
}

export type AdminUserPayload = {
  username: string
  email: string
  first_name: string
  last_name: string
  role_codes: RoleCode[]
  is_active: boolean
  is_staff: boolean
  password?: string
}

export type AdminRole = {
  id: string
  code: RoleCode
  name: string
  description: string
  users_count: number
  created_at: string
  updated_at: string
}

export type AdminRolePayload = {
  code: RoleCode
  name: string
  description: string
}

export type DomainDictionaryCode =
  | 'POLICY_DOMAIN'
  | 'POLICY_STATUS'
  | 'REQUEST_TYPE'
  | 'PURCHASE_CATEGORY'
  | 'CURRENCY'
  | 'DATA_CLASSIFICATION'
  | 'URGENCY'
  | 'VENDOR_RISK'
  | 'RULE_SEVERITY'
  | 'CONDITION_JOINER'
  | 'ATTACHMENT_TYPE'
  | 'RULE_OPERATOR'
  | 'RULE_EFFECT'

export type DomainDictionaryEntry = {
  id: string
  dictionary: DomainDictionaryCode
  code: string
  label: string
  description: string
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export type DomainDictionaryEntryPayload = {
  dictionary: DomainDictionaryCode
  code: string
  label: string
  description: string
  is_active: boolean
  sort_order: number
}

export type SystemConfiguration = {
  id: string
  key: string
  value: Record<string, unknown>
  description: string
  is_public: boolean
  updated_by: UserOption | null
  created_at: string
  updated_at: string
}

export type SystemConfigurationPayload = {
  key: string
  value: Record<string, unknown>
  description: string
  is_public: boolean
}

export function listAdminUsers() {
  return apiRequest<PaginatedAdminResponse<AdminUser>>('/admin/users/')
}

export function createAdminUser(payload: AdminUserPayload) {
  return apiRequest<AdminUser>('/admin/users/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function updateAdminUser(id: string, payload: AdminUserPayload) {
  return apiRequest<AdminUser>(`/admin/users/${id}/`, {
    body: JSON.stringify(payload),
    method: 'PATCH',
  })
}

export function listAdminRoles() {
  return apiRequest<PaginatedAdminResponse<AdminRole>>('/admin/roles/')
}

export function createAdminRole(payload: AdminRolePayload) {
  return apiRequest<AdminRole>('/admin/roles/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function updateAdminRole(id: string, payload: AdminRolePayload) {
  return apiRequest<AdminRole>(`/admin/roles/${id}/`, {
    body: JSON.stringify(payload),
    method: 'PATCH',
  })
}

export function listDomainDictionaryEntries() {
  return apiRequest<PaginatedAdminResponse<DomainDictionaryEntry>>('/admin/domain-dictionaries/')
}

export function createDomainDictionaryEntry(payload: DomainDictionaryEntryPayload) {
  return apiRequest<DomainDictionaryEntry>('/admin/domain-dictionaries/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function updateDomainDictionaryEntry(id: string, payload: DomainDictionaryEntryPayload) {
  return apiRequest<DomainDictionaryEntry>(`/admin/domain-dictionaries/${id}/`, {
    body: JSON.stringify(payload),
    method: 'PATCH',
  })
}

export function listSystemConfigurations() {
  return apiRequest<PaginatedAdminResponse<SystemConfiguration>>('/admin/system-configuration/')
}

export function createSystemConfiguration(payload: SystemConfigurationPayload) {
  return apiRequest<SystemConfiguration>('/admin/system-configuration/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function updateSystemConfiguration(id: string, payload: SystemConfigurationPayload) {
  return apiRequest<SystemConfiguration>(`/admin/system-configuration/${id}/`, {
    body: JSON.stringify(payload),
    method: 'PATCH',
  })
}
