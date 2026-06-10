import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useState } from 'react'

import {
  createAdminUser,
  createDomainDictionaryEntry,
  createSystemConfiguration,
  listAdminUsers,
  listDomainDictionaryEntries,
  listSystemConfigurations,
  updateAdminUser,
  updateDomainDictionaryEntry,
  updateSystemConfiguration,
  type AdminUser,
  type DomainDictionaryCode,
  type DomainDictionaryEntry,
  type RoleCode,
  type SystemConfiguration,
} from './api/admin'
import {
  createRequestAttachment,
  listRequestAttachments,
  type AttachmentType,
  type RequestAttachment,
} from './api/attachments'
import { exportAuditEvents, listAuditEvents, type AuditEvent } from './api/audit'
import { getCurrentUser, login, logout } from './api/auth'
import {
  createRequestComment,
  listRequestComments,
  type RequestComment,
} from './api/comments'
import {
  getDashboardSummary,
  type DashboardMetric,
  type DashboardTopFiredRule,
} from './api/dashboard'
import { listRequestEvaluations, type PolicyEvaluation } from './api/evaluations'
import { ApiRequestError } from './api/http'
import { listRequestOverrides, type ManualOverride } from './api/overrides'
import {
  archivePolicy,
  archivePolicyVersion,
  createPolicy,
  createPolicyVersion,
  listPolicies,
  listPolicyVersions,
  publishPolicyVersion,
  rejectPolicyVersion,
  submitPolicyVersionForReview,
  unarchivePolicyVersion,
  updatePolicy,
  type Policy,
  type PolicyDomain,
  type PolicyVersion,
} from './api/policies'
import {
  createPurchaseRequest,
  getPurchaseRequest,
  listPurchaseRequests,
  reviewPurchaseRequest,
  submitPurchaseRequest,
  updatePurchaseRequest,
  type PurchaseRequestPayload,
  type PurchaseRequestFilters,
  type PurchaseRequestResponse,
  type ReviewAction,
} from './api/requests'
import {
  createRule,
  deleteRule,
  exportRules,
  importRules,
  listRules,
  testRules,
  updateRule,
  type ConditionJoiner,
  type Rule,
  type RuleImportItem,
  type RuleSeverity,
  type RuleTestResult,
} from './api/rules'
import { listUserOptions, type UserOption } from './api/users'
import './App.css'

type SectionKey = 'dashboard' | 'requests' | 'policies' | 'rule-testing' | 'admin' | 'audit-log'

type Decision =
  | 'APPROVED'
  | 'REQUIRES_REVIEW'
  | 'REJECTED'
  | 'MISSING_INFORMATION'

type RequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'NEEDS_INFORMATION'
  | 'IN_REVIEW'
  | 'AUTO_APPROVED'
  | 'APPROVED'
  | 'APPROVED_WITH_EXCEPTION'
  | 'REJECTED'
  | 'CANCELLED'

type WorkItem = {
  apiId: string
  id: string
  title: string
  vendor: string
  category: string
  amount: string
  owner: string
  status: RequestStatus
  decision: Decision | null
  approvers: string[]
  age: string
}

type Metric = DashboardMetric
type TopFiredRule = DashboardTopFiredRule

type RequestType =
  | 'NEW_VENDOR'
  | 'NEW_SOFTWARE'
  | 'SOFTWARE_RENEWAL'
  | 'CONSULTING_SERVICE'
  | 'HARDWARE_PURCHASE'
  | 'EXCEPTION_REQUEST'

type PurchaseCategory =
  | 'SAAS'
  | 'HARDWARE'
  | 'CONSULTING'
  | 'MARKETING_SERVICE'
  | 'CLOUD_SERVICE'
  | 'DATA_PROVIDER'
  | 'OTHER'

type Currency = 'EUR' | 'PLN' | 'USD' | 'GBP'
type Urgency = 'LOW' | 'NORMAL' | 'HIGH' | 'EMERGENCY'
type VendorRisk = 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN'
type DataClassification =
  | 'NONE'
  | 'PUBLIC'
  | 'INTERNAL'
  | 'CONFIDENTIAL'
  | 'PERSONAL_DATA'
  | 'SENSITIVE_PERSONAL_DATA'

type NullableBoolean = 'UNKNOWN' | 'YES' | 'NO'
type FormStatus =
  | 'idle'
  | 'saving-draft'
  | 'draft-saved'
  | 'draft-error'
  | 'missing'
  | 'submitting'
  | 'submitted'
  | 'submit-error'
type OwnerLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'
type QueueLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'
type DashboardLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'
type DetailLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'
type RequestActivityLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'
type CommentPostStatus = 'idle' | 'submitting' | 'complete' | 'error'
type AttachmentUploadStatus = 'idle' | 'uploading' | 'complete' | 'error'
type EvidenceResubmitStatus = 'idle' | 'submitting' | 'complete' | 'error'
type AuditLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'
type AuditExportStatus = 'idle' | 'exporting' | 'complete' | 'error'
type PolicyWorkbenchStatus = 'idle' | 'loading' | 'loaded' | 'error'
type PolicyMutationStatus = 'idle' | 'submitting' | 'complete' | 'error'
type RuleTestStatus = 'idle' | 'running' | 'complete' | 'error'
type ReviewStatus = 'idle' | 'submitting' | 'complete' | 'error'
type AdminLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'
type AdminMutationStatus = 'idle' | 'submitting' | 'complete' | 'error'
type RuleTransferStatus = 'idle' | 'exporting' | 'importing' | 'complete' | 'error'
type CommentVisibility = 'PUBLIC' | 'INTERNAL'
type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated'
type LoginStatus = 'idle' | 'submitting' | 'error'

type LoginForm = {
  username: string
  password: string
}

type FieldValidationIssue = {
  field: string
  label: string
  message?: string
}

type RequestDraftForm = {
  title: string
  description: string
  type: RequestType | ''
  category: PurchaseCategory | ''
  annual_cost: string
  currency: Currency | ''
  department: string
  business_owner_id: string
  vendor_name: string
  vendor_country: string
  vendor_risk: VendorRisk
  processes_personal_data: boolean
  data_categories: string
  data_classification: DataClassification
  has_dpa: NullableBoolean
  personal_data_transfer_outside_eea: NullableBoolean
  security_questionnaire_required: boolean
  urgency: Urgency
  justification: string
}

type QueueFilters = {
  category: PurchaseCategory | ''
  missingInformation: boolean
  status: RequestStatus | ''
  urgency: Urgency | ''
  vendor: string
}

type PolicyEditorForm = {
  selected_policy_id: string
  name: string
  description: string
  domain: PolicyDomain
}

type PolicyVersionLifecycleForm = {
  policy_id: string
  change_summary: string
  clone_from_current: boolean
  lifecycle_version_id: string
  reject_reason: string
  unarchive_comment: string
}

type RuleEditorForm = {
  selected_rule_id: string
  policy_version_id: string
  name: string
  description: string
  severity: RuleSeverity
  condition_joiner: ConditionJoiner
  condition: string
  effect: string
  reason: string
  enabled: boolean
  priority: string
}

type RuleImportForm = {
  policy_version_id: string
  replace_existing: boolean
  payload: string
}

type AdminUserForm = {
  selected_user_id: string
  username: string
  email: string
  first_name: string
  last_name: string
  password: string
  role_codes: RoleCode[]
  is_active: boolean
  is_staff: boolean
}

type DomainDictionaryForm = {
  selected_entry_id: string
  dictionary: DomainDictionaryCode
  code: string
  label: string
  description: string
  is_active: boolean
  sort_order: string
}

type SystemConfigurationForm = {
  selected_configuration_id: string
  key: string
  value: string
  description: string
  is_public: boolean
}

type SelectOption<T extends string> = {
  value: T
  label: string
}

type SubmitField = {
  field: keyof RequestDraftForm
  apiField: string
  label: string
}

const mainNavigation: Array<{ id: SectionKey; label: string; href: string }> = [
  { id: 'dashboard', label: 'Dashboard', href: '#dashboard' },
  { id: 'requests', label: 'Requests', href: '#requests' },
  { id: 'policies', label: 'Policies', href: '#policies' },
  { id: 'rule-testing', label: 'Rule Testing', href: '#rule-testing' },
  { id: 'admin', label: 'Admin', href: '#admin' },
  { id: 'audit-log', label: 'Audit Log', href: '#audit-log' },
]

const policyDomainOptions: SelectOption<PolicyDomain>[] = [
  { value: 'PROCUREMENT', label: 'Procurement' },
  { value: 'VENDOR_RISK', label: 'Vendor risk' },
  { value: 'DATA_SECURITY', label: 'Data security' },
  { value: 'FINANCE', label: 'Finance' },
]

const ruleSeverityOptions: SelectOption<RuleSeverity>[] = [
  { value: 'INFO', label: 'Info' },
  { value: 'WARNING', label: 'Warning' },
  { value: 'BLOCKER', label: 'Blocker' },
]

const conditionJoinerOptions: SelectOption<ConditionJoiner>[] = [
  { value: 'ALL', label: 'All conditions' },
  { value: 'ANY', label: 'Any condition' },
]

const requestTypeOptions: SelectOption<RequestType>[] = [
  { value: 'NEW_VENDOR', label: 'New vendor' },
  { value: 'NEW_SOFTWARE', label: 'New software' },
  { value: 'SOFTWARE_RENEWAL', label: 'Software renewal' },
  { value: 'CONSULTING_SERVICE', label: 'Consulting service' },
  { value: 'HARDWARE_PURCHASE', label: 'Hardware purchase' },
  { value: 'EXCEPTION_REQUEST', label: 'Exception request' },
]

const categoryOptions: SelectOption<PurchaseCategory>[] = [
  { value: 'SAAS', label: 'SaaS' },
  { value: 'HARDWARE', label: 'Hardware' },
  { value: 'CONSULTING', label: 'Consulting' },
  { value: 'MARKETING_SERVICE', label: 'Marketing service' },
  { value: 'CLOUD_SERVICE', label: 'Cloud service' },
  { value: 'DATA_PROVIDER', label: 'Data provider' },
  { value: 'OTHER', label: 'Other' },
]

const currencyOptions: SelectOption<Currency>[] = [
  { value: 'EUR', label: 'EUR' },
  { value: 'PLN', label: 'PLN' },
  { value: 'USD', label: 'USD' },
  { value: 'GBP', label: 'GBP' },
]

const urgencyOptions: SelectOption<Urgency>[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'HIGH', label: 'High' },
  { value: 'EMERGENCY', label: 'Emergency' },
]

const vendorRiskOptions: SelectOption<VendorRisk>[] = [
  { value: 'UNKNOWN', label: 'Unknown' },
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
]

const dataClassificationOptions: SelectOption<DataClassification>[] = [
  { value: 'NONE', label: 'None' },
  { value: 'PUBLIC', label: 'Public' },
  { value: 'INTERNAL', label: 'Internal' },
  { value: 'CONFIDENTIAL', label: 'Confidential' },
  { value: 'PERSONAL_DATA', label: 'Personal data' },
  { value: 'SENSITIVE_PERSONAL_DATA', label: 'Sensitive personal data' },
]

const requiredSubmitFields: SubmitField[] = [
  { field: 'title', apiField: 'title', label: 'Title' },
  { field: 'description', apiField: 'description', label: 'Description' },
  { field: 'type', apiField: 'type', label: 'Request type' },
  { field: 'category', apiField: 'category', label: 'Category' },
  { field: 'annual_cost', apiField: 'annual_cost', label: 'Annual cost' },
  { field: 'currency', apiField: 'currency', label: 'Currency' },
  { field: 'department', apiField: 'department', label: 'Department' },
  { field: 'business_owner_id', apiField: 'business_owner', label: 'Business owner' },
  { field: 'vendor_name', apiField: 'vendor_name', label: 'Vendor name' },
  { field: 'vendor_country', apiField: 'vendor_country', label: 'Vendor country' },
  { field: 'urgency', apiField: 'urgency', label: 'Urgency' },
  { field: 'justification', apiField: 'justification', label: 'Justification' },
]

const personalDataSubmitFields: SubmitField[] = [
  { field: 'data_categories', apiField: 'data_categories', label: 'Data categories' },
  { field: 'has_dpa', apiField: 'has_dpa', label: 'DPA status' },
  {
    field: 'personal_data_transfer_outside_eea',
    apiField: 'personal_data_transfer_outside_eea',
    label: 'EEA transfer status',
  },
]

const initialRequestForm: RequestDraftForm = {
  title: '',
  description: '',
  type: '',
  category: '',
  annual_cost: '',
  currency: '',
  department: '',
  business_owner_id: '',
  vendor_name: '',
  vendor_country: '',
  vendor_risk: 'UNKNOWN',
  processes_personal_data: false,
  data_categories: '',
  data_classification: 'NONE',
  has_dpa: 'UNKNOWN',
  personal_data_transfer_outside_eea: 'UNKNOWN',
  security_questionnaire_required: false,
  urgency: 'NORMAL',
  justification: '',
}

const initialLoginForm: LoginForm = {
  username: '',
  password: '',
}

const initialQueueFilters: QueueFilters = {
  category: '',
  missingInformation: false,
  status: '',
  urgency: '',
  vendor: '',
}

const initialPolicyEditorForm: PolicyEditorForm = {
  selected_policy_id: '',
  name: '',
  description: '',
  domain: 'PROCUREMENT',
}

const initialPolicyVersionLifecycleForm: PolicyVersionLifecycleForm = {
  policy_id: '',
  change_summary: '',
  clone_from_current: true,
  lifecycle_version_id: '',
  reject_reason: '',
  unarchive_comment: '',
}

const initialRuleEditorForm: RuleEditorForm = {
  selected_rule_id: '',
  policy_version_id: '',
  name: '',
  description: '',
  severity: 'WARNING',
  condition_joiner: 'ALL',
  condition: JSON.stringify({ conditions: [] }, null, 2),
  effect: JSON.stringify([], null, 2),
  reason: '',
  enabled: true,
  priority: '100',
}

const initialRuleImportForm: RuleImportForm = {
  policy_version_id: '',
  replace_existing: false,
  payload: JSON.stringify({ rules: [] }, null, 2),
}

const initialAdminUserForm: AdminUserForm = {
  selected_user_id: '',
  username: '',
  email: '',
  first_name: '',
  last_name: '',
  password: '',
  role_codes: ['REQUESTER'],
  is_active: true,
  is_staff: false,
}

const initialDomainDictionaryForm: DomainDictionaryForm = {
  selected_entry_id: '',
  dictionary: 'POLICY_DOMAIN',
  code: '',
  label: '',
  description: '',
  is_active: true,
  sort_order: '100',
}

const initialSystemConfigurationForm: SystemConfigurationForm = {
  selected_configuration_id: '',
  key: '',
  value: JSON.stringify({}, null, 2),
  description: '',
  is_public: false,
}

const roleCodeOptions: Array<{ value: RoleCode; label: string }> = [
  { value: 'REQUESTER', label: 'Requester' },
  { value: 'REVIEWER', label: 'Reviewer' },
  { value: 'POLICY_OWNER', label: 'Policy owner' },
  { value: 'POLICY_APPROVER', label: 'Policy approver' },
  { value: 'AUDITOR', label: 'Auditor' },
  { value: 'ADMIN', label: 'Admin' },
]

const domainDictionaryOptions: Array<{ value: DomainDictionaryCode; label: string }> = [
  { value: 'POLICY_DOMAIN', label: 'Policy domains' },
  { value: 'POLICY_STATUS', label: 'Policy statuses' },
  { value: 'REQUEST_TYPE', label: 'Request types' },
  { value: 'PURCHASE_CATEGORY', label: 'Purchase categories' },
  { value: 'CURRENCY', label: 'Currencies' },
  { value: 'DATA_CLASSIFICATION', label: 'Data classifications' },
  { value: 'URGENCY', label: 'Urgencies' },
  { value: 'VENDOR_RISK', label: 'Vendor risks' },
  { value: 'RULE_SEVERITY', label: 'Rule severities' },
  { value: 'CONDITION_JOINER', label: 'Condition joiners' },
  { value: 'ATTACHMENT_TYPE', label: 'Attachment types' },
  { value: 'RULE_OPERATOR', label: 'Rule operators' },
  { value: 'RULE_EFFECT', label: 'Rule effects' },
]

const defaultRuleTestInput = JSON.stringify(
  {
    type: 'NEW_SOFTWARE',
    category: 'SAAS',
    annual_cost: 8000,
    currency: 'EUR',
    department: 'Engineering',
    vendor_country: 'US',
    vendor_risk: 'MEDIUM',
    processes_personal_data: false,
    data_classification: 'INTERNAL',
    urgency: 'NORMAL',
  },
  null,
  2,
)

const reviewActionOptions: Array<{ value: ReviewAction; label: string }> = [
  { value: 'APPROVE', label: 'Approve request' },
  { value: 'APPROVE_WITH_EXCEPTION', label: 'Approve with exception' },
  { value: 'REJECT', label: 'Reject request' },
  { value: 'REQUEST_INFORMATION', label: 'Escalate: request information' },
]

const commentVisibilityOptions: Array<{ value: CommentVisibility; label: string }> = [
  { value: 'PUBLIC', label: 'Public comment' },
  { value: 'INTERNAL', label: 'Internal reviewer note' },
]

const attachmentTypeOptions: Array<{ value: AttachmentType; label: string }> = [
  { value: 'DPA', label: 'DPA' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'APPROVAL_MAIL', label: 'Approval mail' },
  { value: 'SECURITY_QUESTIONNAIRE', label: 'Security questionnaire' },
  { value: 'VENDOR_ASSESSMENT', label: 'Vendor assessment' },
  { value: 'OTHER', label: 'Other' },
]

const requestStatusValues: RequestStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'AUTO_APPROVED',
  'NEEDS_INFORMATION',
  'IN_REVIEW',
  'APPROVED',
  'REJECTED',
  'APPROVED_WITH_EXCEPTION',
  'CANCELLED',
]

const decisionValues: Decision[] = [
  'APPROVED',
  'REQUIRES_REVIEW',
  'REJECTED',
  'MISSING_INFORMATION',
]

function App() {
  const [currentUser, setCurrentUser] = useState<UserOption | null>(null)
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking')
  const [loginForm, setLoginForm] = useState<LoginForm>(initialLoginForm)
  const [loginStatus, setLoginStatus] = useState<LoginStatus>('idle')
  const [authErrorMessage, setAuthErrorMessage] = useState('')
  const [requestForm, setRequestForm] = useState<RequestDraftForm>(initialRequestForm)
  const [requestValidationIssues, setRequestValidationIssues] = useState<FieldValidationIssue[]>([])
  const [formStatus, setFormStatus] = useState<FormStatus>('idle')
  const [savedRequest, setSavedRequest] = useState<PurchaseRequestResponse | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [apiErrorMessage, setApiErrorMessage] = useState('')
  const [businessOwnerOptions, setBusinessOwnerOptions] = useState<UserOption[]>([])
  const [ownerLoadStatus, setOwnerLoadStatus] = useState<OwnerLoadStatus>('idle')
  const [requestQueue, setRequestQueue] = useState<WorkItem[]>([])
  const [queueFilters, setQueueFilters] = useState<QueueFilters>(initialQueueFilters)
  const [queueLoadStatus, setQueueLoadStatus] = useState<QueueLoadStatus>('idle')
  const [queueErrorMessage, setQueueErrorMessage] = useState('')
  const [dashboardMetrics, setDashboardMetrics] = useState<Metric[]>([])
  const [policyDashboardMetrics, setPolicyDashboardMetrics] = useState<Metric[]>([])
  const [globalPolicyDashboardMetrics, setGlobalPolicyDashboardMetrics] = useState<Metric[]>([])
  const [topFiredRules, setTopFiredRules] = useState<TopFiredRule[]>([])
  const [dashboardLoadStatus, setDashboardLoadStatus] =
    useState<DashboardLoadStatus>('idle')
  const [dashboardErrorMessage, setDashboardErrorMessage] = useState('')
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<PurchaseRequestResponse | null>(null)
  const [detailLoadStatus, setDetailLoadStatus] = useState<DetailLoadStatus>('idle')
  const [detailErrorMessage, setDetailErrorMessage] = useState('')
  const [requestComments, setRequestComments] = useState<RequestComment[]>([])
  const [requestAttachments, setRequestAttachments] = useState<RequestAttachment[]>([])
  const [requestEvaluations, setRequestEvaluations] = useState<PolicyEvaluation[]>([])
  const [requestOverrides, setRequestOverrides] = useState<ManualOverride[]>([])
  const [requestActivityStatus, setRequestActivityStatus] =
    useState<RequestActivityLoadStatus>('idle')
  const [requestActivityError, setRequestActivityError] = useState('')
  const [newCommentBody, setNewCommentBody] = useState('')
  const [commentValidationIssues, setCommentValidationIssues] = useState<FieldValidationIssue[]>([])
  const [newCommentVisibility, setNewCommentVisibility] =
    useState<CommentVisibility>('PUBLIC')
  const [commentPostStatus, setCommentPostStatus] = useState<CommentPostStatus>('idle')
  const [commentPostError, setCommentPostError] = useState('')
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  const [attachmentValidationIssues, setAttachmentValidationIssues] = useState<FieldValidationIssue[]>([])
  const [attachmentType, setAttachmentType] = useState<AttachmentType>('OTHER')
  const [attachmentDescription, setAttachmentDescription] = useState('')
  const [attachmentUploadStatus, setAttachmentUploadStatus] =
    useState<AttachmentUploadStatus>('idle')
  const [attachmentUploadError, setAttachmentUploadError] = useState('')
  const [evidenceResubmitStatus, setEvidenceResubmitStatus] =
    useState<EvidenceResubmitStatus>('idle')
  const [evidenceResubmitError, setEvidenceResubmitError] = useState('')
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
  const [auditLoadStatus, setAuditLoadStatus] = useState<AuditLoadStatus>('idle')
  const [auditErrorMessage, setAuditErrorMessage] = useState('')
  const [auditExportStatus, setAuditExportStatus] = useState<AuditExportStatus>('idle')
  const [auditExportError, setAuditExportError] = useState('')
  const [policies, setPolicies] = useState<Policy[]>([])
  const [policyVersions, setPolicyVersions] = useState<PolicyVersion[]>([])
  const [rules, setRules] = useState<Rule[]>([])
  const [policyWorkbenchStatus, setPolicyWorkbenchStatus] =
    useState<PolicyWorkbenchStatus>('idle')
  const [policyWorkbenchError, setPolicyWorkbenchError] = useState('')
  const [policyEditorForm, setPolicyEditorForm] = useState<PolicyEditorForm>(
    initialPolicyEditorForm,
  )
  const [policyValidationIssues, setPolicyValidationIssues] = useState<FieldValidationIssue[]>([])
  const [policyVersionForm, setPolicyVersionForm] =
    useState<PolicyVersionLifecycleForm>(initialPolicyVersionLifecycleForm)
  const [versionValidationIssues, setVersionValidationIssues] = useState<FieldValidationIssue[]>([])
  const [ruleEditorForm, setRuleEditorForm] = useState<RuleEditorForm>(
    initialRuleEditorForm,
  )
  const [ruleValidationIssues, setRuleValidationIssues] = useState<FieldValidationIssue[]>([])
  const [policyMutationStatus, setPolicyMutationStatus] =
    useState<PolicyMutationStatus>('idle')
  const [policyMutationMessage, setPolicyMutationMessage] = useState('')
  const [versionMutationStatus, setVersionMutationStatus] =
    useState<PolicyMutationStatus>('idle')
  const [versionMutationMessage, setVersionMutationMessage] = useState('')
  const [ruleMutationStatus, setRuleMutationStatus] =
    useState<PolicyMutationStatus>('idle')
  const [ruleMutationMessage, setRuleMutationMessage] = useState('')
  const [ruleImportForm, setRuleImportForm] = useState<RuleImportForm>(initialRuleImportForm)
  const [ruleImportValidationIssues, setRuleImportValidationIssues] = useState<FieldValidationIssue[]>([])
  const [ruleTransferStatus, setRuleTransferStatus] = useState<RuleTransferStatus>('idle')
  const [ruleTransferMessage, setRuleTransferMessage] = useState('')
  const [ruleTestInput, setRuleTestInput] = useState(defaultRuleTestInput)
  const [selectedRuleTestVersionId, setSelectedRuleTestVersionId] = useState('')
  const [ruleTestStatus, setRuleTestStatus] = useState<RuleTestStatus>('idle')
  const [ruleTestResult, setRuleTestResult] = useState<RuleTestResult | null>(null)
  const [ruleTestError, setRuleTestError] = useState('')
  const [reviewAction, setReviewAction] = useState<ReviewAction>('APPROVE')
  const [reviewReason, setReviewReason] = useState('')
  const [reviewComment, setReviewComment] = useState('')
  const [reviewValidationIssues, setReviewValidationIssues] = useState<FieldValidationIssue[]>([])
  const [reviewApprovedById, setReviewApprovedById] = useState('')
  const [reviewAttachmentId, setReviewAttachmentId] = useState('')
  const [reviewVisibility, setReviewVisibility] = useState<CommentVisibility>('PUBLIC')
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus>('idle')
  const [reviewError, setReviewError] = useState('')
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([])
  const [domainDictionaryEntries, setDomainDictionaryEntries] = useState<DomainDictionaryEntry[]>([])
  const [systemConfigurations, setSystemConfigurations] = useState<SystemConfiguration[]>([])
  const [adminLoadStatus, setAdminLoadStatus] = useState<AdminLoadStatus>('idle')
  const [adminErrorMessage, setAdminErrorMessage] = useState('')
  const [adminUserForm, setAdminUserForm] = useState<AdminUserForm>(initialAdminUserForm)
  const [adminUserValidationIssues, setAdminUserValidationIssues] = useState<FieldValidationIssue[]>([])
  const [domainDictionaryForm, setDomainDictionaryForm] = useState<DomainDictionaryForm>(
    initialDomainDictionaryForm,
  )
  const [dictionaryValidationIssues, setDictionaryValidationIssues] = useState<FieldValidationIssue[]>([])
  const [systemConfigurationForm, setSystemConfigurationForm] =
    useState<SystemConfigurationForm>(initialSystemConfigurationForm)
  const [configurationValidationIssues, setConfigurationValidationIssues] = useState<FieldValidationIssue[]>([])
  const [adminMutationStatus, setAdminMutationStatus] = useState<AdminMutationStatus>('idle')
  const [adminMutationMessage, setAdminMutationMessage] = useState('')
  const missingSubmitFields = getMissingSubmitFields(requestForm)
  const isSubmitReady = missingSubmitFields.length === 0
  const requestPayload = buildRequestDraftPayload(requestForm)
  const formStatusMessage = getFormStatusMessage(
    formStatus,
    missingSubmitFields.length,
    savedRequest,
    apiErrorMessage,
  )
  const isBusy = formStatus === 'saving-draft' || formStatus === 'submitting'
  const canViewDashboard = userHasAnyRole(currentUser, ['REVIEWER', 'POLICY_OWNER', 'POLICY_APPROVER'])
  const canCreateRequests = userHasAnyRole(currentUser, ['REQUESTER'])
  const canViewRequests = userHasAnyRole(currentUser, ['REQUESTER', 'REVIEWER', 'AUDITOR'])
  const canViewPolicyWorkbench = userHasAnyRole(currentUser, ['POLICY_OWNER', 'POLICY_APPROVER'])
  const canManagePolicyDefinitions = userHasAnyRole(currentUser, ['POLICY_OWNER'])
  const canApprovePolicyDefinitions = userHasAnyRole(currentUser, ['POLICY_APPROVER'])
  const canRunRuleTests = userHasAnyRole(currentUser, ['POLICY_OWNER'])
  const canReviewRequests = userHasAnyRole(currentUser, ['REVIEWER'])
  const canViewAuditLog = userHasAnyRole(currentUser, ['AUDITOR'])
  const canManageAdmin = userHasAnyRole(currentUser, ['ADMIN'])
  const isRequesterFocusedView = isRequesterOnlyUser(currentUser)
  const isReviewerFocusedView = isReviewerOnlyUser(currentUser)
  const isPolicyOwnerFocusedView = isPolicyOwnerOnlyUser(currentUser)
  const isPolicyApproverFocusedView = isPolicyApproverOnlyUser(currentUser)
  const visibleQueueFilters = getVisibleQueueFilters(queueFilters, isReviewerFocusedView)
  const canShowDashboardSection = authStatus !== 'authenticated' || canViewDashboard
  const sectionAccess: Record<SectionKey, boolean> = {
    dashboard: canShowDashboardSection,
    requests: canViewRequests,
    policies: canViewPolicyWorkbench,
    'rule-testing': canRunRuleTests,
    admin: canManageAdmin,
    'audit-log': canViewAuditLog,
  }
  const visibleNavigation = mainNavigation
    .filter((item) => sectionAccess[item.id])
    .map((item) =>
      isRequesterFocusedView && item.id === 'requests'
        ? { ...item, label: 'My Requests' }
        : isReviewerFocusedView && item.id === 'requests'
          ? { ...item, label: 'Review Queue' }
          : isPolicyOwnerFocusedView && item.id === 'dashboard'
            ? { ...item, label: 'Policy Dashboard' }
            : isPolicyApproverFocusedView && item.id === 'dashboard'
              ? { ...item, label: 'Policy Dashboard' }
            : isPolicyOwnerFocusedView && item.id === 'policies'
              ? { ...item, label: 'Policy Workbench' }
              : isPolicyApproverFocusedView && item.id === 'policies'
                ? { ...item, label: 'Policy Approval' }
        : item,
    )
  const canAddRequestActivity = Boolean(
    selectedRequest &&
      currentUser &&
      (canReviewRequests ||
        isRequestParticipant(selectedRequest, currentUser)),
  )
  const canResubmitEvidence = Boolean(
    selectedRequest &&
      currentUser &&
      selectedRequest.status === 'NEEDS_INFORMATION' &&
      (isAdminUser(currentUser) ||
        (userHasAnyRole(currentUser, ['REQUESTER']) && selectedRequest.requester?.id === currentUser.id)),
  )
  const canEditSelectedRequest = Boolean(
    selectedRequest &&
      canCreateRequests &&
      currentUser &&
      isEditableRequesterRequest(selectedRequest, currentUser),
  )
  const canUseRequestApi = authStatus === 'authenticated' && canCreateRequests
  const metrics = dashboardMetrics
  const policyMetrics = policyDashboardMetrics
  const globalPolicyMetrics = globalPolicyDashboardMetrics
  const canViewPolicyMetrics = userHasAnyRole(currentUser, ['POLICY_OWNER', 'POLICY_APPROVER'])
  const canViewGlobalPolicyMetrics = isPolicyOwnerFocusedView
  const canViewPolicySignals = !isPolicyApproverFocusedView
  const requestApiBlockedReason = getRequestApiBlockedReason(
    authStatus,
    currentUser,
    canCreateRequests,
  )

  useEffect(() => {
    let ignore = false

    async function loadCurrentUser() {
      setAuthStatus('checking')
      try {
        const user = await getCurrentUser()
        if (!ignore) {
          setCurrentUser(user)
          setReviewApprovedById(user.id)
          setAuthStatus('authenticated')
        }
      } catch {
        if (!ignore) {
          setCurrentUser(null)
          setAuthStatus('unauthenticated')
        }
      }
    }

    void loadCurrentUser()

    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    let ignore = false

    async function loadBusinessOwners() {
      if (!currentUser) {
        setBusinessOwnerOptions([])
        setOwnerLoadStatus('idle')
        return
      }

      setOwnerLoadStatus('loading')
      try {
        const users = await listUserOptions()
        if (!ignore) {
          setBusinessOwnerOptions(users)
          setOwnerLoadStatus('loaded')
        }
      } catch {
        if (!ignore) {
          setBusinessOwnerOptions([])
          setOwnerLoadStatus('error')
        }
      }
    }

    void loadBusinessOwners()

    return () => {
      ignore = true
    }
  }, [currentUser])

  useEffect(() => {
    let ignore = false

    async function loadDashboardSummary() {
      if (!currentUser) {
        setDashboardMetrics([])
        setPolicyDashboardMetrics([])
        setGlobalPolicyDashboardMetrics([])
        setTopFiredRules([])
        setDashboardLoadStatus('idle')
        setDashboardErrorMessage('')
        return
      }

      if (!canViewDashboard) {
        setDashboardMetrics([])
        setPolicyDashboardMetrics([])
        setGlobalPolicyDashboardMetrics([])
        setTopFiredRules([])
        setDashboardLoadStatus('error')
        setDashboardErrorMessage('Current user cannot view dashboard metrics.')
        return
      }

      setDashboardLoadStatus('loading')
      setDashboardErrorMessage('')
      try {
        const summary = await getDashboardSummary()
        if (!ignore) {
          setDashboardMetrics(summary.cards)
          setPolicyDashboardMetrics(summary.policy_cards)
          setGlobalPolicyDashboardMetrics(summary.global_policy_cards)
          setTopFiredRules(summary.top_fired_rules)
          setDashboardLoadStatus('loaded')
        }
      } catch (error) {
        if (!ignore) {
          setDashboardMetrics([])
          setPolicyDashboardMetrics([])
          setGlobalPolicyDashboardMetrics([])
          setTopFiredRules([])
          setDashboardErrorMessage(formatApiError(error))
          setDashboardLoadStatus('error')
        }
      }
    }

    void loadDashboardSummary()

    return () => {
      ignore = true
    }
  }, [canViewDashboard, currentUser])

  useEffect(() => {
    let ignore = false

    async function loadRequestQueue() {
      if (!currentUser) {
        setRequestQueue([])
        setQueueLoadStatus('idle')
        setQueueErrorMessage('')
        return
      }

      if (!canViewRequests) {
        setRequestQueue([])
        setQueueLoadStatus('error')
        setQueueErrorMessage('Current user cannot view request queues.')
        return
      }

      setQueueLoadStatus('loading')
      setQueueErrorMessage('')
      try {
        const response = await listPurchaseRequests(
          toPurchaseRequestFilters(getVisibleQueueFilters(queueFilters, isReviewerFocusedView)),
        )
        if (!ignore) {
          const items = response.results.map(toWorkItem)
          setRequestQueue(items)
          setSelectedRequestId((currentId) => getNextSelectedRequestId(currentId, items))
          setQueueLoadStatus('loaded')
        }
      } catch (error) {
        if (!ignore) {
          setRequestQueue([])
          setQueueErrorMessage(formatApiError(error))
          setQueueLoadStatus('error')
        }
      }
    }

    void loadRequestQueue()

    return () => {
      ignore = true
    }
  }, [canViewRequests, currentUser, queueFilters, isReviewerFocusedView])

  useEffect(() => {
    let ignore = false

    async function loadRequestDetail() {
      if (!currentUser || !canViewRequests || selectedRequestId === null) {
        setSelectedRequest(null)
        setDetailLoadStatus('idle')
        setDetailErrorMessage('')
        return
      }

      setDetailLoadStatus('loading')
      setDetailErrorMessage('')
      try {
        const request = await getPurchaseRequest(selectedRequestId)
        if (!ignore) {
          setSelectedRequest(request)
          setDetailLoadStatus('loaded')
        }
      } catch (error) {
        if (!ignore) {
          setSelectedRequest(null)
          setDetailErrorMessage(formatApiError(error))
          setDetailLoadStatus('error')
        }
      }
    }

    void loadRequestDetail()

    return () => {
      ignore = true
    }
  }, [canViewRequests, currentUser, selectedRequestId])

  useEffect(() => {
    let ignore = false

    async function loadRequestActivity() {
      if (!currentUser || !canViewRequests || selectedRequestId === null) {
        setRequestComments([])
        setRequestAttachments([])
        setRequestEvaluations([])
        setRequestOverrides([])
        setRequestActivityStatus('idle')
        setRequestActivityError('')
        return
      }

      setRequestActivityStatus('loading')
      setRequestActivityError('')
      try {
        const [comments, attachments, overrides, evaluations] = await Promise.all([
          listRequestComments(selectedRequestId),
          listRequestAttachments(selectedRequestId),
          listRequestOverrides(selectedRequestId),
          listRequestEvaluations(selectedRequestId),
        ])
        if (!ignore) {
          setRequestComments(comments)
          setRequestAttachments(attachments)
          setRequestOverrides(overrides)
          setRequestEvaluations(evaluations)
          setRequestActivityStatus('loaded')
        }
      } catch (error) {
        if (!ignore) {
          setRequestComments([])
          setRequestAttachments([])
          setRequestEvaluations([])
          setRequestOverrides([])
          setRequestActivityError(formatApiError(error))
          setRequestActivityStatus('error')
        }
      }
    }

    void loadRequestActivity()

    return () => {
      ignore = true
    }
  }, [canViewRequests, currentUser, selectedRequestId])

  useEffect(() => {
    let ignore = false

    async function loadAuditEvents() {
      if (!currentUser) {
        setAuditEvents([])
        setAuditLoadStatus('idle')
        setAuditErrorMessage('')
        return
      }

      if (!canViewAuditLog) {
        setAuditEvents([])
        setAuditLoadStatus('idle')
        setAuditErrorMessage('')
        return
      }

      setAuditLoadStatus('loading')
      setAuditErrorMessage('')
      try {
        const response = await listAuditEvents()
        if (!ignore) {
          setAuditEvents(response.results)
          setAuditLoadStatus('loaded')
        }
      } catch (error) {
        if (!ignore) {
          setAuditEvents([])
          setAuditErrorMessage(formatApiError(error))
          setAuditLoadStatus('error')
        }
      }
    }

    void loadAuditEvents()

    return () => {
      ignore = true
    }
  }, [canViewAuditLog, currentUser])

  useEffect(() => {
    let ignore = false

    async function loadPolicyWorkbench() {
      if (!currentUser) {
        setPolicies([])
        setPolicyVersions([])
        setRules([])
        setPolicyWorkbenchStatus('idle')
        setPolicyWorkbenchError('')
        setRuleTestResult(null)
        resetPolicyMutationState()
        return
      }

      if (!canViewPolicyWorkbench) {
        setPolicies([])
        setPolicyVersions([])
        setRules([])
        setPolicyWorkbenchStatus('error')
        setPolicyWorkbenchError('Current user cannot view policy and rule definitions.')
        resetPolicyMutationState()
        return
      }

      setPolicyWorkbenchStatus('loading')
      setPolicyWorkbenchError('')
      try {
        const [policyResponse, versionResponse, ruleResponse] = await Promise.all([
          listPolicies(),
          listPolicyVersions(),
          listRules(),
        ])
        if (!ignore) {
          setPolicies(policyResponse.results)
          setPolicyVersions(versionResponse.results)
          setRules(ruleResponse.results)
          syncPolicyWorkbenchFormSelections(
            policyResponse.results,
            versionResponse.results,
            ruleResponse.results,
          )
          setPolicyWorkbenchStatus('loaded')
        }
      } catch (error) {
        if (!ignore) {
          setPolicies([])
          setPolicyVersions([])
          setRules([])
          setPolicyWorkbenchError(formatApiError(error))
          setPolicyWorkbenchStatus('error')
        }
      }
    }

    void loadPolicyWorkbench()

    return () => {
      ignore = true
    }
  }, [canViewPolicyWorkbench, currentUser])

  useEffect(() => {
    let ignore = false

    async function loadAdminWorkspace() {
      if (!currentUser || !canManageAdmin) {
        setAdminUsers([])
        setDomainDictionaryEntries([])
        setSystemConfigurations([])
        setAdminLoadStatus('idle')
        setAdminErrorMessage('')
        return
      }

      setAdminLoadStatus('loading')
      setAdminErrorMessage('')
      try {
        const [usersResponse, dictionariesResponse, configurationsResponse] =
          await Promise.all([
            listAdminUsers(),
            listDomainDictionaryEntries(),
            listSystemConfigurations(),
          ])
        if (!ignore) {
          setAdminUsers(usersResponse.results)
          setDomainDictionaryEntries(dictionariesResponse.results)
          setSystemConfigurations(configurationsResponse.results)
          setAdminLoadStatus('loaded')
        }
      } catch (error) {
        if (!ignore) {
          setAdminUsers([])
          setDomainDictionaryEntries([])
          setSystemConfigurations([])
          setAdminErrorMessage(formatApiError(error))
          setAdminLoadStatus('error')
        }
      }
    }

    void loadAdminWorkspace()

    return () => {
      ignore = true
    }
  }, [canManageAdmin, currentUser])

  function updateFormField<K extends keyof RequestDraftForm>(
    field: K,
    value: RequestDraftForm[K],
  ) {
    setRequestForm((currentForm) => ({ ...currentForm, [field]: value }))
    clearValidationIssue(setRequestValidationIssues, field)
    if (field === 'processes_personal_data' && value === false) {
      setRequestValidationIssues((currentIssues) =>
        currentIssues.filter(
          (issue) =>
            !['data_categories', 'has_dpa', 'personal_data_transfer_outside_eea'].includes(issue.field),
        ),
      )
    }
    setHasUnsavedChanges(true)
    setApiErrorMessage('')
    setFormStatus('idle')
  }

  function updateQueueFilter<K extends keyof QueueFilters>(
    field: K,
    value: QueueFilters[K],
  ) {
    setQueueFilters((currentFilters) => ({ ...currentFilters, [field]: value }))
  }

  function clearQueueFilters() {
    setQueueFilters(getVisibleQueueFilters(initialQueueFilters, isReviewerFocusedView))
  }

  function startNewRequest() {
    setRequestForm(initialRequestForm)
    setRequestValidationIssues([])
    setSavedRequest(null)
    setHasUnsavedChanges(false)
    setApiErrorMessage('')
    setFormStatus('idle')
  }

  function loadRequestIntoForm(request: PurchaseRequestResponse) {
    setRequestForm(toRequestDraftForm(request))
    setRequestValidationIssues([])
    setSavedRequest(request)
    setSelectedRequestId(request.id)
    setSelectedRequest(request)
    setHasUnsavedChanges(false)
    setApiErrorMessage('')
    setFormStatus('idle')
    document
      .getElementById('request-form-title')
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  async function persistDraft() {
    if (!canUseRequestApi) {
      setApiErrorMessage(requestApiBlockedReason)
      setFormStatus('draft-error')
      return null
    }

    if (requestForm.title.trim() === '') {
      const issues = [createValidationIssue('title', 'Request title')]
      setRequestValidationIssues(issues)
      setApiErrorMessage(formatValidationMessage(issues))
      setFormStatus('draft-error')
      return null
    }

    setRequestValidationIssues([])
    setApiErrorMessage('')
    setFormStatus('saving-draft')

    try {
      const request = savedRequest
        ? await updatePurchaseRequest(savedRequest.id, requestPayload)
        : await createPurchaseRequest(requestPayload)
      setSavedRequest(request)
      setSelectedRequestId(request.id)
      setSelectedRequest(request)
      setHasUnsavedChanges(false)
      setFormStatus('draft-saved')
      await refreshRequestQueue()
      await refreshDashboardSummary()

      return request
    } catch (error) {
      setApiErrorMessage(formatApiError(error))
      setFormStatus('draft-error')
      return null
    }
  }

  async function handleSaveDraft() {
    await persistDraft()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!canUseRequestApi) {
      setApiErrorMessage(requestApiBlockedReason)
      setFormStatus('submit-error')
      return
    }

    if (!isSubmitReady) {
      setRequestValidationIssues(getRequestSubmitValidationIssues(requestForm))
      setFormStatus('missing')
      return
    }

    setRequestValidationIssues([])
    setApiErrorMessage('')
    setFormStatus('submitting')

    try {
      let request = savedRequest
      if (!request || hasUnsavedChanges) {
        request = savedRequest
          ? await updatePurchaseRequest(savedRequest.id, requestPayload)
          : await createPurchaseRequest(requestPayload)
        setSavedRequest(request)
        setHasUnsavedChanges(false)
      }

      const submittedRequest = await submitPurchaseRequest(request.id)
      setSavedRequest(submittedRequest)
      setSelectedRequestId(submittedRequest.id)
      setSelectedRequest(submittedRequest)
      setFormStatus('submitted')
      await refreshRequestQueue()
      await refreshDashboardSummary()
      await refreshRequestActivity(submittedRequest.id)
      await refreshAuditEvents()
    } catch (error) {
      setApiErrorMessage(formatApiError(error))
      setFormStatus('submit-error')
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthErrorMessage('')
    setLoginStatus('submitting')

    try {
      const response = await login(loginForm)
      setCurrentUser(response.user)
      setReviewApprovedById(response.user.id)
      setAuthStatus('authenticated')
      setLoginStatus('idle')
    } catch (error) {
      setAuthErrorMessage(formatApiError(error))
      setLoginStatus('error')
      setAuthStatus('unauthenticated')
      setCurrentUser(null)
    }
  }

  async function handleLogout() {
    setAuthErrorMessage('')
    setLoginStatus('idle')
    setAuthStatus('checking')

    try {
      await logout()
    } finally {
      setCurrentUser(null)
      setSavedRequest(null)
      setHasUnsavedChanges(false)
      setAuthStatus('unauthenticated')
      setBusinessOwnerOptions([])
      setOwnerLoadStatus('idle')
      setRequestQueue([])
      setQueueFilters(initialQueueFilters)
      setQueueLoadStatus('idle')
      setQueueErrorMessage('')
      setSelectedRequestId(null)
      setSelectedRequest(null)
      setDashboardMetrics([])
      setPolicyDashboardMetrics([])
      setGlobalPolicyDashboardMetrics([])
      setTopFiredRules([])
      setDashboardLoadStatus('idle')
      setDashboardErrorMessage('')
      setDetailLoadStatus('idle')
      setDetailErrorMessage('')
      setRequestComments([])
      setRequestAttachments([])
      setRequestEvaluations([])
      setRequestOverrides([])
      setRequestActivityStatus('idle')
      setRequestActivityError('')
      setNewCommentBody('')
      setNewCommentVisibility('PUBLIC')
      setCommentPostStatus('idle')
      setCommentPostError('')
      setAttachmentFile(null)
      setAttachmentType('OTHER')
      setAttachmentDescription('')
      setAttachmentUploadStatus('idle')
      setAttachmentUploadError('')
      setEvidenceResubmitStatus('idle')
      setEvidenceResubmitError('')
      setAuditEvents([])
      setAuditLoadStatus('idle')
      setAuditErrorMessage('')
      setAuditExportStatus('idle')
      setAuditExportError('')
      setPolicies([])
      setPolicyVersions([])
      setRules([])
      setPolicyWorkbenchStatus('idle')
      setPolicyWorkbenchError('')
      setPolicyEditorForm(initialPolicyEditorForm)
      setPolicyVersionForm(initialPolicyVersionLifecycleForm)
      setRuleEditorForm(initialRuleEditorForm)
      setRuleImportForm(initialRuleImportForm)
      resetPolicyMutationState()
      setRuleTransferStatus('idle')
      setRuleTransferMessage('')
      setRuleTestStatus('idle')
      setRuleTestResult(null)
      setRuleTestError('')
      setReviewAction('APPROVE')
      setReviewReason('')
      setReviewComment('')
      setReviewApprovedById('')
      setReviewAttachmentId('')
      setReviewVisibility('PUBLIC')
      setReviewStatus('idle')
      setReviewError('')
      setAdminUsers([])
      setDomainDictionaryEntries([])
      setSystemConfigurations([])
      setAdminLoadStatus('idle')
      setAdminErrorMessage('')
      setAdminUserForm(initialAdminUserForm)
      setDomainDictionaryForm(initialDomainDictionaryForm)
      setSystemConfigurationForm(initialSystemConfigurationForm)
      setAdminMutationStatus('idle')
      setAdminMutationMessage('')
    }
  }

  async function refreshRequestQueue() {
    if (!currentUser || !canViewRequests) {
      return
    }

    setQueueLoadStatus('loading')
    setQueueErrorMessage('')
    try {
      const response = await listPurchaseRequests(toPurchaseRequestFilters(visibleQueueFilters))
      const items = response.results.map(toWorkItem)
      setRequestQueue(items)
      setSelectedRequestId((currentId) => getNextSelectedRequestId(currentId, items))
      setQueueLoadStatus('loaded')
    } catch (error) {
      setRequestQueue([])
      setQueueErrorMessage(formatApiError(error))
      setQueueLoadStatus('error')
    }
  }

  async function refreshDashboardSummary() {
    if (!currentUser || !canViewDashboard) {
      return
    }

    setDashboardLoadStatus('loading')
    setDashboardErrorMessage('')
    try {
      const summary = await getDashboardSummary()
      setDashboardMetrics(summary.cards)
      setPolicyDashboardMetrics(summary.policy_cards)
      setGlobalPolicyDashboardMetrics(summary.global_policy_cards)
      setTopFiredRules(summary.top_fired_rules)
      setDashboardLoadStatus('loaded')
    } catch (error) {
      setDashboardErrorMessage(formatApiError(error))
      setDashboardLoadStatus('error')
    }
  }

  async function refreshAuditEvents() {
    if (!currentUser || !canViewAuditLog) {
      return
    }

    setAuditLoadStatus('loading')
    setAuditErrorMessage('')
    try {
      const response = await listAuditEvents()
      setAuditEvents(response.results)
      setAuditLoadStatus('loaded')
    } catch (error) {
      setAuditEvents([])
      setAuditErrorMessage(formatApiError(error))
      setAuditLoadStatus('error')
    }
  }

  async function handleExportAuditEvents() {
    if (!currentUser || !canViewAuditLog) {
      setAuditExportStatus('error')
      setAuditExportError('Current user cannot export audit data.')
      return
    }

    setAuditExportStatus('exporting')
    setAuditExportError('')
    try {
      const exportPayload = await exportAuditEvents()
      downloadJsonFile('audit-events.json', exportPayload)
      setAuditExportStatus('complete')
    } catch (error) {
      setAuditExportStatus('error')
      setAuditExportError(formatApiError(error))
    }
  }

  async function refreshRequestActivity(requestId = selectedRequestId) {
    if (!currentUser || !canViewRequests || requestId === null) {
      return
    }

    setRequestActivityStatus('loading')
    setRequestActivityError('')
    try {
      const [comments, attachments, overrides, evaluations] = await Promise.all([
        listRequestComments(requestId),
        listRequestAttachments(requestId),
        listRequestOverrides(requestId),
        listRequestEvaluations(requestId),
      ])
      setRequestComments(comments)
      setRequestAttachments(attachments)
      setRequestOverrides(overrides)
      setRequestEvaluations(evaluations)
      setRequestActivityStatus('loaded')
    } catch (error) {
      setRequestComments([])
      setRequestAttachments([])
      setRequestEvaluations([])
      setRequestOverrides([])
      setRequestActivityError(formatApiError(error))
      setRequestActivityStatus('error')
    }
  }

  function resetPolicyMutationState() {
    setPolicyMutationStatus('idle')
    setPolicyMutationMessage('')
    setVersionMutationStatus('idle')
    setVersionMutationMessage('')
    setRuleMutationStatus('idle')
    setRuleMutationMessage('')
  }

  function syncPolicyWorkbenchFormSelections(
    nextPolicies: Policy[],
    nextVersions: PolicyVersion[],
    nextRules: Rule[],
  ) {
    const policyIds = new Set(nextPolicies.map((policy) => String(policy.id)))
    const versionOptions = getPolicyVersionOptions(nextPolicies, nextVersions, nextRules)
    const versionIds = new Set(versionOptions.map((version) => version.id))
    const draftVersionOptions = getDraftPolicyVersionOptions(nextVersions)
    const draftVersionIds = new Set(draftVersionOptions.map((version) => version.id))
    const defaultPolicyId = String(nextPolicies[0]?.id ?? '')
    const defaultVersionId = versionOptions[0]?.id ?? ''
    const defaultDraftVersionId = draftVersionOptions[0]?.id ?? ''

    setPolicyEditorForm((currentForm) => ({
      ...currentForm,
      selected_policy_id:
        currentForm.selected_policy_id && policyIds.has(currentForm.selected_policy_id)
          ? currentForm.selected_policy_id
          : '',
    }))
    setPolicyVersionForm((currentForm) => ({
      ...currentForm,
      policy_id: keepValidSelectValue(currentForm.policy_id, policyIds, defaultPolicyId),
      lifecycle_version_id: keepValidSelectValue(
        currentForm.lifecycle_version_id,
        versionIds,
        defaultVersionId,
      ),
    }))
    setRuleEditorForm((currentForm) => ({
      ...currentForm,
      policy_version_id: keepValidSelectValue(
        currentForm.policy_version_id,
        draftVersionIds,
        defaultDraftVersionId,
      ),
    }))
    setRuleImportForm((currentForm) => ({
      ...currentForm,
      policy_version_id: keepValidSelectValue(
        currentForm.policy_version_id,
        draftVersionIds,
        defaultDraftVersionId,
      ),
    }))
    setSelectedRuleTestVersionId((currentVersionId) =>
      keepValidSelectValue(currentVersionId, versionIds, defaultVersionId),
    )
  }

  async function refreshPolicyWorkbench() {
    if (!currentUser || !canViewPolicyWorkbench) {
      return
    }

    setPolicyWorkbenchStatus('loading')
    setPolicyWorkbenchError('')
    try {
      const [policyResponse, versionResponse, ruleResponse] = await Promise.all([
        listPolicies(),
        listPolicyVersions(),
        listRules(),
      ])
      setPolicies(policyResponse.results)
      setPolicyVersions(versionResponse.results)
      setRules(ruleResponse.results)
      syncPolicyWorkbenchFormSelections(
        policyResponse.results,
        versionResponse.results,
        ruleResponse.results,
      )
      setPolicyWorkbenchStatus('loaded')
    } catch (error) {
      setPolicies([])
      setPolicyVersions([])
      setRules([])
      setPolicyWorkbenchError(formatApiError(error))
      setPolicyWorkbenchStatus('error')
    }
  }

  async function refreshAdminWorkspace() {
    if (!currentUser || !canManageAdmin) {
      return
    }

    setAdminLoadStatus('loading')
    setAdminErrorMessage('')
    try {
      const [usersResponse, dictionariesResponse, configurationsResponse] =
        await Promise.all([
          listAdminUsers(),
          listDomainDictionaryEntries(),
          listSystemConfigurations(),
        ])
      setAdminUsers(usersResponse.results)
      setDomainDictionaryEntries(dictionariesResponse.results)
      setSystemConfigurations(configurationsResponse.results)
      setAdminLoadStatus('loaded')
    } catch (error) {
      setAdminUsers([])
      setDomainDictionaryEntries([])
      setSystemConfigurations([])
      setAdminErrorMessage(formatApiError(error))
      setAdminLoadStatus('error')
    }
  }

  function updatePolicyEditorField<K extends keyof PolicyEditorForm>(
    field: K,
    value: PolicyEditorForm[K],
  ) {
    setPolicyEditorForm((currentForm) => ({ ...currentForm, [field]: value }))
    clearValidationIssue(setPolicyValidationIssues, field)
    setPolicyMutationStatus('idle')
    setPolicyMutationMessage('')
  }

  function selectPolicyForEditing(policy: Policy) {
    setPolicyValidationIssues([])
    setPolicyEditorForm({
      selected_policy_id: String(policy.id),
      name: policy.name,
      description: policy.description,
      domain: policy.domain,
    })
    setPolicyMutationStatus('idle')
    setPolicyMutationMessage('')
  }

  function clearPolicyEditor() {
    setPolicyEditorForm(initialPolicyEditorForm)
    setPolicyValidationIssues([])
    setPolicyMutationStatus('idle')
    setPolicyMutationMessage('')
  }

  async function handleSavePolicy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManagePolicyDefinitions) {
      setPolicyMutationStatus('error')
      setPolicyMutationMessage('Current user cannot create or update policies.')
      return
    }

    const issues = validatePolicyEditorForm(policyEditorForm)
    if (issues.length > 0) {
      setPolicyValidationIssues(issues)
      setPolicyMutationStatus('error')
      setPolicyMutationMessage(formatValidationMessage(issues))
      return
    }

    setPolicyValidationIssues([])
    setPolicyMutationStatus('submitting')
    setPolicyMutationMessage('')
    try {
      const payload = {
        name: policyEditorForm.name.trim(),
        description: policyEditorForm.description.trim(),
        domain: policyEditorForm.domain,
      }

      if (policyEditorForm.selected_policy_id) {
        const policyId = parseRequiredId(policyEditorForm.selected_policy_id)
        if (!policyId) {
          setPolicyMutationStatus('error')
          setPolicyMutationMessage('Selected policy id is invalid. Refresh and select the policy again.')
          return
        }

        await updatePolicy(policyId, payload)
        setPolicyMutationMessage('Policy updated.')
      } else {
        const policy = await createPolicy(payload)
        setPolicyEditorForm((currentForm) => ({
          ...currentForm,
          selected_policy_id: String(policy.id),
        }))
        setPolicyVersionForm((currentForm) => ({
          ...currentForm,
          policy_id: String(policy.id),
          lifecycle_version_id: policy.current_version ? String(policy.current_version.id) : '',
        }))
        setRuleEditorForm((currentForm) => ({
          ...currentForm,
          policy_version_id: policy.current_version ? String(policy.current_version.id) : '',
        }))
        setSelectedRuleTestVersionId(policy.current_version ? String(policy.current_version.id) : '')
        setPolicyMutationMessage('Policy draft created.')
      }

      setPolicyMutationStatus('complete')
      await refreshPolicyWorkbench()
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 404 &&
        policyEditorForm.selected_policy_id
      ) {
        await refreshPolicyWorkbench()
        setPolicyEditorForm(initialPolicyEditorForm)
        setPolicyMutationStatus('error')
        setPolicyMutationMessage(
          'Selected policy was not found. Workbench refreshed; select the policy again.',
        )
        return
      }

      setPolicyMutationStatus('error')
      setPolicyMutationMessage(formatApiError(error))
    }
  }

  async function handleArchivePolicy() {
    if (!canApprovePolicyDefinitions) {
      setPolicyMutationStatus('error')
      setPolicyMutationMessage('Current user cannot archive policies.')
      return
    }

    if (!policyEditorForm.selected_policy_id) {
      setPolicyMutationStatus('error')
      setPolicyMutationMessage('Select a policy before archiving it.')
      return
    }

    setPolicyMutationStatus('submitting')
    setPolicyMutationMessage('')
    try {
      const policyId = parseRequiredId(policyEditorForm.selected_policy_id)
      if (!policyId) {
        setPolicyMutationStatus('error')
        setPolicyMutationMessage('Selected policy id is invalid. Refresh and select the policy again.')
        return
      }

      await archivePolicy(policyId)
      clearPolicyEditor()
      setPolicyMutationStatus('complete')
      setPolicyMutationMessage('Policy archived.')
      await refreshPolicyWorkbench()
    } catch (error) {
      setPolicyMutationStatus('error')
      setPolicyMutationMessage(formatApiError(error))
    }
  }

  function updatePolicyVersionFormField<K extends keyof PolicyVersionLifecycleForm>(
    field: K,
    value: PolicyVersionLifecycleForm[K],
  ) {
    setPolicyVersionForm((currentForm) => ({
      ...currentForm,
      [field]: value,
      ...(field === 'lifecycle_version_id'
        ? { reject_reason: '', unarchive_comment: '' }
        : {}),
    }))
    clearValidationIssue(setVersionValidationIssues, field)
    setVersionMutationStatus('idle')
    setVersionMutationMessage('')
  }

  async function handleCreatePolicyVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManagePolicyDefinitions) {
      setVersionMutationStatus('error')
      setVersionMutationMessage('Current user cannot create policy versions.')
      return
    }

    const issues = validatePolicyVersionCreateForm(policyVersionForm)
    if (issues.length > 0) {
      setVersionValidationIssues(issues)
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatValidationMessage(issues))
      return
    }

    setVersionValidationIssues([])
    const policyId = parseRequiredId(policyVersionForm.policy_id)
    if (!policyId) {
      setVersionMutationStatus('error')
      setVersionMutationMessage('Select a policy before creating a version.')
      return
    }

    setVersionMutationStatus('submitting')
    setVersionMutationMessage('')
    try {
      const version = await createPolicyVersion(policyId, {
        change_summary: policyVersionForm.change_summary.trim(),
        clone_from_current: policyVersionForm.clone_from_current,
      })
      setVersionMutationStatus('complete')
      setVersionMutationMessage(`Draft version v${version.version_number} created.`)
      await refreshPolicyWorkbench()
      setPolicyVersionForm((currentForm) => ({
        ...currentForm,
        lifecycle_version_id: String(version.id),
      }))
      setRuleEditorForm((currentForm) => ({
        ...currentForm,
        policy_version_id: String(version.id),
      }))
      setSelectedRuleTestVersionId(String(version.id))
    } catch (error) {
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatApiError(error))
    }
  }

  async function handleSubmitPolicyVersionForReview() {
    await runVersionLifecycleAction(
      'Select a draft policy version before submitting it for review.',
      submitPolicyVersionForReview,
      'Policy version submitted for review.',
      canManagePolicyDefinitions,
      'Current user cannot submit policy versions for review.',
    )
  }

  async function handlePublishPolicyVersion() {
    await runVersionLifecycleAction(
      'Select an in-review policy version before publishing it.',
      publishPolicyVersion,
      'Policy version published.',
      canApprovePolicyDefinitions,
      'Current user cannot publish policy versions.',
    )
  }

  async function handleRejectPolicyVersion() {
    if (!canApprovePolicyDefinitions) {
      setVersionMutationStatus('error')
      setVersionMutationMessage('Current user cannot reject policy versions.')
      return
    }

    const versionId = parseRequiredId(policyVersionForm.lifecycle_version_id)
    if (!versionId) {
      const issues = [createValidationIssue('lifecycle_version_id', 'Lifecycle target version')]
      setVersionValidationIssues(issues)
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatValidationMessage(issues))
      return
    }

    setVersionValidationIssues([])
    setVersionMutationStatus('submitting')
    setVersionMutationMessage('')
    try {
      await rejectPolicyVersion(versionId, {
        reason: policyVersionForm.reject_reason.trim(),
      })
      setVersionMutationStatus('complete')
      setVersionMutationMessage('Policy version rejected and archived.')
      setPolicyVersionForm((currentForm) => ({
        ...currentForm,
        reject_reason: '',
      }))
      await refreshPolicyWorkbench()
    } catch (error) {
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatApiError(error))
    }
  }

  async function handleArchivePolicyVersion() {
    await runVersionLifecycleAction(
      'Select a policy version before archiving it.',
      archivePolicyVersion,
      'Policy version archived.',
      canApprovePolicyDefinitions,
      'Current user cannot archive policy versions.',
    )
  }

  async function handleUnarchivePolicyVersion() {
    if (!canApprovePolicyDefinitions) {
      setVersionMutationStatus('error')
      setVersionMutationMessage('Current user cannot unarchive policy versions.')
      return
    }

    const versionId = parseRequiredId(policyVersionForm.lifecycle_version_id)
    if (!versionId) {
      const issues = [createValidationIssue('lifecycle_version_id', 'Lifecycle target version')]
      setVersionValidationIssues(issues)
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatValidationMessage(issues))
      return
    }

    const comment = policyVersionForm.unarchive_comment.trim()
    if (!comment) {
      const issues = [createValidationIssue('unarchive_comment', 'Unarchive comment')]
      setVersionValidationIssues(issues)
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatValidationMessage(issues))
      return
    }

    setVersionValidationIssues([])
    setVersionMutationStatus('submitting')
    setVersionMutationMessage('')
    try {
      await unarchivePolicyVersion(versionId, { comment })
      setVersionMutationStatus('complete')
      setVersionMutationMessage('Policy version unarchived for review.')
      setPolicyVersionForm((currentForm) => ({
        ...currentForm,
        unarchive_comment: '',
      }))
      await refreshPolicyWorkbench()
      await refreshAuditEvents()
    } catch (error) {
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatApiError(error))
    }
  }

  async function runVersionLifecycleAction(
    missingSelectionMessage: string,
    action: (id: string) => Promise<PolicyVersion>,
    successMessage: string,
    allowed: boolean,
    deniedMessage: string,
  ) {
    if (!allowed) {
      setVersionMutationStatus('error')
      setVersionMutationMessage(deniedMessage)
      return
    }

    const versionId = parseRequiredId(policyVersionForm.lifecycle_version_id)
    if (!versionId) {
      const issues = [createValidationIssue('lifecycle_version_id', 'Lifecycle target version')]
      setVersionValidationIssues(issues)
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatValidationMessage(issues))
      return
    }

    setVersionValidationIssues([])
    setVersionMutationStatus('submitting')
    setVersionMutationMessage('')
    try {
      await action(versionId)
      setVersionMutationStatus('complete')
      setVersionMutationMessage(successMessage)
      await refreshPolicyWorkbench()
    } catch (error) {
      setVersionMutationStatus('error')
      setVersionMutationMessage(formatApiError(error))
    }
  }

  function updateRuleEditorField<K extends keyof RuleEditorForm>(
    field: K,
    value: RuleEditorForm[K],
  ) {
    setRuleEditorForm((currentForm) => ({ ...currentForm, [field]: value }))
    clearValidationIssue(setRuleValidationIssues, field)
    setRuleMutationStatus('idle')
    setRuleMutationMessage('')
  }

  function selectRuleForEditing(rule: Rule) {
    setRuleValidationIssues([])
    setRuleEditorForm({
      selected_rule_id: String(rule.id),
      policy_version_id: String(rule.policy_version.id),
      name: rule.name,
      description: rule.description,
      severity: rule.severity,
      condition_joiner: rule.condition_joiner,
      condition: JSON.stringify(rule.condition, null, 2),
      effect: JSON.stringify(rule.effect, null, 2),
      reason: rule.reason,
      enabled: rule.enabled,
      priority: String(rule.priority),
    })
    setRuleMutationStatus('idle')
    setRuleMutationMessage('')
  }

  function clearRuleEditor() {
    setRuleEditorForm((currentForm) => ({
      ...initialRuleEditorForm,
      policy_version_id: currentForm.policy_version_id,
    }))
    setRuleValidationIssues([])
    setRuleMutationStatus('idle')
    setRuleMutationMessage('')
  }

  function updateRuleImportForm<K extends keyof RuleImportForm>(
    field: K,
    value: RuleImportForm[K],
  ) {
    setRuleImportForm((currentForm) => ({ ...currentForm, [field]: value }))
    clearValidationIssue(setRuleImportValidationIssues, field)
    setRuleTransferStatus('idle')
    setRuleTransferMessage('')
  }

  async function handleExportRules() {
    if (!canViewPolicyWorkbench) {
      setRuleTransferStatus('error')
      setRuleTransferMessage('Current user cannot export rules.')
      return
    }

    setRuleTransferStatus('exporting')
    setRuleTransferMessage('')
    try {
      const exportPayload = await exportRules(ruleImportForm.policy_version_id || undefined)
      downloadJsonFile('rules-export.json', exportPayload)
      setRuleTransferStatus('complete')
      setRuleTransferMessage(`Exported ${exportPayload.count} rules.`)
    } catch (error) {
      setRuleTransferStatus('error')
      setRuleTransferMessage(formatApiError(error))
    }
  }

  async function handleImportRules() {
    if (!canManagePolicyDefinitions) {
      setRuleTransferStatus('error')
      setRuleTransferMessage('Current user cannot import rules.')
      return
    }

    const issues = validateRuleImportForm(ruleImportForm)
    if (issues.length > 0) {
      setRuleImportValidationIssues(issues)
      setRuleTransferStatus('error')
      setRuleTransferMessage(formatValidationMessage(issues))
      return
    }

    let importedRules: RuleImportItem[]
    try {
      importedRules = parseRuleImportItems(ruleImportForm.payload)
    } catch (error) {
      setRuleImportValidationIssues([
        createValidationIssue(
          'payload',
          'Import JSON',
          error instanceof Error ? error.message : 'Import JSON is invalid.',
        ),
      ])
      setRuleTransferStatus('error')
      setRuleTransferMessage(error instanceof Error ? error.message : 'Import JSON is invalid.')
      return
    }

    if (importedRules.length === 0) {
      setRuleImportValidationIssues([
        createValidationIssue('payload', 'Import JSON', 'Import JSON must contain at least one rule.'),
      ])
      setRuleTransferStatus('error')
      setRuleTransferMessage('Import JSON must contain at least one rule.')
      return
    }

    setRuleImportValidationIssues([])
    setRuleTransferStatus('importing')
    setRuleTransferMessage('')
    try {
      const response = await importRules({
        policy_version_id: ruleImportForm.policy_version_id,
        replace_existing: ruleImportForm.replace_existing,
        rules: importedRules,
      })
      setRuleTransferStatus('complete')
      setRuleTransferMessage(`Imported ${response.imported_count} rules.`)
      await refreshPolicyWorkbench()
    } catch (error) {
      setRuleTransferStatus('error')
      setRuleTransferMessage(formatApiError(error))
    }
  }

  async function handleSaveRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManagePolicyDefinitions) {
      setRuleMutationStatus('error')
      setRuleMutationMessage('Current user cannot create or update rules.')
      return
    }

    const issues = validateRuleEditorForm(ruleEditorForm)
    if (issues.length > 0) {
      setRuleValidationIssues(issues)
      setRuleMutationStatus('error')
      setRuleMutationMessage(formatValidationMessage(issues))
      return
    }

    setRuleValidationIssues([])
    setRuleMutationStatus('submitting')
    setRuleMutationMessage('')
    try {
      const latestVersionResponse = await listPolicyVersions()
      setPolicyVersions(latestVersionResponse.results)
      const policyVersionId = getValidDraftPolicyVersionId(
        ruleEditorForm.policy_version_id,
        latestVersionResponse.results,
      )
      if (!policyVersionId) {
        setRuleEditorForm((currentForm) => ({
          ...currentForm,
          policy_version_id: '',
        }))
        setRuleValidationIssues([
          createValidationIssue('policy_version_id', 'Draft policy version'),
        ])
        setRuleMutationStatus('error')
        setRuleMutationMessage(
          'Selected draft policy version no longer exists. Workbench refreshed; select a draft version again.',
        )
        return
      }

      const payload = buildRulePayload({
        ...ruleEditorForm,
        policy_version_id: policyVersionId,
      })
      if (policyVersionId !== ruleEditorForm.policy_version_id) {
        setRuleEditorForm((currentForm) => ({
          ...currentForm,
          policy_version_id: policyVersionId,
        }))
      }

      if (ruleEditorForm.selected_rule_id) {
        const ruleId = parseRequiredId(ruleEditorForm.selected_rule_id)
        if (!ruleId) {
          setRuleMutationStatus('error')
          setRuleMutationMessage('Loaded rule id is invalid. Clear the editor and select the rule again.')
          return
        }

        await updateRule(ruleId, payload)
        setRuleMutationMessage('Rule updated.')
      } else {
        const rule = await createRule(payload)
        setRuleEditorForm((currentForm) => ({
          ...currentForm,
          selected_rule_id: String(rule.id),
        }))
        setRuleMutationMessage('Rule created.')
      }

      setRuleMutationStatus('complete')
      await refreshPolicyWorkbench()
    } catch (error) {
      setRuleMutationStatus('error')
      setRuleMutationMessage(formatApiError(error))
    }
  }

  async function handleDeleteRule() {
    if (!canManagePolicyDefinitions) {
      setRuleMutationStatus('error')
      setRuleMutationMessage('Current user cannot delete rules.')
      return
    }

    if (!ruleEditorForm.selected_rule_id) {
      setRuleMutationStatus('error')
      setRuleMutationMessage('Load a rule into the editor before deleting it.')
      return
    }

    setRuleMutationStatus('submitting')
    setRuleMutationMessage('')
    try {
      const ruleId = parseRequiredId(ruleEditorForm.selected_rule_id)
      if (!ruleId) {
        setRuleMutationStatus('error')
        setRuleMutationMessage('Loaded rule id is invalid. Clear the editor and select the rule again.')
        return
      }

      await deleteRule(ruleId)
      clearRuleEditor()
      setRuleMutationStatus('complete')
      setRuleMutationMessage('Rule deleted.')
      await refreshPolicyWorkbench()
    } catch (error) {
      setRuleMutationStatus('error')
      setRuleMutationMessage(formatApiError(error))
    }
  }

  async function handleRunRuleTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!canRunRuleTests) {
      setRuleTestError('Current user cannot run rule tests.')
      setRuleTestStatus('error')
      return
    }

    setRuleTestStatus('running')
    setRuleTestError('')
    setRuleTestResult(null)

    try {
      const parsedInput = JSON.parse(ruleTestInput) as unknown
      if (!isRecord(parsedInput)) {
        throw new Error('Rule test input must be a JSON object.')
      }

      const selectedRuleTestVersionIdValue = selectedRuleTestVersionId
        ? parseRequiredId(selectedRuleTestVersionId)
        : null
      if (selectedRuleTestVersionId && !selectedRuleTestVersionIdValue) {
        throw new Error('Selected policy version scope is invalid. Refresh and select it again.')
      }

      const result = await testRules({
        input_data: parsedInput,
        policy_version_id: selectedRuleTestVersionIdValue,
      })
      setRuleTestResult(result)
      setRuleTestStatus('complete')
    } catch (error) {
      setRuleTestError(formatApiError(error))
      setRuleTestStatus('error')
    }
  }

  function selectAdminUser(user: AdminUser) {
    setAdminUserValidationIssues([])
    setAdminUserForm({
      selected_user_id: user.id,
      username: user.username,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      password: '',
      role_codes: user.role_codes,
      is_active: user.is_active,
      is_staff: user.is_staff,
    })
    resetAdminMutationState()
  }

  function clearAdminUserForm() {
    setAdminUserForm(initialAdminUserForm)
    setAdminUserValidationIssues([])
    resetAdminMutationState()
  }

  function updateAdminUserForm<K extends keyof AdminUserForm>(field: K, value: AdminUserForm[K]) {
    setAdminUserForm((currentForm) => ({ ...currentForm, [field]: value }))
    clearValidationIssue(setAdminUserValidationIssues, field)
    resetAdminMutationState()
  }

  function toggleAdminUserRole(roleCode: RoleCode) {
    setAdminUserForm((currentForm) => ({
      ...currentForm,
      role_codes: currentForm.role_codes.includes(roleCode)
        ? currentForm.role_codes.filter((item) => item !== roleCode)
        : [...currentForm.role_codes, roleCode],
    }))
    resetAdminMutationState()
  }

  async function handleSaveAdminUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManageAdmin) {
      setAdminMutationStatus('error')
      setAdminMutationMessage('Current user cannot manage users.')
      return
    }

    const issues = validateAdminUserForm(adminUserForm)
    if (issues.length > 0) {
      setAdminUserValidationIssues(issues)
      setAdminMutationStatus('error')
      setAdminMutationMessage(formatValidationMessage(issues))
      return
    }

    setAdminUserValidationIssues([])
    setAdminMutationStatus('submitting')
    setAdminMutationMessage('')
    try {
      const payload = {
        username: adminUserForm.username.trim(),
        email: adminUserForm.email.trim(),
        first_name: adminUserForm.first_name.trim(),
        last_name: adminUserForm.last_name.trim(),
        role_codes: adminUserForm.role_codes,
        is_active: adminUserForm.is_active,
        is_staff: adminUserForm.is_staff,
        ...(adminUserForm.password ? { password: adminUserForm.password } : {}),
      }
      const savedUser = adminUserForm.selected_user_id
        ? await updateAdminUser(adminUserForm.selected_user_id, payload)
        : await createAdminUser(payload)
      setAdminUserForm((currentForm) => ({
        ...currentForm,
        selected_user_id: savedUser.id,
        password: '',
      }))
      setAdminMutationStatus('complete')
      setAdminMutationMessage(`User ${savedUser.username} saved.`)
      await refreshAdminWorkspace()
      await refreshAuditEvents()
    } catch (error) {
      setAdminMutationStatus('error')
      setAdminMutationMessage(formatApiError(error))
    }
  }

  function selectDomainDictionaryEntry(entry: DomainDictionaryEntry) {
    setDictionaryValidationIssues([])
    setDomainDictionaryForm({
      selected_entry_id: entry.id,
      dictionary: entry.dictionary,
      code: entry.code,
      label: entry.label,
      description: entry.description,
      is_active: entry.is_active,
      sort_order: String(entry.sort_order),
    })
    resetAdminMutationState()
  }

  function clearDomainDictionaryForm() {
    setDomainDictionaryForm(initialDomainDictionaryForm)
    setDictionaryValidationIssues([])
    resetAdminMutationState()
  }

  function updateDomainDictionaryForm<K extends keyof DomainDictionaryForm>(
    field: K,
    value: DomainDictionaryForm[K],
  ) {
    setDomainDictionaryForm((currentForm) => ({ ...currentForm, [field]: value }))
    clearValidationIssue(setDictionaryValidationIssues, field)
    resetAdminMutationState()
  }

  async function handleSaveDomainDictionaryEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManageAdmin) {
      setAdminMutationStatus('error')
      setAdminMutationMessage('Current user cannot manage domain dictionaries.')
      return
    }

    const issues = validateDomainDictionaryForm(domainDictionaryForm)
    if (issues.length > 0) {
      setDictionaryValidationIssues(issues)
      setAdminMutationStatus('error')
      setAdminMutationMessage(formatValidationMessage(issues))
      return
    }

    setDictionaryValidationIssues([])
    setAdminMutationStatus('submitting')
    setAdminMutationMessage('')
    try {
      const payload = {
        dictionary: domainDictionaryForm.dictionary,
        code: domainDictionaryForm.code.trim(),
        label: domainDictionaryForm.label.trim(),
        description: domainDictionaryForm.description.trim(),
        is_active: domainDictionaryForm.is_active,
        sort_order: Number(domainDictionaryForm.sort_order) || 100,
      }
      const savedEntry = domainDictionaryForm.selected_entry_id
        ? await updateDomainDictionaryEntry(domainDictionaryForm.selected_entry_id, payload)
        : await createDomainDictionaryEntry(payload)
      setDomainDictionaryForm((currentForm) => ({
        ...currentForm,
        selected_entry_id: savedEntry.id,
      }))
      setAdminMutationStatus('complete')
      setAdminMutationMessage(`Dictionary entry ${savedEntry.code} saved.`)
      await refreshAdminWorkspace()
      await refreshAuditEvents()
    } catch (error) {
      setAdminMutationStatus('error')
      setAdminMutationMessage(formatApiError(error))
    }
  }

  function selectSystemConfiguration(configuration: SystemConfiguration) {
    setConfigurationValidationIssues([])
    setSystemConfigurationForm({
      selected_configuration_id: configuration.id,
      key: configuration.key,
      value: JSON.stringify(configuration.value, null, 2),
      description: configuration.description,
      is_public: configuration.is_public,
    })
    resetAdminMutationState()
  }

  function clearSystemConfigurationForm() {
    setSystemConfigurationForm(initialSystemConfigurationForm)
    setConfigurationValidationIssues([])
    resetAdminMutationState()
  }

  function updateSystemConfigurationForm<K extends keyof SystemConfigurationForm>(
    field: K,
    value: SystemConfigurationForm[K],
  ) {
    setSystemConfigurationForm((currentForm) => ({ ...currentForm, [field]: value }))
    clearValidationIssue(setConfigurationValidationIssues, field)
    resetAdminMutationState()
  }

  async function handleSaveSystemConfiguration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManageAdmin) {
      setAdminMutationStatus('error')
      setAdminMutationMessage('Current user cannot manage system configuration.')
      return
    }

    const issues = validateSystemConfigurationForm(systemConfigurationForm)
    if (issues.length > 0) {
      setConfigurationValidationIssues(issues)
      setAdminMutationStatus('error')
      setAdminMutationMessage(formatValidationMessage(issues))
      return
    }

    let parsedValue: Record<string, unknown>
    try {
      const parsed = JSON.parse(systemConfigurationForm.value) as unknown
      if (!isRecord(parsed)) {
        throw new Error('Configuration value must be a JSON object.')
      }
      parsedValue = parsed
    } catch (error) {
      setConfigurationValidationIssues([
        createValidationIssue(
          'value',
          'Value JSON',
          error instanceof Error ? error.message : 'Configuration JSON is invalid.',
        ),
      ])
      setAdminMutationStatus('error')
      setAdminMutationMessage(error instanceof Error ? error.message : 'Configuration JSON is invalid.')
      return
    }

    setConfigurationValidationIssues([])
    setAdminMutationStatus('submitting')
    setAdminMutationMessage('')
    try {
      const payload = {
        key: systemConfigurationForm.key.trim(),
        value: parsedValue,
        description: systemConfigurationForm.description.trim(),
        is_public: systemConfigurationForm.is_public,
      }
      const savedConfiguration = systemConfigurationForm.selected_configuration_id
        ? await updateSystemConfiguration(systemConfigurationForm.selected_configuration_id, payload)
        : await createSystemConfiguration(payload)
      setSystemConfigurationForm((currentForm) => ({
        ...currentForm,
        selected_configuration_id: savedConfiguration.id,
      }))
      setAdminMutationStatus('complete')
      setAdminMutationMessage(`Configuration ${savedConfiguration.key} saved.`)
      await refreshAdminWorkspace()
      await refreshAuditEvents()
    } catch (error) {
      setAdminMutationStatus('error')
      setAdminMutationMessage(formatApiError(error))
    }
  }

  function resetAdminMutationState() {
    setAdminMutationStatus('idle')
    setAdminMutationMessage('')
  }

  async function handleReviewDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!selectedRequest) {
      setReviewError('Select a request before submitting a review decision.')
      setReviewStatus('error')
      return
    }

    if (!canReviewRequests) {
      setReviewError('Current user needs the REVIEWER role to review requests.')
      setReviewStatus('error')
      return
    }

    if (selectedRequest.status !== 'IN_REVIEW') {
      setReviewError(`Request status ${selectedRequest.status} does not require review.`)
      setReviewStatus('error')
      return
    }

    const issues = validateReviewDecisionForm(reviewComment, reviewReason, reviewApprovedById)
    if (issues.length > 0) {
      setReviewValidationIssues(issues)
      setReviewError(formatValidationMessage(issues))
      setReviewStatus('error')
      return
    }

    setReviewValidationIssues([])
    setReviewStatus('submitting')
    setReviewError('')

    try {
      const reviewedRequest = await reviewPurchaseRequest(selectedRequest.id, {
        action: reviewAction,
        comment: reviewComment.trim(),
        reason: reviewReason.trim(),
        approved_by_id: reviewApprovedById,
        attachment_id: reviewAttachmentId || null,
        visibility: reviewVisibility,
      })
      setSelectedRequest(reviewedRequest)
      setSelectedRequestId(reviewedRequest.id)
      setSavedRequest((currentRequest) =>
        currentRequest?.id === reviewedRequest.id ? reviewedRequest : currentRequest,
      )
      setReviewStatus('complete')
      setReviewAttachmentId('')
      await refreshRequestQueue()
      await refreshDashboardSummary()
      await refreshRequestActivity(reviewedRequest.id)
      await refreshAuditEvents()
    } catch (error) {
      setReviewError(formatApiError(error))
      setReviewStatus('error')
    }
  }

  async function handleAddComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!selectedRequest || !canAddRequestActivity) {
      setCommentPostError('Select your request or sign in as a reviewer before commenting.')
      setCommentPostStatus('error')
      return
    }

    if (!newCommentBody.trim()) {
      const issues = [createValidationIssue('body', 'Comment body')]
      setCommentValidationIssues(issues)
      setCommentPostError('Comment body is required.')
      setCommentPostStatus('error')
      return
    }

    setCommentValidationIssues([])
    setCommentPostStatus('submitting')
    setCommentPostError('')
    try {
      const comment = await createRequestComment(selectedRequest.id, {
        body: newCommentBody,
        visibility: canReviewRequests ? newCommentVisibility : 'PUBLIC',
      })
      setRequestComments((currentComments) => [...currentComments, comment])
      setNewCommentBody('')
      setCommentPostStatus('complete')
      await refreshAuditEvents()
    } catch (error) {
      setCommentPostError(formatApiError(error))
      setCommentPostStatus('error')
    }
  }

  async function handleUploadAttachment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!selectedRequest || !canAddRequestActivity) {
      setAttachmentUploadError('Select your request or sign in as a reviewer before uploading.')
      setAttachmentUploadStatus('error')
      return
    }

    if (!attachmentFile) {
      const issues = [createValidationIssue('file', 'File')]
      setAttachmentValidationIssues(issues)
      setAttachmentUploadError('Choose a file before uploading.')
      setAttachmentUploadStatus('error')
      return
    }

    setAttachmentValidationIssues([])
    setAttachmentUploadStatus('uploading')
    setAttachmentUploadError('')
    try {
      const attachment = await createRequestAttachment(selectedRequest.id, {
        attachment_type: attachmentType,
        description: attachmentDescription,
        file: attachmentFile,
      })
      setRequestAttachments((currentAttachments) => [attachment, ...currentAttachments])
      setAttachmentFile(null)
      setAttachmentDescription('')
      setAttachmentType('OTHER')
      setAttachmentUploadStatus('complete')
      await refreshAuditEvents()
    } catch (error) {
      setAttachmentUploadError(formatApiError(error))
      setAttachmentUploadStatus('error')
    }
  }

  async function handleResubmitEvidence() {
    if (!selectedRequest || !canResubmitEvidence) {
      setEvidenceResubmitError('Selected request is not waiting for missing information.')
      setEvidenceResubmitStatus('error')
      return
    }

    setEvidenceResubmitStatus('submitting')
    setEvidenceResubmitError('')
    try {
      const submittedRequest = await submitPurchaseRequest(selectedRequest.id)
      setSelectedRequest(submittedRequest)
      setSelectedRequestId(submittedRequest.id)
      setSavedRequest((currentRequest) =>
        currentRequest?.id === submittedRequest.id ? submittedRequest : currentRequest,
      )
      setEvidenceResubmitStatus('complete')
      await refreshRequestQueue()
      await refreshDashboardSummary()
      await refreshRequestActivity(submittedRequest.id)
      await refreshAuditEvents()
    } catch (error) {
      setEvidenceResubmitError(formatApiError(error))
      setEvidenceResubmitStatus('error')
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-mark">PC</div>
          <div>
            <p className="eyebrow">Policy Checker</p>
            <strong>Control Center</strong>
          </div>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          {visibleNavigation.map((item) => (
            <a href={item.href} key={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="sidebar-card">
          <span className="dot" />
          <p>Deterministic decisioning online</p>
          <small>Metrics are loaded from the backend API</small>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Recruitment MVP</p>
            <h1>Policy Checker</h1>
          </div>
          <div className="user-card" aria-label="Current user">
            {currentUser ? (
              <>
                <span className="avatar">{getAvatarLabel(currentUser)}</span>
                <div>
                  <strong>{getCurrentUserLabel(authStatus, currentUser)}</strong>
                  <small>{getCurrentUserRoleLine(authStatus, currentUser)}</small>
                </div>
                <button className="mini-button" onClick={handleLogout} type="button">
                  Log out
                </button>
              </>
            ) : (
              <div className="login-status-card">
                <span className="avatar">??</span>
                <div>
                  <strong>{authStatus === 'checking' ? 'Checking session' : 'Session required'}</strong>
                  <small>
                    {authStatus === 'checking'
                      ? 'Verifying backend authentication state.'
                      : 'Sign in below to unlock role-based workflows.'}
                  </small>
                </div>
              </div>
            )}
          </div>
        </header>

        {canShowDashboardSection ? (
          <section className="workspace-section" id="dashboard" aria-labelledby="dashboard-section-title">
            <div className="section-heading">
              <p className="eyebrow">
                {isPolicyOwnerFocusedView || isPolicyApproverFocusedView ? 'Policy dashboard' : 'Dashboard'}
              </p>
              <h2 id="dashboard-section-title">
                {currentUser
                  ? isPolicyOwnerFocusedView || isPolicyApproverFocusedView
                    ? 'Policy operations overview'
                    : 'Operational overview'
                  : 'Sign in to continue'}
              </h2>
            </div>
            {!currentUser ? (
              <section className="panel login-splash-panel" aria-label="Sign in panel">
                <div className="login-splash-hero">
                  <span className="login-splash-orb" aria-hidden="true" />
                  <div className="login-splash-copy">
                    <p className="eyebrow">Secure workspace</p>
                    <h3>Control requests, reviews and policy releases from one place</h3>
                    <p className="login-splash-lede">
                      Sign in to load role-aware navigation, live request
                      data, policy lifecycle actions and the audit trail.
                    </p>
                  </div>

                  <div className="login-splash-flow" aria-label="Role workflow preview">
                    <div>
                      <span>01</span>
                      <strong>Intake</strong>
                      <small>Drafts, evidence and submit checks</small>
                    </div>
                    <div>
                      <span>02</span>
                      <strong>Review</strong>
                      <small>Manual decisions with reasons</small>
                    </div>
                    <div>
                      <span>03</span>
                      <strong>Policy</strong>
                      <small>Rules, approvals and audit events</small>
                    </div>
                  </div>

                  <ul className="login-splash-points">
                    <li>
                      <strong>RBAC navigation</strong>
                      <span>Each role sees only the workspace it can act on.</span>
                    </li>
                    <li>
                      <strong>Deterministic checks</strong>
                      <span>Submitted requests are evaluated against published rules.</span>
                    </li>
                    <li>
                      <strong>Audited workflow</strong>
                      <span>Policy and request changes stay traceable.</span>
                    </li>
                  </ul>
                </div>

                <div className="login-splash-card">
                  {authStatus === 'checking' ? (
                    <div className="login-splash-state">
                      <strong>Checking existing session...</strong>
                      <span>Waiting for `/api/auth/me/` before showing the sign-in form.</span>
                    </div>
                  ) : (
                    <form className="login-splash-form" onSubmit={handleLogin}>
                      <div className="login-splash-form-heading">
                        <div>
                          <p className="eyebrow">Sign in</p>
                        </div>
                        <span className="login-splash-badge">Session auth</span>
                      </div>

                      <div className="login-splash-fields">
                        <label className="form-field" htmlFor="login-username">
                          <span>Username</span>
                          <input
                            id="login-username"
                            onChange={(event) =>
                              setLoginForm((currentForm) => ({
                                ...currentForm,
                                username: event.target.value,
                              }))
                            }
                            placeholder="Enter backend username"
                            value={loginForm.username}
                          />
                        </label>
                        <label className="form-field" htmlFor="login-password">
                          <span>Password</span>
                          <input
                            id="login-password"
                            onChange={(event) =>
                              setLoginForm((currentForm) => ({
                                ...currentForm,
                                password: event.target.value,
                              }))
                            }
                            placeholder="Enter password"
                            type="password"
                            value={loginForm.password}
                          />
                        </label>
                      </div>

                      <div className="login-splash-actions">
                        <button
                          className="primary-button"
                          disabled={loginStatus === 'submitting'}
                          type="submit"
                        >
                          {loginStatus === 'submitting' ? 'Signing in...' : 'Sign in'}
                        </button>
                      </div>

                      {loginStatus === 'error' ? (
                        <p className="auth-error" role="alert">
                          {authErrorMessage}
                        </p>
                      ) : null}
                    </form>
                  )}
                </div>
              </section>
            ) : canViewDashboard ? (
              <>
                <section className="metric-grid" aria-label="Operational metrics">
                  {metrics.map((metric) => (
                    <MetricCard metric={metric} key={metric.label} />
                  ))}
                </section>
                <DashboardMetricState
                  errorMessage={dashboardErrorMessage}
                  status={dashboardLoadStatus}
                />
                {canViewPolicyMetrics && policyMetrics.length > 0 ? (
                  <section className="policy-metric-section" aria-label="Policy lifecycle metrics">
                    <div>
                      <p className="eyebrow">
                        {isPolicyOwnerFocusedView ? 'Owned policy metrics' : 'Policy metrics'}
                      </p>
                      <h3>Policy lifecycle overview</h3>
                    </div>
                    <div className="metric-grid">
                      {policyMetrics.map((metric) => (
                        <MetricCard metric={metric} key={metric.label} />
                      ))}
                    </div>
                  </section>
                ) : null}
                {canViewGlobalPolicyMetrics && globalPolicyMetrics.length > 0 ? (
                  <section className="policy-metric-section" aria-label="All policy lifecycle metrics">
                    <div>
                      <p className="eyebrow">System policy metrics</p>
                      <h3>All policy lifecycle overview</h3>
                    </div>
                    <div className="metric-grid">
                      {globalPolicyMetrics.map((metric) => (
                        <MetricCard metric={metric} key={metric.label} />
                      ))}
                    </div>
                  </section>
                ) : null}
                {canViewPolicySignals ? <TopFiredRulesPanel rules={topFiredRules} /> : null}
              </>
            ) : null}
          </section>
        ) : null}

        {canViewRequests ? (
          <section className="workspace-section" id="requests" aria-labelledby="requests-section-title">
          <div className="section-heading">
            <p className="eyebrow">
              {isRequesterFocusedView
                ? 'Requester workspace'
                : isReviewerFocusedView
                  ? 'Reviewer workspace'
                  : 'Requests'}
            </p>
            <h2 id="requests-section-title">
              {isRequesterFocusedView
                ? 'My request workspace'
                : isReviewerFocusedView
                  ? 'Human review queue'
                  : 'Request intake and review workspace'}
            </h2>
            <p>
              {isRequesterFocusedView
                ? 'Create requests, resolve missing information and track your own outcomes.'
                : isReviewerFocusedView
                  ? 'Review only IN_REVIEW requests, inspect rule reasons and record audited manual decisions.'
                  : 'Create drafts, submit requests, filter the queue and inspect request decisions.'}
            </p>
          </div>

          {canCreateRequests ? (
            <section className="request-intake-grid" aria-labelledby="request-form-title">
            <article className="panel request-form-panel">
            <div className="panel-heading request-form-heading">
              <div>
                <p className="eyebrow">{savedRequest ? 'Requester edit' : 'Request intake'}</p>
                <h2 id="request-form-title">
                  {savedRequest ? `Editing request #${savedRequest.id}` : 'New request intake'}
                </h2>
              </div>
              <span className={`readiness-pill ${isSubmitReady ? 'ready' : 'blocked'}`}>
                {isSubmitReady ? 'Ready to submit' : `${missingSubmitFields.length} fields missing`}
              </span>
            </div>

            <form className="request-form" onSubmit={handleSubmit}>
              <ValidationSummary issues={requestValidationIssues} />
              <fieldset>
                <legend>Request summary</legend>
                <div className="form-grid">
                  <label className={getValidationFieldClass(requestValidationIssues, 'title')} htmlFor="request-title">
                    <span>Request title</span>
                    <input
                      id="request-title"
                      name="title"
                      onChange={(event) => updateFormField('title', event.target.value)}
                      placeholder="Enter request title"
                      value={requestForm.title}
                    />
                    <FieldValidationMessage field="title" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'type')} htmlFor="request-type">
                    <span>Request type</span>
                    <select
                      id="request-type"
                      name="type"
                      onChange={(event) =>
                        updateFormField('type', event.target.value as RequestDraftForm['type'])
                      }
                      value={requestForm.type}
                    >
                      <option value="">Select type</option>
                      {requestTypeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <FieldValidationMessage field="type" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'description', 'full-span')} htmlFor="request-description">
                    <span>Description</span>
                    <textarea
                      id="request-description"
                      name="description"
                      onChange={(event) => updateFormField('description', event.target.value)}
                      placeholder="What is being purchased and what business problem does it solve?"
                      value={requestForm.description}
                    />
                    <FieldValidationMessage field="description" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'category')} htmlFor="request-category">
                    <span>Category</span>
                    <select
                      id="request-category"
                      name="category"
                      onChange={(event) =>
                        updateFormField('category', event.target.value as RequestDraftForm['category'])
                      }
                      value={requestForm.category}
                    >
                      <option value="">Select category</option>
                      {categoryOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <FieldValidationMessage field="category" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'annual_cost')} htmlFor="annual-cost">
                    <span>Annual cost</span>
                    <input
                      id="annual-cost"
                      min="0"
                      name="annual_cost"
                      onChange={(event) => updateFormField('annual_cost', event.target.value)}
                      placeholder="Enter annual cost"
                      step="0.01"
                      type="number"
                      value={requestForm.annual_cost}
                    />
                    <FieldValidationMessage field="annual_cost" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'currency')} htmlFor="currency">
                    <span>Currency</span>
                    <select
                      id="currency"
                      name="currency"
                      onChange={(event) =>
                        updateFormField('currency', event.target.value as RequestDraftForm['currency'])
                      }
                      value={requestForm.currency}
                    >
                      <option value="">Select currency</option>
                      {currencyOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <FieldValidationMessage field="currency" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'department')} htmlFor="department">
                    <span>Department</span>
                    <input
                      id="department"
                      name="department"
                      onChange={(event) => updateFormField('department', event.target.value)}
                      placeholder="Enter department"
                      value={requestForm.department}
                    />
                    <FieldValidationMessage field="department" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'business_owner_id')} htmlFor="business-owner">
                    <span>Business owner</span>
                    <select
                      disabled={ownerLoadStatus === 'loading' || businessOwnerOptions.length === 0}
                      id="business-owner"
                      name="business_owner_id"
                      onChange={(event) => updateFormField('business_owner_id', event.target.value)}
                      value={requestForm.business_owner_id}
                    >
                      <option value="">{getOwnerPlaceholder(ownerLoadStatus)}</option>
                      {businessOwnerOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {formatUserOption(option)}
                        </option>
                      ))}
                    </select>
                    <FieldValidationMessage field="business_owner_id" issues={requestValidationIssues} />
                    {ownerLoadStatus === 'error' ? (
                      <small className="field-hint">
                        Owner list unavailable. Check backend session and API connectivity.
                      </small>
                    ) : null}
                  </label>
                </div>
              </fieldset>

              <fieldset>
                <legend>Vendor and risk</legend>
                <div className="form-grid">
                  <label className={getValidationFieldClass(requestValidationIssues, 'vendor_name')} htmlFor="vendor-name">
                    <span>Vendor name</span>
                    <input
                      id="vendor-name"
                      name="vendor_name"
                      onChange={(event) => updateFormField('vendor_name', event.target.value)}
                      placeholder="Enter vendor name"
                      value={requestForm.vendor_name}
                    />
                    <FieldValidationMessage field="vendor_name" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'vendor_country')} htmlFor="vendor-country">
                    <span>Vendor country</span>
                    <input
                      id="vendor-country"
                      maxLength={2}
                      name="vendor_country"
                      onChange={(event) =>
                        updateFormField('vendor_country', event.target.value.toUpperCase())
                      }
                      placeholder="ISO country code"
                      value={requestForm.vendor_country}
                    />
                    <FieldValidationMessage field="vendor_country" issues={requestValidationIssues} />
                  </label>

                  <label className="form-field" htmlFor="vendor-risk">
                    <span>Vendor risk</span>
                    <select
                      id="vendor-risk"
                      name="vendor_risk"
                      onChange={(event) =>
                        updateFormField(
                          'vendor_risk',
                          event.target.value as RequestDraftForm['vendor_risk'],
                        )
                      }
                      value={requestForm.vendor_risk}
                    >
                      {vendorRiskOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'urgency')} htmlFor="urgency">
                    <span>Urgency</span>
                    <select
                      id="urgency"
                      name="urgency"
                      onChange={(event) =>
                        updateFormField('urgency', event.target.value as RequestDraftForm['urgency'])
                      }
                      value={requestForm.urgency}
                    >
                      {urgencyOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <FieldValidationMessage field="urgency" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'justification', 'full-span')} htmlFor="justification">
                    <span>Justification</span>
                    <textarea
                      id="justification"
                      name="justification"
                      onChange={(event) => updateFormField('justification', event.target.value)}
                      placeholder="Why this purchase is needed now, including alternatives considered."
                      value={requestForm.justification}
                    />
                    <FieldValidationMessage field="justification" issues={requestValidationIssues} />
                  </label>
                </div>
              </fieldset>

              <fieldset>
                <legend>Data processing</legend>
                <div className="form-grid">
                  <label className="toggle-field full-span" htmlFor="processes-personal-data">
                    <input
                      checked={requestForm.processes_personal_data}
                      id="processes-personal-data"
                      name="processes_personal_data"
                      onChange={(event) =>
                        updateFormField('processes_personal_data', event.target.checked)
                      }
                      type="checkbox"
                    />
                    <span>
                      <strong>Vendor processes personal data</strong>
                      <small>Enables DPA and international transfer checks at submit time.</small>
                    </span>
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'data_categories')} htmlFor="data-categories">
                    <span>Data categories</span>
                    <input
                      disabled={!requestForm.processes_personal_data}
                      id="data-categories"
                      name="data_categories"
                      onChange={(event) => updateFormField('data_categories', event.target.value)}
                      placeholder="Customer emails, usage logs"
                      value={requestForm.data_categories}
                    />
                    <FieldValidationMessage field="data_categories" issues={requestValidationIssues} />
                  </label>

                  <label className="form-field" htmlFor="data-classification">
                    <span>Data classification</span>
                    <select
                      id="data-classification"
                      name="data_classification"
                      onChange={(event) =>
                        updateFormField(
                          'data_classification',
                          event.target.value as RequestDraftForm['data_classification'],
                        )
                      }
                      value={requestForm.data_classification}
                    >
                      {dataClassificationOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'has_dpa')} htmlFor="has-dpa">
                    <span>DPA signed</span>
                    <select
                      disabled={!requestForm.processes_personal_data}
                      id="has-dpa"
                      name="has_dpa"
                      onChange={(event) =>
                        updateFormField('has_dpa', event.target.value as NullableBoolean)
                      }
                      value={requestForm.has_dpa}
                    >
                      <option value="UNKNOWN">Unknown</option>
                      <option value="YES">Yes</option>
                      <option value="NO">No</option>
                    </select>
                    <FieldValidationMessage field="has_dpa" issues={requestValidationIssues} />
                  </label>

                  <label className={getValidationFieldClass(requestValidationIssues, 'personal_data_transfer_outside_eea')} htmlFor="outside-eea">
                    <span>Personal data transfer outside EEA</span>
                    <select
                      disabled={!requestForm.processes_personal_data}
                      id="outside-eea"
                      name="personal_data_transfer_outside_eea"
                      onChange={(event) =>
                        updateFormField(
                          'personal_data_transfer_outside_eea',
                          event.target.value as NullableBoolean,
                        )
                      }
                      value={requestForm.personal_data_transfer_outside_eea}
                    >
                      <option value="UNKNOWN">Unknown</option>
                      <option value="YES">Yes</option>
                      <option value="NO">No</option>
                    </select>
                    <FieldValidationMessage field="personal_data_transfer_outside_eea" issues={requestValidationIssues} />
                  </label>

                  <label className="toggle-field" htmlFor="security-questionnaire">
                    <input
                      checked={requestForm.security_questionnaire_required}
                      id="security-questionnaire"
                      name="security_questionnaire_required"
                      onChange={(event) =>
                        updateFormField('security_questionnaire_required', event.target.checked)
                      }
                      type="checkbox"
                    />
                    <span>
                      <strong>Security questionnaire required</strong>
                      <small>Included in the evaluation input snapshot.</small>
                    </span>
                  </label>
                </div>
              </fieldset>

              <div className="form-actions">
                <button
                  className="ghost-button"
                  disabled={isBusy || !canUseRequestApi || (!savedRequest && !hasUnsavedChanges)}
                  onClick={startNewRequest}
                  type="button"
                >
                  Start new request
                </button>
                <button
                  className="ghost-button"
                  disabled={isBusy || !canUseRequestApi}
                  onClick={handleSaveDraft}
                  type="button"
                >
                  {formStatus === 'saving-draft' ? 'Saving draft...' : 'Save draft'}
                </button>
                <button className="primary-button" disabled={isBusy || !canUseRequestApi} type="submit">
                  {formStatus === 'submitting' ? 'Submitting...' : 'Submit for evaluation'}
                </button>
              </div>

              {!canUseRequestApi ? (
                <p className="form-status status-submit-error">{requestApiBlockedReason}</p>
              ) : null}

              {formStatusMessage ? (
                <p className={`form-status status-${formStatus}`} role="status">
                  {formStatusMessage}
                </p>
              ) : null}
            </form>
            </article>

            <aside className="panel readiness-panel" aria-label="Submit readiness">
            <p className="eyebrow">Submit readiness</p>
            <h2>Backend validation mirror</h2>
            <p>
              Drafts can be saved with only a title. Submit requires the backend
              fields below before deterministic rules are evaluated.
            </p>
            <div className="missing-list" aria-label="Missing submit fields">
              {missingSubmitFields.length > 0 ? (
                missingSubmitFields.map((field) => (
                  <span key={field.apiField} title={field.label}>
                    {field.apiField}
                  </span>
                ))
              ) : (
                <span className="ready-check">All submit fields complete</span>
              )}
            </div>
            <div className="payload-preview">
              <strong>API payload preview</strong>
              <pre>{JSON.stringify(requestPayload, null, 2)}</pre>
            </div>
            {savedRequest ? (
              <div className="api-result-card" aria-label="Latest API result">
                <strong>Latest API result</strong>
                <span>Request #{savedRequest.id}</span>
                <span>Status: {savedRequest.status}</span>
                <span>Decision: {savedRequest.decision ?? 'Not evaluated'}</span>
              </div>
            ) : null}
            </aside>
            </section>
          ) : null}

          <section className="panel request-filter-panel" aria-label="Request queue filters panel">
            <div className="panel-heading compact-heading">
              <div>
                <p className="eyebrow">Filters</p>
                <h2>Request filters</h2>
              </div>
            </div>
            <QueueFilterControls
              disabled={!canViewRequests || queueLoadStatus === 'loading'}
              filters={visibleQueueFilters}
              onChange={updateQueueFilter}
              onClear={clearQueueFilters}
              statusLocked={isReviewerFocusedView}
            />
          </section>

          <section className="content-grid request-review-grid" aria-label="Request queue and detail">
          <article className="panel queue-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">
                  {isRequesterFocusedView
                    ? 'My requests'
                    : isReviewerFocusedView
                      ? 'Review queue'
                      : 'Backend queue'}
                </p>
                <h2>
                  {isRequesterFocusedView
                    ? 'My requests'
                    : isReviewerFocusedView
                      ? 'Requests requiring human decision'
                      : 'Requests from API'}
                </h2>
              </div>
              <button
                className="ghost-button"
                disabled={queueLoadStatus === 'loading' || !canViewRequests}
                onClick={refreshRequestQueue}
                type="button"
                >
                  {queueLoadStatus === 'loading' ? 'Loading...' : 'Refresh'}
                </button>
              </div>
            <RequestQueueBody
              errorMessage={queueErrorMessage}
              items={requestQueue}
              onSelectRequest={setSelectedRequestId}
              selectedRequestId={selectedRequestId}
              status={queueLoadStatus}
            />
          </article>

          <RequestDetailPanel
            canReview={canReviewRequests}
            canEditRequest={canEditSelectedRequest}
            errorMessage={detailErrorMessage}
            evaluations={requestEvaluations}
            onEditRequest={loadRequestIntoForm}
            onReviewActionChange={setReviewAction}
            onReviewApprovedByChange={(value) => {
              setReviewApprovedById(value)
              clearValidationIssue(setReviewValidationIssues, 'approved_by_id')
            }}
            onReviewAttachmentChange={setReviewAttachmentId}
            onReviewCommentChange={(value) => {
              setReviewComment(value)
              clearValidationIssue(setReviewValidationIssues, 'comment')
            }}
            onReviewReasonChange={(value) => {
              setReviewReason(value)
              clearValidationIssue(setReviewValidationIssues, 'reason')
            }}
            onReviewSubmit={handleReviewDecision}
            onReviewVisibilityChange={setReviewVisibility}
            overrides={requestOverrides}
            request={selectedRequest}
            reviewAction={reviewAction}
            reviewApprovedById={reviewApprovedById}
            reviewApproverOptions={businessOwnerOptions}
            reviewAttachmentId={reviewAttachmentId}
            reviewAttachments={requestAttachments}
            reviewComment={reviewComment}
            reviewError={reviewError}
            reviewReason={reviewReason}
            reviewStatus={reviewStatus}
            reviewValidationIssues={reviewValidationIssues}
            reviewVisibility={reviewVisibility}
            status={detailLoadStatus}
          />
          </section>

          <section className="request-activity-section" aria-label="Request activity">
          <RequestActivityPanel
            attachmentDescription={attachmentDescription}
            attachmentFile={attachmentFile}
            attachmentStatus={attachmentUploadStatus}
            attachmentType={attachmentType}
            attachmentUploadError={attachmentUploadError}
            attachments={requestAttachments}
            canAdd={canAddRequestActivity}
            canChooseCommentVisibility={canReviewRequests}
            canResubmit={canResubmitEvidence}
            commentBody={newCommentBody}
            commentPostError={commentPostError}
            commentStatus={commentPostStatus}
            commentValidationIssues={commentValidationIssues}
            commentVisibility={newCommentVisibility}
            comments={requestComments}
            errorMessage={requestActivityError}
            onAttachmentDescriptionChange={setAttachmentDescription}
            onAttachmentFileChange={(value) => {
              setAttachmentFile(value)
              clearValidationIssue(setAttachmentValidationIssues, 'file')
            }}
            onAttachmentTypeChange={setAttachmentType}
            onCommentBodyChange={(value) => {
              setNewCommentBody(value)
              clearValidationIssue(setCommentValidationIssues, 'body')
            }}
            onCommentSubmit={handleAddComment}
            onCommentVisibilityChange={setNewCommentVisibility}
            onRefresh={() => refreshRequestActivity()}
            onResubmit={handleResubmitEvidence}
            onUploadSubmit={handleUploadAttachment}
            request={selectedRequest}
            resubmitError={evidenceResubmitError}
            resubmitStatus={evidenceResubmitStatus}
            status={requestActivityStatus}
            attachmentValidationIssues={attachmentValidationIssues}
          />
          </section>
          </section>
        ) : null}

        {canViewPolicyWorkbench ? (
          <section className="workspace-section" id="policies" aria-labelledby="policies-section-title">
          <div className="section-heading">
            <p className="eyebrow">
              {isPolicyOwnerFocusedView
                ? 'Policy workbench'
                : isPolicyApproverFocusedView
                  ? 'Policy approval'
                  : 'Policies'}
            </p>
            <h2 id="policies-section-title">
              {isPolicyOwnerFocusedView
                ? 'Policy definition workbench'
                : isPolicyApproverFocusedView
                  ? 'Policy approval queue'
                  : 'Policy lifecycle and rule editor'}
            </h2>
            <p>
              {isPolicyOwnerFocusedView
                ? 'Create policies, draft versions and rules, then submit changes for publication.'
                : isPolicyApproverFocusedView
                  ? 'Review submitted versions, publish approved policies, reject changes or restore archived versions.'
                  : 'Manage policy definitions, draft versions and deterministic rules from backend data.'}
            </p>
          </div>

          <PolicyWorkbenchPanel
            canApprove={canApprovePolicyDefinitions}
            canManage={canManagePolicyDefinitions}
            canView={canViewPolicyWorkbench}
            errorMessage={policyWorkbenchError}
            onArchivePolicy={handleArchivePolicy}
            onArchivePolicyVersion={handleArchivePolicyVersion}
            onClearPolicyEditor={clearPolicyEditor}
            onClearRuleEditor={clearRuleEditor}
            onCreatePolicyVersion={handleCreatePolicyVersion}
            onDeleteRule={handleDeleteRule}
            onExportRules={handleExportRules}
            onImportRules={handleImportRules}
            onLoadPolicy={selectPolicyForEditing}
            onLoadRule={selectRuleForEditing}
            onPolicyEditorChange={updatePolicyEditorField}
            onPolicyVersionFormChange={updatePolicyVersionFormField}
            onPublishPolicyVersion={handlePublishPolicyVersion}
            onRejectPolicyVersion={handleRejectPolicyVersion}
            onRefresh={refreshPolicyWorkbench}
            onRuleEditorChange={updateRuleEditorField}
            onRuleImportFormChange={updateRuleImportForm}
            onSavePolicy={handleSavePolicy}
            onSaveRule={handleSaveRule}
            onSubmitPolicyVersionForReview={handleSubmitPolicyVersionForReview}
            onUnarchivePolicyVersion={handleUnarchivePolicyVersion}
            policies={policies}
            policyEditorForm={policyEditorForm}
            policyMutationMessage={policyMutationMessage}
            policyMutationStatus={policyMutationStatus}
            policyValidationIssues={policyValidationIssues}
            policyVersionForm={policyVersionForm}
            policyVersions={policyVersions}
            ruleEditorForm={ruleEditorForm}
            ruleImportForm={ruleImportForm}
            ruleImportValidationIssues={ruleImportValidationIssues}
            ruleMutationMessage={ruleMutationMessage}
            ruleMutationStatus={ruleMutationStatus}
            ruleValidationIssues={ruleValidationIssues}
            ruleTransferMessage={ruleTransferMessage}
            ruleTransferStatus={ruleTransferStatus}
            rules={rules}
            status={policyWorkbenchStatus}
            versionMutationMessage={versionMutationMessage}
            versionMutationStatus={versionMutationStatus}
            versionValidationIssues={versionValidationIssues}
          />
          </section>
        ) : null}

        {canRunRuleTests ? (
          <section className="workspace-section" id="rule-testing" aria-labelledby="rule-testing-section-title">
          <div className="section-heading">
            <p className="eyebrow">Rule testing</p>
            <h2 id="rule-testing-section-title">
              {isPolicyOwnerFocusedView ? 'Rule test console' : 'Rule playground'}
            </h2>
            <p>
              {isPolicyOwnerFocusedView
                ? 'Validate draft policy rules on sample request data before publication.'
                : 'Run the backend rule test endpoint against custom input facts before publication.'}
            </p>
          </div>

          <RuleTestingPanel
            canView={canRunRuleTests}
            errorMessage={policyWorkbenchError}
            onRuleTestInputChange={setRuleTestInput}
            onRunRuleTest={handleRunRuleTest}
            onSelectedVersionChange={setSelectedRuleTestVersionId}
            policies={policies}
            policyVersions={policyVersions}
            ruleTestError={ruleTestError}
            ruleTestInput={ruleTestInput}
            ruleTestResult={ruleTestResult}
            ruleTestStatus={ruleTestStatus}
            rules={rules}
            selectedVersionId={selectedRuleTestVersionId}
            status={policyWorkbenchStatus}
          />
          </section>
        ) : null}

        {canManageAdmin ? (
          <section className="workspace-section" id="admin" aria-labelledby="admin-section-title">
          <div className="section-heading">
            <p className="eyebrow">Administration</p>
            <h2 id="admin-section-title">System administration</h2>
            <p>
              Manage users, domain dictionaries and runtime configuration from admin-only APIs.
            </p>
          </div>

          <AdminWorkspacePanel
            adminMutationMessage={adminMutationMessage}
            adminMutationStatus={adminMutationStatus}
            adminUserValidationIssues={adminUserValidationIssues}
            configurationForm={systemConfigurationForm}
            configurationValidationIssues={configurationValidationIssues}
            configurations={systemConfigurations}
            dictionaryEntries={domainDictionaryEntries}
            dictionaryForm={domainDictionaryForm}
            dictionaryValidationIssues={dictionaryValidationIssues}
            errorMessage={adminErrorMessage}
            onClearConfigurationForm={clearSystemConfigurationForm}
            onClearDictionaryForm={clearDomainDictionaryForm}
            onClearUserForm={clearAdminUserForm}
            onConfigurationFormChange={updateSystemConfigurationForm}
            onDictionaryFormChange={updateDomainDictionaryForm}
            onRefresh={refreshAdminWorkspace}
            onSaveConfiguration={handleSaveSystemConfiguration}
            onSaveDictionary={handleSaveDomainDictionaryEntry}
            onSaveUser={handleSaveAdminUser}
            onSelectConfiguration={selectSystemConfiguration}
            onSelectDictionary={selectDomainDictionaryEntry}
            onSelectUser={selectAdminUser}
            onToggleUserRole={toggleAdminUserRole}
            onUserFormChange={updateAdminUserForm}
            status={adminLoadStatus}
            userForm={adminUserForm}
            users={adminUsers}
          />
          </section>
        ) : null}

        {canViewAuditLog ? (
          <section className="workspace-section" id="audit-log" aria-labelledby="audit-log-section-title">
          <div className="section-heading">
            <p className="eyebrow">Audit log</p>
            <h2 id="audit-log-section-title">Audit trail</h2>
            <p>Inspect immutable request, evaluation and policy events with metadata snapshots.</p>
          </div>

          <AuditLogPanel
            canView={canViewAuditLog}
            exportError={auditExportError}
            exportStatus={auditExportStatus}
            errorMessage={auditErrorMessage}
            events={auditEvents}
            onExport={handleExportAuditEvents}
            onRefresh={refreshAuditEvents}
            status={auditLoadStatus}
          />
          </section>
        ) : null}
      </main>
    </div>
  )
}

function DashboardMetricState({
  errorMessage,
  status,
}: {
  errorMessage: string
  status: DashboardLoadStatus
}) {
  if (status === 'loading') {
    return <p className="metric-state">Loading dashboard metrics from API...</p>
  }

  if (status === 'error') {
    return <p className="metric-state metric-error">{errorMessage}</p>
  }

  return null
}

function MetricCard({ metric }: { metric: Metric }) {
  return (
    <article className={`metric-card tone-${metric.tone}`}>
      <span>{metric.label}</span>
      <strong>{metric.value}</strong>
      <small>{metric.trend}</small>
    </article>
  )
}

function TopFiredRulesPanel({ rules }: { rules: TopFiredRule[] }) {
  return (
    <section className="panel top-fired-rules-panel" aria-label="Top fired rules">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Policy signals</p>
          <h2>Top fired rules</h2>
        </div>
        <span className="top-fired-rules-context">Matched evaluations</span>
      </div>
      {rules.length > 0 ? (
        <ol className="top-fired-rule-list">
          {rules.map((rule) => (
            <li key={rule.rule_name}>
              <span>{rule.rule_name}</span>
              <strong>
                {rule.fired_count} {rule.fired_count === 1 ? 'match' : 'matches'}
              </strong>
            </li>
          ))}
        </ol>
      ) : (
        <p>No matched policy rules yet.</p>
      )}
    </section>
  )
}

function WorkItemCard({
  isSelected,
  item,
  onSelect,
}: {
  isSelected: boolean
  item: WorkItem
  onSelect: (id: string) => void
}) {
  return (
    <article className={`work-item ${isSelected ? 'selected' : ''}`}>
      <div className="work-item-main">
        <span className="request-id">{item.id}</span>
        <h3>{item.title}</h3>
        <p>
          {item.vendor} · {item.category} · {item.amount}
        </p>
      </div>
      <div className="badge-group">
        <StatusBadge status={item.status} />
        <DecisionBadge decision={item.decision} />
      </div>
      <button className="link-button" onClick={() => onSelect(item.apiId)} type="button">
        View details
      </button>
      <div className="approver-line">
        <span>{item.owner}</span>
        <small>
          {item.approvers.length > 0 ? item.approvers.join(', ') : 'No approver'} ·{' '}
          {item.age}
        </small>
      </div>
    </article>
  )
}

function QueueFilterControls({
  disabled,
  filters,
  onChange,
  onClear,
  statusLocked,
}: {
  disabled: boolean
  filters: QueueFilters
  onChange: <K extends keyof QueueFilters>(field: K, value: QueueFilters[K]) => void
  onClear: () => void
  statusLocked?: boolean
}) {
  return (
    <div className="queue-filter-controls" aria-label="Request queue filters">
      <label className="form-field" htmlFor="queue-status-filter">
        <span>Queue status</span>
        <select
          disabled={disabled || statusLocked}
          id="queue-status-filter"
          onChange={(event) => onChange('status', event.target.value as QueueFilters['status'])}
          value={filters.status}
        >
          <option value="">All statuses</option>
          {requestStatusValues.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        {statusLocked ? (
          <small className="field-hint">Reviewer queue is locked to IN_REVIEW.</small>
        ) : null}
      </label>

      <label className="form-field" htmlFor="queue-category-filter">
        <span>Queue category</span>
        <select
          disabled={disabled}
          id="queue-category-filter"
          onChange={(event) => onChange('category', event.target.value as QueueFilters['category'])}
          value={filters.category}
        >
          <option value="">All categories</option>
          {categoryOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="form-field" htmlFor="queue-urgency-filter">
        <span>Queue urgency</span>
        <select
          disabled={disabled}
          id="queue-urgency-filter"
          onChange={(event) => onChange('urgency', event.target.value as QueueFilters['urgency'])}
          value={filters.urgency}
        >
          <option value="">All urgency levels</option>
          {urgencyOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="form-field" htmlFor="queue-vendor-filter">
        <span>Vendor search</span>
        <input
          disabled={disabled}
          id="queue-vendor-filter"
          onChange={(event) => onChange('vendor', event.target.value)}
          placeholder="Search by vendor"
          value={filters.vendor}
        />
      </label>

      <label className="toggle-field queue-missing-filter" htmlFor="queue-missing-filter">
        <input
          checked={filters.missingInformation}
          disabled={disabled}
          id="queue-missing-filter"
          onChange={(event) => onChange('missingInformation', event.target.checked)}
          type="checkbox"
        />
        <span>
          <strong>Missing information only</strong>
          <small>Uses the backend `missing_information=true` filter.</small>
        </span>
      </label>

      <button className="ghost-button" disabled={disabled} onClick={onClear} type="button">
        Clear filters
      </button>
    </div>
  )
}

function RequestQueueBody({
  errorMessage,
  items,
  onSelectRequest,
  selectedRequestId,
  status,
}: {
  errorMessage: string
  items: WorkItem[]
  onSelectRequest: (id: string) => void
  selectedRequestId: string | null
  status: QueueLoadStatus
}) {
  if (status === 'idle') {
    return <p className="queue-state">Sign in to load requests from the backend.</p>
  }

  if (status === 'loading') {
    return <p className="queue-state">Loading requests from GET /api/requests/...</p>
  }

  if (status === 'error') {
    return <p className="queue-state queue-error">{errorMessage}</p>
  }

  if (items.length === 0) {
    return <p className="queue-state">No requests returned by the API yet.</p>
  }

  return (
    <div className="queue-list" aria-live="polite">
      {items.map((item) => (
        <WorkItemCard
          isSelected={item.apiId === selectedRequestId}
          item={item}
          key={item.id}
          onSelect={onSelectRequest}
        />
      ))}
    </div>
  )
}

function RequestDetailPanel({
  canReview,
  canEditRequest,
  errorMessage,
  evaluations,
  onEditRequest,
  onReviewActionChange,
  onReviewApprovedByChange,
  onReviewAttachmentChange,
  onReviewCommentChange,
  onReviewReasonChange,
  onReviewSubmit,
  onReviewVisibilityChange,
  overrides,
  request,
  reviewAction,
  reviewApprovedById,
  reviewApproverOptions,
  reviewAttachmentId,
  reviewAttachments,
  reviewComment,
  reviewError,
  reviewReason,
  reviewStatus,
  reviewValidationIssues,
  reviewVisibility,
  status,
}: {
  canReview: boolean
  canEditRequest: boolean
  errorMessage: string
  evaluations: PolicyEvaluation[]
  onEditRequest: (request: PurchaseRequestResponse) => void
  onReviewActionChange: (value: ReviewAction) => void
  onReviewApprovedByChange: (value: string) => void
  onReviewAttachmentChange: (value: string) => void
  onReviewCommentChange: (value: string) => void
  onReviewReasonChange: (value: string) => void
  onReviewSubmit: (event: FormEvent<HTMLFormElement>) => void
  onReviewVisibilityChange: (value: CommentVisibility) => void
  overrides: ManualOverride[]
  request: PurchaseRequestResponse | null
  reviewAction: ReviewAction
  reviewApprovedById: string
  reviewApproverOptions: UserOption[]
  reviewAttachmentId: string
  reviewAttachments: RequestAttachment[]
  reviewComment: string
  reviewError: string
  reviewReason: string
  reviewStatus: ReviewStatus
  reviewValidationIssues: FieldValidationIssue[]
  reviewVisibility: CommentVisibility
  status: DetailLoadStatus
}) {
  if (status === 'idle') {
    return (
      <article className="panel audit-card">
        <p className="eyebrow">Request detail</p>
        <h2>Decision reconstruction</h2>
        <p>Select a backend request to inspect its input snapshot and latest evaluation.</p>
      </article>
    )
  }

  if (status === 'loading') {
    return (
      <article className="panel audit-card">
        <p className="eyebrow">Request detail</p>
        <h2>Loading request detail</h2>
        <p>Reading GET /api/requests/{'{id}'}/ for the selected request.</p>
      </article>
    )
  }

  if (status === 'error') {
    return (
      <article className="panel audit-card">
        <p className="eyebrow">Request detail</p>
        <h2>Detail unavailable</h2>
        <p>{errorMessage}</p>
      </article>
    )
  }

  if (!request) {
    return (
      <article className="panel audit-card">
        <p className="eyebrow">Request detail</p>
        <h2>No request selected</h2>
        <p>Load the backend queue and choose a request to inspect.</p>
      </article>
    )
  }

  const evaluation = request.latest_evaluation
  const matchedRules = (evaluation?.rule_matches ?? []).filter((rule) => rule.matched)
  const inputSnapshot = evaluation?.input_snapshot ?? request.input_data
  const policyVersions = evaluation?.applied_policy_versions ?? []

  return (
    <article className="panel audit-card request-detail-card">
      <div className="panel-heading request-detail-heading">
        <div>
          <p className="eyebrow">Request detail</p>
          <h2>{request.title}</h2>
        </div>
        {canEditRequest ? (
          <button className="ghost-button" onClick={() => onEditRequest(request)} type="button">
            {request.status === 'NEEDS_INFORMATION' ? 'Edit missing information' : 'Edit draft'}
          </button>
        ) : null}
      </div>
      <div className="detail-meta-grid">
        <span>REQ-{request.id}</span>
        <span>Status: {request.status}</span>
        <span>Decision: {request.decision ?? 'Not evaluated'}</span>
        <span>Updated: {formatRelativeTime(request.updated_at)}</span>
      </div>

      <p>
        {request.vendor_name || 'Vendor missing'} · {request.category || 'No category'} ·{' '}
        {formatAmount(request.annual_cost, request.currency)}
      </p>

      <div className="snapshot-strip">
        <span>{Object.keys(inputSnapshot ?? {}).length} input fields</span>
        <span>{policyVersions.length} policy versions</span>
        <span>{matchedRules.length} matched rules</span>
      </div>

      {evaluation ? (
        <>
          <section className="detail-section" aria-label="Evaluation summary">
            <h3>Latest evaluation</h3>
            <p>
              Decision <b>{evaluation.decision}</b> in{' '}
              {evaluation.duration_ms ?? 'unknown'} ms.
            </p>
            <DecisionReasons snapshot={evaluation.result_snapshot} />
            <KeyValuePills values={evaluation.result_snapshot} />
          </section>

          <section className="detail-section" aria-label="Matched rules">
            <h3>Matched rules</h3>
            {matchedRules.length > 0 ? (
              <div className="rule-match-list">
                {matchedRules.map((rule) => (
                  <article className="rule-match-card" key={`${rule.priority}-${rule.rule_name}`}>
                    <strong>{rule.rule_name}</strong>
                    <p>{rule.reason || 'Rule matched without additional reason text.'}</p>
                    <small>
                      {formatRuleMatchMetadata(rule.missing_fields, rule.required_approvers)}
                    </small>
                  </article>
                ))}
              </div>
            ) : (
              <p>No rules matched in the latest evaluation.</p>
            )}
          </section>
        </>
      ) : (
        <section className="detail-section" aria-label="Evaluation summary">
          <h3>Latest evaluation</h3>
          <p>This request has not been submitted for deterministic evaluation yet.</p>
        </section>
      )}

      <section className="detail-section" aria-label="Input snapshot">
        <h3>Input snapshot</h3>
        <pre className="json-preview">{JSON.stringify(inputSnapshot, null, 2)}</pre>
      </section>

      <EvaluationHistorySection evaluations={evaluations} />

      <OverrideHistorySection overrides={overrides} />

      {canReview ? (
        <ReviewDecisionForm
          action={reviewAction}
          approvedById={reviewApprovedById}
          approverOptions={reviewApproverOptions}
          attachmentId={reviewAttachmentId}
          attachments={reviewAttachments}
          canReview={canReview}
          comment={reviewComment}
          error={reviewError}
          onActionChange={onReviewActionChange}
          onApprovedByChange={onReviewApprovedByChange}
          onAttachmentChange={onReviewAttachmentChange}
          onCommentChange={onReviewCommentChange}
          onReasonChange={onReviewReasonChange}
          onSubmit={onReviewSubmit}
          onVisibilityChange={onReviewVisibilityChange}
          reason={reviewReason}
          request={request}
          status={reviewStatus}
          validationIssues={reviewValidationIssues}
          visibility={reviewVisibility}
        />
      ) : null}
    </article>
  )
}

function OverrideHistorySection({ overrides }: { overrides: ManualOverride[] }) {
  return (
    <section className="detail-section" aria-label="Manual override history">
      <h3>Manual override history</h3>
      {overrides.length > 0 ? (
        <div className="override-list">
          {overrides.map((override) => (
            <OverrideCard key={override.id} override={override} />
          ))}
        </div>
      ) : (
        <p>No manual overrides recorded for this request.</p>
      )}
    </section>
  )
}

function EvaluationHistorySection({ evaluations }: { evaluations: PolicyEvaluation[] }) {
  return (
    <section className="detail-section" aria-label="Evaluation history">
      <h3>Evaluation history</h3>
      {evaluations.length > 0 ? (
        <div className="evaluation-list">
          {evaluations.map((evaluation, index) => (
            <EvaluationCard
              evaluation={evaluation}
              index={index}
              key={evaluation.id}
            />
          ))}
        </div>
      ) : (
        <p>No evaluation history loaded for this request.</p>
      )}
    </section>
  )
}

function DecisionReasons({ snapshot }: { snapshot: Record<string, unknown> }) {
  const reasons = getStringArray(snapshot.reasons)
  const reasonCodes = getStringArray(snapshot.reason_codes)
  const missingFields = getStringArray(snapshot.missing_fields)
  const requiredApprovers = getStringArray(snapshot.required_approvers)
  const items = [
    ...reasons,
    ...reasonCodes.map((code) => `Reason code: ${code}`),
    ...missingFields.map((field) => `Missing field: ${field}`),
    ...requiredApprovers.map((approver) => `Required approver: ${approver}`),
  ]

  if (items.length === 0) {
    return <p>No explicit violation reasons were returned by the latest evaluation.</p>
  }

  return (
    <ul className="decision-reason-list" aria-label="Decision reasons">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

function EvaluationCard({
  evaluation,
  index,
}: {
  evaluation: PolicyEvaluation
  index: number
}) {
  const matchedRules = evaluation.rule_matches.filter((rule) => rule.matched)
  const missingFields = getStringArray(evaluation.result_snapshot.missing_fields)
  const approvers = getStringArray(evaluation.result_snapshot.required_approvers)

  return (
    <article className="evaluation-card">
      <div>
        <strong>
          #{index + 1} {evaluation.decision}
        </strong>
        <span>{formatRelativeTime(evaluation.evaluated_at)}</span>
      </div>
      <small>
        {matchedRules.length} matched rules · {evaluation.duration_ms ?? 'unknown'} ms
      </small>
      <span>
        Missing: {missingFields.length > 0 ? missingFields.join(', ') : 'none'}
      </span>
      <span>
        Approvers: {approvers.length > 0 ? approvers.join(', ') : 'none'}
      </span>
    </article>
  )
}

function OverrideCard({ override }: { override: ManualOverride }) {
  return (
    <article className="override-card">
      <strong>
        {override.original_decision} -&gt; {override.new_decision}
      </strong>
      <p>{override.reason}</p>
      <small>
        Approved by {formatUserName(override.approved_by)} · {formatRelativeTime(override.created_at)}
      </small>
      {override.comment ? <span>{override.comment}</span> : null}
      {override.attachment ? (
        <span>
          Evidence: {override.attachment.original_filename} ({override.attachment.attachment_type})
        </span>
      ) : null}
    </article>
  )
}

function ReviewDecisionForm({
  action,
  approvedById,
  approverOptions,
  attachmentId,
  attachments,
  canReview,
  comment,
  error,
  onActionChange,
  onApprovedByChange,
  onAttachmentChange,
  onCommentChange,
  onReasonChange,
  onSubmit,
  onVisibilityChange,
  reason,
  request,
  status,
  validationIssues,
  visibility,
}: {
  action: ReviewAction
  approvedById: string
  approverOptions: UserOption[]
  attachmentId: string
  attachments: RequestAttachment[]
  canReview: boolean
  comment: string
  error: string
  onActionChange: (value: ReviewAction) => void
  onApprovedByChange: (value: string) => void
  onAttachmentChange: (value: string) => void
  onCommentChange: (value: string) => void
  onReasonChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onVisibilityChange: (value: CommentVisibility) => void
  reason: string
  request: PurchaseRequestResponse
  status: ReviewStatus
  validationIssues: FieldValidationIssue[]
  visibility: CommentVisibility
}) {
  const isReviewable = request.status === 'IN_REVIEW'

  return (
    <form className="review-decision-form" onSubmit={onSubmit}>
      <div className="panel-heading compact-heading">
        <div>
          <p className="eyebrow">Manual override</p>
          <h3>Reviewer decision</h3>
          <p>Choose a new decision, reason, comment, approver and optional evidence.</p>
        </div>
        <button
          className="primary-button"
          disabled={!canReview || !isReviewable || status === 'submitting'}
          type="submit"
        >
          {status === 'submitting' ? 'Submitting...' : 'Save manual decision'}
        </button>
      </div>

      {!canReview ? (
        <p className="queue-state queue-error">Current user cannot review requests.</p>
      ) : null}
      {canReview && !isReviewable ? (
        <p className="queue-state">Request status {request.status} does not require review.</p>
      ) : null}
      <ValidationSummary issues={validationIssues} />

      <div className="review-form-grid">
        <label className="form-field" htmlFor="review-action">
          <span>New decision</span>
          <select
            id="review-action"
            onChange={(event) => onActionChange(event.target.value as ReviewAction)}
            value={action}
          >
            {reviewActionOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className={getValidationFieldClass(validationIssues, 'approved_by_id')} htmlFor="review-approved-by">
          <span>Exception approver</span>
          <select
            id="review-approved-by"
            onChange={(event) => onApprovedByChange(event.target.value)}
            value={approvedById}
          >
            <option value="">Select approver</option>
            {approverOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {formatUserOption(option)}
              </option>
            ))}
          </select>
          <FieldValidationMessage field="approved_by_id" issues={validationIssues} />
        </label>

        <label className="form-field" htmlFor="review-attachment">
          <span>Optional attachment</span>
          <select
            id="review-attachment"
            onChange={(event) => onAttachmentChange(event.target.value)}
            value={attachmentId}
          >
            <option value="">No attachment</option>
            {attachments.map((attachment) => (
              <option key={attachment.id} value={attachment.id}>
                {attachment.original_filename} ({attachment.attachment_type})
              </option>
            ))}
          </select>
        </label>

        <label className="form-field" htmlFor="review-visibility">
          <span>Comment visibility</span>
          <select
            id="review-visibility"
            onChange={(event) => onVisibilityChange(event.target.value as CommentVisibility)}
            value={visibility}
          >
            {commentVisibilityOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className={getValidationFieldClass(validationIssues, 'reason')} htmlFor="review-reason">
          <span>Reason</span>
          <input
            id="review-reason"
            onChange={(event) => onReasonChange(event.target.value)}
            value={reason}
          />
          <FieldValidationMessage field="reason" issues={validationIssues} />
        </label>
      </div>

      <label className={getValidationFieldClass(validationIssues, 'comment')} htmlFor="review-comment">
        <span>Reviewer comment</span>
        <textarea
          id="review-comment"
          onChange={(event) => onCommentChange(event.target.value)}
          placeholder="Explain the manual decision for audit and requester follow-up."
          value={comment}
        />
        <FieldValidationMessage field="comment" issues={validationIssues} />
      </label>

      <ReviewDecisionResult error={error} status={status} />
    </form>
  )
}

function ReviewDecisionResult({ error, status }: { error: string; status: ReviewStatus }) {
  if (status === 'idle') {
    return <p className="queue-state">Manual decisions create comments, overrides and audit events.</p>
  }

  if (status === 'submitting') {
    return <p className="queue-state">Submitting POST /api/requests/{'{id}'}/review/...</p>
  }

  if (status === 'error') {
    return <p className="queue-state queue-error">{error}</p>
  }

  return <p className="queue-state review-success">Review decision saved and audited.</p>
}

function RequestActivityPanel({
  attachmentDescription,
  attachmentFile,
  attachmentStatus,
  attachmentType,
  attachmentUploadError,
  attachmentValidationIssues,
  attachments,
  canAdd,
  canChooseCommentVisibility,
  canResubmit,
  commentBody,
  commentPostError,
  commentStatus,
  commentValidationIssues,
  commentVisibility,
  comments,
  errorMessage,
  onAttachmentDescriptionChange,
  onAttachmentFileChange,
  onAttachmentTypeChange,
  onCommentBodyChange,
  onCommentSubmit,
  onCommentVisibilityChange,
  onRefresh,
  onResubmit,
  onUploadSubmit,
  request,
  resubmitError,
  resubmitStatus,
  status,
}: {
  attachmentDescription: string
  attachmentFile: File | null
  attachmentStatus: AttachmentUploadStatus
  attachmentType: AttachmentType
  attachmentUploadError: string
  attachmentValidationIssues: FieldValidationIssue[]
  attachments: RequestAttachment[]
  canAdd: boolean
  canChooseCommentVisibility: boolean
  canResubmit: boolean
  commentBody: string
  commentPostError: string
  commentStatus: CommentPostStatus
  commentValidationIssues: FieldValidationIssue[]
  commentVisibility: CommentVisibility
  comments: RequestComment[]
  errorMessage: string
  onAttachmentDescriptionChange: (value: string) => void
  onAttachmentFileChange: (value: File | null) => void
  onAttachmentTypeChange: (value: AttachmentType) => void
  onCommentBodyChange: (value: string) => void
  onCommentSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCommentVisibilityChange: (value: CommentVisibility) => void
  onRefresh: () => void
  onResubmit: () => void
  onUploadSubmit: (event: FormEvent<HTMLFormElement>) => void
  request: PurchaseRequestResponse | null
  resubmitError: string
  resubmitStatus: EvidenceResubmitStatus
  status: RequestActivityLoadStatus
}) {
  if (!request) {
    return (
      <article className="panel request-activity-panel">
        <p className="eyebrow">Request activity</p>
        <h2>Comments and documents</h2>
        <p>Select a request to load comments and uploaded evidence.</p>
      </article>
    )
  }

  if (status === 'idle' || status === 'loading') {
    return (
      <article className="panel request-activity-panel">
        <p className="eyebrow">Request activity</p>
        <h2>Loading comments and documents</h2>
        <p>Reading GET /api/requests/{request.id}/comments/ and attachments.</p>
      </article>
    )
  }

  if (status === 'error') {
    return (
      <article className="panel request-activity-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Request activity</p>
            <h2>Activity unavailable</h2>
          </div>
          <button className="ghost-button" onClick={onRefresh} type="button">
            Retry
          </button>
        </div>
        <p className="queue-state queue-error">{errorMessage}</p>
      </article>
    )
  }

  return (
    <article className="panel request-activity-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Request activity</p>
          <h2>Comments and documents</h2>
          <p>Public and internal comments plus uploaded evidence for deterministic review.</p>
        </div>
        <button className="ghost-button" onClick={onRefresh} type="button">
          Refresh
        </button>
      </div>

      <div className="evidence-resubmit-card">
        <div>
          <strong>Resolve missing information</strong>
          <span>Upload requested evidence, then rerun deterministic evaluation.</span>
        </div>
        <button
          className="primary-button"
          disabled={!canResubmit || resubmitStatus === 'submitting'}
          onClick={onResubmit}
          type="button"
        >
          {resubmitStatus === 'submitting' ? 'Resubmitting...' : 'Resubmit evidence'}
        </button>
      </div>
      <EvidenceResubmitMessage error={resubmitError} status={resubmitStatus} />

      <div className="request-activity-grid">
        <section className="activity-column" aria-label="Request comments">
          <h3>Comments</h3>
          <form className="activity-form" onSubmit={onCommentSubmit}>
            <ValidationSummary issues={commentValidationIssues} />
            {canChooseCommentVisibility ? (
              <label className="form-field" htmlFor="request-comment-visibility">
                <span>Comment visibility</span>
                <select
                  id="request-comment-visibility"
                  onChange={(event) =>
                    onCommentVisibilityChange(event.target.value as CommentVisibility)
                  }
                  value={commentVisibility}
                >
                  {commentVisibilityOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className={getValidationFieldClass(commentValidationIssues, 'body')} htmlFor="request-comment-body">
              <span>{canChooseCommentVisibility ? 'Comment body' : 'Public comment'}</span>
              <textarea
                id="request-comment-body"
                onChange={(event) => onCommentBodyChange(event.target.value)}
                placeholder="Reply to missing information or add context for reviewers."
                value={commentBody}
              />
              <FieldValidationMessage field="body" issues={commentValidationIssues} />
            </label>
            <button
              className="primary-button"
              disabled={!canAdd || commentStatus === 'submitting'}
              type="submit"
            >
              {commentStatus === 'submitting' ? 'Posting...' : 'Post comment'}
            </button>
            <ActivityStatusMessage
              error={commentPostError}
              kind="comment"
              status={commentStatus}
            />
          </form>
          <div className="comment-list">
            {comments.length > 0 ? (
              comments.map((comment) => <CommentCard comment={comment} key={comment.id} />)
            ) : (
              <p className="queue-state">No comments on this request yet.</p>
            )}
          </div>
        </section>

        <section className="activity-column" aria-label="Request attachments">
          <h3>Documents</h3>
          <form className="activity-form" onSubmit={onUploadSubmit}>
            <ValidationSummary issues={attachmentValidationIssues} />
            <div className="review-form-grid">
              <label className="form-field" htmlFor="attachment-type">
                <span>Document type</span>
                <select
                  id="attachment-type"
                  onChange={(event) => onAttachmentTypeChange(event.target.value as AttachmentType)}
                  value={attachmentType}
                >
                  {attachmentTypeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={getValidationFieldClass(attachmentValidationIssues, 'file')} htmlFor="attachment-file">
                <span>File</span>
                <input
                  id="attachment-file"
                  onChange={(event) => onAttachmentFileChange(event.target.files?.[0] ?? null)}
                  type="file"
                />
                <FieldValidationMessage field="file" issues={attachmentValidationIssues} />
              </label>
            </div>
            <label className="form-field" htmlFor="attachment-description">
              <span>Description</span>
              <input
                id="attachment-description"
                onChange={(event) => onAttachmentDescriptionChange(event.target.value)}
                placeholder="Short note for reviewers"
                value={attachmentDescription}
              />
            </label>
            {attachmentFile ? <p className="queue-state">Selected file: {attachmentFile.name}</p> : null}
            <button
              className="primary-button"
              disabled={!canAdd || attachmentStatus === 'uploading'}
              type="submit"
            >
              {attachmentStatus === 'uploading' ? 'Uploading...' : 'Upload document'}
            </button>
            <ActivityStatusMessage
              error={attachmentUploadError}
              kind="attachment"
              status={attachmentStatus}
            />
          </form>
          <div className="attachment-list">
            {attachments.length > 0 ? (
              attachments.map((attachment) => (
                <AttachmentCard attachment={attachment} key={attachment.id} />
              ))
            ) : (
              <p className="queue-state">No documents uploaded for this request yet.</p>
            )}
          </div>
        </section>
      </div>
    </article>
  )
}

function EvidenceResubmitMessage({
  error,
  status,
}: {
  error: string
  status: EvidenceResubmitStatus
}) {
  if (status === 'idle') {
    return null
  }

  if (status === 'submitting') {
    return <p className="queue-state">Resubmitting request evidence for evaluation...</p>
  }

  if (status === 'error') {
    return <p className="queue-state queue-error">{error}</p>
  }

  return <p className="queue-state review-success">Evidence resubmitted and evaluated.</p>
}

function ActivityStatusMessage({
  error,
  kind,
  status,
}: {
  error: string
  kind: 'comment' | 'attachment'
  status: CommentPostStatus | AttachmentUploadStatus
}) {
  if (status === 'idle') {
    return null
  }

  if (status === 'submitting') {
    return <p className="queue-state">Posting comment to request activity...</p>
  }

  if (status === 'uploading') {
    return <p className="queue-state">Uploading document with multipart form data...</p>
  }

  if (status === 'error') {
    return <p className="queue-state queue-error">{error}</p>
  }

  return (
    <p className="queue-state review-success">
      {kind === 'comment' ? 'Comment saved and audited.' : 'Document uploaded and audited.'}
    </p>
  )
}

function CommentCard({ comment }: { comment: RequestComment }) {
  return (
    <article className="comment-card">
      <strong>{formatUserName(comment.author)}</strong>
      <small>
        {comment.visibility} · {formatRelativeTime(comment.created_at)}
      </small>
      <p>{comment.body}</p>
    </article>
  )
}

function AttachmentCard({ attachment }: { attachment: RequestAttachment }) {
  return (
    <article className="attachment-card">
      <strong>{attachment.original_filename}</strong>
      <small>
        {attachment.attachment_type} · {formatBytes(attachment.size_bytes)} ·{' '}
        {formatRelativeTime(attachment.created_at)}
      </small>
      {attachment.description ? <p>{attachment.description}</p> : null}
      <span>Uploaded by {formatUserName(attachment.uploaded_by)}</span>
    </article>
  )
}

function AuditLogPanel({
  canView,
  exportError,
  exportStatus,
  errorMessage,
  events,
  onExport,
  onRefresh,
  status,
}: {
  canView: boolean
  exportError: string
  exportStatus: AuditExportStatus
  errorMessage: string
  events: AuditEvent[]
  onExport: () => void
  onRefresh: () => void
  status: AuditLoadStatus
}) {
  if (!canView) {
    return (
      <article className="panel audit-log-panel">
        <p className="eyebrow">Audit log</p>
        <h2>Immutable event stream</h2>
        <p>Sign in as Admin or Auditor to inspect request and policy audit events.</p>
      </article>
    )
  }

  if (status === 'idle' || status === 'loading') {
    return (
      <article className="panel audit-log-panel">
        <p className="eyebrow">Audit log</p>
        <h2>Loading audit events</h2>
        <p>Reading GET /api/audit/events/ for the latest immutable actions.</p>
      </article>
    )
  }

  if (status === 'error') {
    return (
      <article className="panel audit-log-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Audit log</p>
            <h2>Audit events unavailable</h2>
          </div>
          <div className="button-row">
            <button className="ghost-button" onClick={onRefresh} type="button">
              Retry
            </button>
            <button className="ghost-button" onClick={onExport} type="button">
              Export audit data
            </button>
          </div>
        </div>
        <p className="queue-state queue-error">{errorMessage}</p>
        <AuditExportState error={exportError} status={exportStatus} />
      </article>
    )
  }

  return (
    <article className="panel audit-log-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Audit log</p>
          <h2>Immutable event stream</h2>
          <p>Latest backend events with actor, target and metadata snapshot.</p>
        </div>
        <div className="button-row">
          <button className="ghost-button" onClick={onRefresh} type="button">
            Refresh
          </button>
          <button
            className="ghost-button"
            disabled={exportStatus === 'exporting'}
            onClick={onExport}
            type="button"
          >
            {exportStatus === 'exporting' ? 'Exporting...' : 'Export audit data'}
          </button>
        </div>
      </div>
      <AuditExportState error={exportError} status={exportStatus} />

      {events.length > 0 ? (
        <div className="audit-event-list">
          {events.map((event) => (
            <AuditEventCard event={event} key={event.id} />
          ))}
        </div>
      ) : (
        <p className="queue-state">No audit events returned by the API yet.</p>
      )}
    </article>
  )
}

function AuditExportState({ error, status }: { error: string; status: AuditExportStatus }) {
  if (status === 'idle') {
    return null
  }

  if (status === 'exporting') {
    return <p className="queue-state">Preparing audit export from GET /api/audit/events/export/...</p>
  }

  if (status === 'error') {
    return <p className="queue-state queue-error">{error}</p>
  }

  return <p className="queue-state review-success">Audit data export downloaded.</p>
}

function AuditEventCard({ event }: { event: AuditEvent }) {
  return (
    <article className="audit-event-card">
      <div>
        <strong>{event.action}</strong>
        <span>{formatAuditEventTarget(event)}</span>
      </div>
      <div>
        <span>{formatAuditActor(event)}</span>
        <small>{formatRelativeTime(event.occurred_at)}</small>
      </div>
      <pre className="json-preview compact-json">
        {JSON.stringify(event.metadata, null, 2)}
      </pre>
    </article>
  )
}

function PolicyApprovalPanel({
  canArchiveSelectedVersion,
  canPublishSelectedVersion,
  canRejectSelectedVersion,
  canUnarchiveSelectedVersion,
  isVersionSaving,
  onArchivePolicyVersion,
  onPolicyVersionFormChange,
  onPublishPolicyVersion,
  onRefresh,
  onRejectPolicyVersion,
  onUnarchivePolicyVersion,
  policies,
  policyVersionForm,
  policyVersions,
  rules,
  selectedPolicy,
  selectedVersion,
  versionMutationMessage,
  versionMutationStatus,
  versionOptions,
  versionValidationIssues,
}: {
  canArchiveSelectedVersion: boolean
  canPublishSelectedVersion: boolean
  canRejectSelectedVersion: boolean
  canUnarchiveSelectedVersion: boolean
  isVersionSaving: boolean
  onArchivePolicyVersion: () => void
  onPolicyVersionFormChange: <K extends keyof PolicyVersionLifecycleForm>(
    field: K,
    value: PolicyVersionLifecycleForm[K],
  ) => void
  onPublishPolicyVersion: () => void
  onRefresh: () => void
  onRejectPolicyVersion: () => void
  onUnarchivePolicyVersion: () => void
  policies: Policy[]
  policyVersionForm: PolicyVersionLifecycleForm
  policyVersions: PolicyVersion[]
  rules: Rule[]
  selectedPolicy: Policy | null | undefined
  selectedVersion: PolicyVersion | undefined
  versionMutationMessage: string
  versionMutationStatus: PolicyMutationStatus
  versionOptions: Array<{ id: string; label: string; status: string }>
  versionValidationIssues: FieldValidationIssue[]
}) {
  const reviewVersions = policyVersions.filter((version) => version.status === 'IN_REVIEW')
  const isArchivedSelectedVersion = selectedVersion?.status === 'ARCHIVED'

  return (
    <article className="panel policy-workbench-card">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Policy approval</p>
          <h2>Submitted policy versions</h2>
          <p>Review submitted changes and rules, then publish, reject, archive or restore a version.</p>
        </div>
        <button className="ghost-button" onClick={onRefresh} type="button">
          Refresh
        </button>
      </div>

      <div className="workbench-summary">
        <span>{reviewVersions.length} awaiting approval</span>
        <span>{policies.length} policies visible</span>
        <span>{policyVersions.length} versions visible</span>
      </div>

      <section className="approval-grid" aria-label="Policy approval workflow">
        <form className="workbench-form" onSubmit={(event) => event.preventDefault()}>
          <ValidationSummary issues={versionValidationIssues} />
          <div className="panel-heading compact-heading">
            <div>
              <p className="eyebrow">Approval queue</p>
              <h3>Version awaiting publication</h3>
            </div>
          </div>
          <label className={getValidationFieldClass(versionValidationIssues, 'lifecycle_version_id')} htmlFor="approval-version-id">
            <span>Submitted version</span>
            <select
              id="approval-version-id"
              onChange={(event) =>
                onPolicyVersionFormChange('lifecycle_version_id', event.target.value)
              }
              value={policyVersionForm.lifecycle_version_id}
            >
              <option value="">Select version</option>
              {versionOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <FieldValidationMessage field="lifecycle_version_id" issues={versionValidationIssues} />
          </label>

          {isArchivedSelectedVersion ? (
            <label className={getValidationFieldClass(versionValidationIssues, 'unarchive_comment')} htmlFor="approval-unarchive-comment">
              <span>Unarchive comment</span>
              <input
                id="approval-unarchive-comment"
                onChange={(event) =>
                  onPolicyVersionFormChange('unarchive_comment', event.target.value)
                }
                placeholder="Explain why this archived version should return to review"
                value={policyVersionForm.unarchive_comment}
              />
              <FieldValidationMessage field="unarchive_comment" issues={versionValidationIssues} />
            </label>
          ) : (
            <label className="form-field" htmlFor="approval-reject-reason">
              <span>Reject reason</span>
              <input
                id="approval-reject-reason"
                onChange={(event) =>
                  onPolicyVersionFormChange('reject_reason', event.target.value)
                }
                placeholder="Explain why publication is rejected"
                value={policyVersionForm.reject_reason}
              />
            </label>
          )}

          <div className="form-actions compact-actions">
            <button
              className="primary-button"
              disabled={!canPublishSelectedVersion}
              onClick={onPublishPolicyVersion}
              type="button"
            >
              {isVersionSaving ? 'Working...' : 'Publish approved version'}
            </button>
            <button
              className="ghost-button danger-action"
              disabled={!canRejectSelectedVersion}
              onClick={onRejectPolicyVersion}
              type="button"
            >
              Reject version
            </button>
            <button
              className="ghost-button danger-action"
              disabled={!canArchiveSelectedVersion}
              onClick={onArchivePolicyVersion}
              type="button"
            >
              Archive selected version
            </button>
            <button
              className="ghost-button"
              disabled={!canUnarchiveSelectedVersion}
              onClick={onUnarchivePolicyVersion}
              type="button"
            >
              Unarchive selected version
            </button>
          </div>
          <MutationMessage message={versionMutationMessage} status={versionMutationStatus} />
        </form>

        <section className="approval-detail-card" aria-label="Policy change review">
          <p className="eyebrow">Change review</p>
          {selectedVersion ? (
            <>
              <h3>
                {selectedVersion.policy_name} v{selectedVersion.version_number}
              </h3>
              <div className="detail-meta-grid">
                <span>Status: {selectedVersion.status}</span>
                <span>Domain: {selectedVersion.policy_domain}</span>
                <span>Rules: {selectedVersion.rules_count}</span>
                <span>Updated: {formatRelativeTime(selectedVersion.updated_at)}</span>
              </div>
              <p>{selectedVersion.change_summary || 'No change summary provided.'}</p>
              {selectedPolicy ? (
                <p>
                  Owner {formatUserName(selectedPolicy.owner)} · policy status {selectedPolicy.status}
                </p>
              ) : null}
            </>
          ) : (
            <p>Select a policy version to review its changes and rules.</p>
          )}
        </section>
      </section>

      <section className="detail-section" aria-label="Rules in selected policy version">
        <h3>Rules in selected version</h3>
        <div className="rule-definition-list">
          {rules.length > 0 ? (
            rules.map((rule) => (
              <article className="rule-definition-card" key={rule.id}>
                <div>
                  <strong>{rule.name}</strong>
                  <small>
                    {rule.policy_version.policy_name} v{rule.policy_version.version_number} ·{' '}
                    {rule.severity}
                  </small>
                </div>
                <p>{rule.reason || rule.description}</p>
                <span>{formatRuleConditionSummary(rule.condition)}</span>
              </article>
            ))
          ) : (
            <p className="queue-state">No rules loaded for the selected version.</p>
          )}
        </div>
      </section>
    </article>
  )
}

function PolicyWorkbenchPanel({
  canApprove,
  canManage,
  canView,
  errorMessage,
  onArchivePolicy,
  onArchivePolicyVersion,
  onClearPolicyEditor,
  onClearRuleEditor,
  onCreatePolicyVersion,
  onDeleteRule,
  onExportRules,
  onImportRules,
  onLoadPolicy,
  onLoadRule,
  onPolicyEditorChange,
  onPolicyVersionFormChange,
  onPublishPolicyVersion,
  onRejectPolicyVersion,
  onRefresh,
  onRuleEditorChange,
  onRuleImportFormChange,
  onSavePolicy,
  onSaveRule,
  onSubmitPolicyVersionForReview,
  onUnarchivePolicyVersion,
  policies,
  policyEditorForm,
  policyMutationMessage,
  policyMutationStatus,
  policyValidationIssues,
  policyVersionForm,
  policyVersions,
  ruleEditorForm,
  ruleImportForm,
  ruleImportValidationIssues,
  ruleMutationMessage,
  ruleMutationStatus,
  ruleValidationIssues,
  ruleTransferMessage,
  ruleTransferStatus,
  rules,
  status,
  versionMutationMessage,
  versionMutationStatus,
  versionValidationIssues,
}: {
  canApprove: boolean
  canManage: boolean
  canView: boolean
  errorMessage: string
  onArchivePolicy: () => void
  onArchivePolicyVersion: () => void
  onClearPolicyEditor: () => void
  onClearRuleEditor: () => void
  onCreatePolicyVersion: (event: FormEvent<HTMLFormElement>) => void
  onDeleteRule: () => void
  onExportRules: () => void
  onImportRules: () => void
  onLoadPolicy: (policy: Policy) => void
  onLoadRule: (rule: Rule) => void
  onPolicyEditorChange: <K extends keyof PolicyEditorForm>(
    field: K,
    value: PolicyEditorForm[K],
  ) => void
  onPolicyVersionFormChange: <K extends keyof PolicyVersionLifecycleForm>(
    field: K,
    value: PolicyVersionLifecycleForm[K],
  ) => void
  onPublishPolicyVersion: () => void
  onRejectPolicyVersion: () => void
  onRefresh: () => void
  onRuleEditorChange: <K extends keyof RuleEditorForm>(
    field: K,
    value: RuleEditorForm[K],
  ) => void
  onRuleImportFormChange: <K extends keyof RuleImportForm>(
    field: K,
    value: RuleImportForm[K],
  ) => void
  onSavePolicy: (event: FormEvent<HTMLFormElement>) => void
  onSaveRule: (event: FormEvent<HTMLFormElement>) => void
  onSubmitPolicyVersionForReview: () => void
  onUnarchivePolicyVersion: () => void
  policies: Policy[]
  policyEditorForm: PolicyEditorForm
  policyMutationMessage: string
  policyMutationStatus: PolicyMutationStatus
  policyValidationIssues: FieldValidationIssue[]
  policyVersionForm: PolicyVersionLifecycleForm
  policyVersions: PolicyVersion[]
  ruleEditorForm: RuleEditorForm
  ruleImportForm: RuleImportForm
  ruleImportValidationIssues: FieldValidationIssue[]
  ruleMutationMessage: string
  ruleMutationStatus: PolicyMutationStatus
  ruleValidationIssues: FieldValidationIssue[]
  ruleTransferMessage: string
  ruleTransferStatus: RuleTransferStatus
  rules: Rule[]
  status: PolicyWorkbenchStatus
  versionMutationMessage: string
  versionMutationStatus: PolicyMutationStatus
  versionValidationIssues: FieldValidationIssue[]
}) {
  const [expandedPolicyId, setExpandedPolicyId] = useState<string | null>(null)
  const versionOptions = getPolicyVersionOptions(policies, policyVersions, rules)
  const draftVersionOptions = getDraftPolicyVersionOptions(policyVersions)
  const isPolicySaving = policyMutationStatus === 'submitting'
  const isVersionSaving = versionMutationStatus === 'submitting'
  const isRuleSaving = ruleMutationStatus === 'submitting'
  const selectedLifecycleVersion = policyVersions.find(
    (version) => String(version.id) === policyVersionForm.lifecycle_version_id,
  )
  const selectedRuleEditorVersionId = draftVersionOptions.some(
    (option) => option.id === ruleEditorForm.policy_version_id,
  )
    ? ruleEditorForm.policy_version_id
    : ''
  const canSubmitSelectedVersion = Boolean(
    canManage && !isVersionSaving && selectedLifecycleVersion?.status === 'DRAFT',
  )
  const canPublishSelectedVersion = Boolean(
    canApprove && !isVersionSaving && selectedLifecycleVersion?.status === 'IN_REVIEW',
  )
  const canRejectSelectedVersion = Boolean(
    canApprove && !isVersionSaving && selectedLifecycleVersion?.status === 'IN_REVIEW',
  )
  const canArchiveSelectedVersion = Boolean(
    canApprove &&
      !isVersionSaving &&
      selectedLifecycleVersion &&
      selectedLifecycleVersion.status !== 'ARCHIVED',
  )
  const canUnarchiveSelectedVersion = Boolean(
    canApprove &&
      !isVersionSaving &&
      selectedLifecycleVersion?.status === 'ARCHIVED' &&
      policyVersionForm.unarchive_comment.trim(),
  )
  const canSaveRule = canManage && !isRuleSaving && Boolean(selectedRuleEditorVersionId)
  const selectedPolicy = selectedLifecycleVersion
    ? policies.find((policy) => String(policy.id) === String(selectedLifecycleVersion.policy))
    : null
  const selectedVersionRules = selectedLifecycleVersion
    ? rules.filter((rule) => String(rule.policy_version.id) === selectedLifecycleVersion.id)
    : []

  if (!canView) {
    return (
      <article className="panel policy-workbench-card">
        <p className="eyebrow">Policy workbench</p>
        <h2>Policies and rules</h2>
        <p>Sign in as Admin, Policy Owner or Policy Approver to load policies.</p>
      </article>
    )
  }

  if (status === 'idle' || status === 'loading') {
    return (
      <article className="panel policy-workbench-card">
        <p className="eyebrow">Policy workbench</p>
        <h2>Loading policies and rules</h2>
        <p>Reading GET /api/policies/ and GET /api/rules/.</p>
      </article>
    )
  }

  if (status === 'error') {
    return (
      <article className="panel policy-workbench-card">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Policy workbench</p>
            <h2>Policies unavailable</h2>
          </div>
          <button className="ghost-button" onClick={onRefresh} type="button">
            Retry
          </button>
        </div>
        <p className="queue-state queue-error">{errorMessage}</p>
      </article>
    )
  }

  if (canApprove && !canManage) {
    return (
      <PolicyApprovalPanel
        canArchiveSelectedVersion={canArchiveSelectedVersion}
        canPublishSelectedVersion={canPublishSelectedVersion}
        canRejectSelectedVersion={canRejectSelectedVersion}
        canUnarchiveSelectedVersion={canUnarchiveSelectedVersion}
        isVersionSaving={isVersionSaving}
        onArchivePolicyVersion={onArchivePolicyVersion}
        onPolicyVersionFormChange={onPolicyVersionFormChange}
        onPublishPolicyVersion={onPublishPolicyVersion}
        onRefresh={onRefresh}
        onRejectPolicyVersion={onRejectPolicyVersion}
        onUnarchivePolicyVersion={onUnarchivePolicyVersion}
        policies={policies}
        policyVersionForm={policyVersionForm}
        policyVersions={policyVersions}
        rules={selectedVersionRules}
        selectedPolicy={selectedPolicy}
        selectedVersion={selectedLifecycleVersion}
        versionMutationMessage={versionMutationMessage}
        versionMutationStatus={versionMutationStatus}
        versionOptions={versionOptions}
        versionValidationIssues={versionValidationIssues}
      />
    )
  }

  return (
    <article className="panel policy-workbench-card">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Policy workbench</p>
          <h2>Policies and rules</h2>
        </div>
        <button className="ghost-button" onClick={onRefresh} type="button">
          Refresh
        </button>
      </div>

      <div className="workbench-summary">
        <span>{policies.length} policies</span>
        <span>{rules.length} rules</span>
        <span>{versionOptions.length} versions</span>
      </div>

      <DomainDictionaryPanel />

      {!canManage && !canApprove ? (
        <p className="queue-state">
          Read-only mode. Sign in as Policy Owner, Policy Approver or Admin to change policy
          lifecycle state.
        </p>
      ) : null}

      <section className="detail-section" aria-label="Policy lifecycle controls">
        <h3>Policy lifecycle</h3>
        <div className="policy-lifecycle-grid">
          <form className="workbench-form" onSubmit={onSavePolicy}>
            <ValidationSummary issues={policyValidationIssues} />
            <div className="panel-heading compact-heading">
              <div>
                <p className="eyebrow">Policy CRUD</p>
                <h4>{policyEditorForm.selected_policy_id ? 'Edit policy' : 'Create policy'}</h4>
              </div>
              <button
                className="ghost-button"
                disabled={isPolicySaving}
                onClick={onClearPolicyEditor}
                type="button"
              >
                New draft
              </button>
            </div>
            <label className="form-field" htmlFor="policy-editor-selected">
              <span>Edit existing policy</span>
              <select
                id="policy-editor-selected"
                onChange={(event) => {
                  const policy = policies.find(
                    (item) => String(item.id) === event.target.value,
                  )
                  if (policy) {
                    onLoadPolicy(policy)
                  } else {
                    onClearPolicyEditor()
                  }
                }}
                value={policyEditorForm.selected_policy_id}
              >
                <option value="">New policy draft</option>
                {policies.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.name} ({policy.status})
                  </option>
                ))}
              </select>
            </label>
            <label className={getValidationFieldClass(policyValidationIssues, 'name')} htmlFor="policy-editor-name">
              <span>Policy name</span>
              <input
                disabled={!canManage}
                id="policy-editor-name"
                onChange={(event) => onPolicyEditorChange('name', event.target.value)}
                value={policyEditorForm.name}
              />
              <FieldValidationMessage field="name" issues={policyValidationIssues} />
            </label>
            <label className="form-field" htmlFor="policy-editor-domain">
              <span>Domain</span>
              <select
                disabled={!canManage}
                id="policy-editor-domain"
                onChange={(event) =>
                  onPolicyEditorChange('domain', event.target.value as PolicyDomain)
                }
                value={policyEditorForm.domain}
              >
                {policyDomainOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field" htmlFor="policy-editor-description">
              <span>Description</span>
              <textarea
                disabled={!canManage}
                id="policy-editor-description"
                onChange={(event) => onPolicyEditorChange('description', event.target.value)}
                value={policyEditorForm.description}
              />
            </label>
            <div className="form-actions compact-actions">
              <button className="primary-button" disabled={!canManage || isPolicySaving} type="submit">
                {isPolicySaving
                  ? 'Saving...'
                  : policyEditorForm.selected_policy_id
                    ? 'Update policy'
                    : 'Create policy'}
              </button>
              {canApprove ? (
                <button
                  className="ghost-button danger-action"
                  disabled={!policyEditorForm.selected_policy_id || isPolicySaving}
                  onClick={onArchivePolicy}
                  type="button"
                >
                  Archive policy
                </button>
              ) : null}
            </div>
            <MutationMessage message={policyMutationMessage} status={policyMutationStatus} />
          </form>

          <form className="workbench-form" onSubmit={onCreatePolicyVersion}>
            <ValidationSummary issues={versionValidationIssues} />
            <div className="panel-heading compact-heading">
              <div>
                <p className="eyebrow">Version lifecycle</p>
                <h4>Create next draft and submit for publication</h4>
              </div>
            </div>
            <p>
              New policies already include v1 as a draft. Use this control only when you need a
              later version, such as v2, cloned from the current version if selected.
            </p>
            <label className={getValidationFieldClass(versionValidationIssues, 'policy_id')} htmlFor="version-policy-id">
              <span>Policy for next version</span>
              <select
                disabled={!canManage}
                id="version-policy-id"
                onChange={(event) => onPolicyVersionFormChange('policy_id', event.target.value)}
                value={policyVersionForm.policy_id}
              >
                <option value="">Select policy</option>
                {policies.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.name} ({policy.status})
                  </option>
                ))}
              </select>
              <FieldValidationMessage field="policy_id" issues={versionValidationIssues} />
            </label>
            <label className="form-field" htmlFor="version-change-summary">
              <span>Change summary</span>
              <input
                disabled={!canManage}
                id="version-change-summary"
                onChange={(event) =>
                  onPolicyVersionFormChange('change_summary', event.target.value)
                }
                value={policyVersionForm.change_summary}
              />
            </label>
            <label className="checkbox-field" htmlFor="version-clone-current">
              <input
                checked={policyVersionForm.clone_from_current}
                disabled={!canManage}
                id="version-clone-current"
                onChange={(event) =>
                  onPolicyVersionFormChange('clone_from_current', event.target.checked)
                }
                type="checkbox"
              />
              <span>Clone current rules into the draft</span>
            </label>
            <button
              className="primary-button"
              disabled={!canManage || isVersionSaving || !policyVersionForm.policy_id}
              type="submit"
            >
              {isVersionSaving ? 'Working...' : 'Create next draft version'}
            </button>
            <label className={getValidationFieldClass(versionValidationIssues, 'lifecycle_version_id')} htmlFor="version-lifecycle-id">
              <span>Lifecycle target version</span>
              <select
                id="version-lifecycle-id"
                onChange={(event) =>
                  onPolicyVersionFormChange('lifecycle_version_id', event.target.value)
                }
                value={policyVersionForm.lifecycle_version_id}
              >
                <option value="">Select version</option>
                {versionOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldValidationMessage field="lifecycle_version_id" issues={versionValidationIssues} />
            </label>
            <div className="form-actions compact-actions">
              <button
                className="ghost-button"
                disabled={!canSubmitSelectedVersion}
                onClick={onSubmitPolicyVersionForReview}
                type="button"
              >
                Submit for publication
              </button>
              {canApprove ? (
                <button
                  className="ghost-button"
                  disabled={!canPublishSelectedVersion}
                  onClick={onPublishPolicyVersion}
                  type="button"
                >
                  Publish
                </button>
              ) : null}
              {canApprove ? (
                <button
                  className="ghost-button danger-action"
                  disabled={!canArchiveSelectedVersion}
                  onClick={onArchivePolicyVersion}
                  type="button"
                >
                  Archive version
                </button>
              ) : null}
            </div>
            <MutationMessage message={versionMutationMessage} status={versionMutationStatus} />
          </form>
        </div>
      </section>

      <section className="detail-section" aria-label="Rule import and export controls">
        <h3>Rule import/export</h3>
        <div className="rule-transfer-grid">
          <article className="workbench-form">
            <ValidationSummary issues={ruleImportValidationIssues} />
            <div className="panel-heading compact-heading">
              <div>
                <p className="eyebrow">Export</p>
                <h4>Download rule definitions</h4>
              </div>
              <button
                className="ghost-button"
                disabled={ruleTransferStatus === 'exporting'}
                onClick={onExportRules}
                type="button"
              >
                {ruleTransferStatus === 'exporting' ? 'Exporting...' : 'Export rules'}
              </button>
            </div>
            <p>
              Export all visible rules, or select a draft version below to export that version only.
              The downloaded JSON can be imported into another draft version.
            </p>
          </article>

          <article className="workbench-form">
            <div className="panel-heading compact-heading">
              <div>
                <p className="eyebrow">Import</p>
                <h4>Import rules into a draft version</h4>
              </div>
            </div>
            <label className={getValidationFieldClass(ruleImportValidationIssues, 'policy_version_id')} htmlFor="rule-import-version">
              <span>Target draft policy version</span>
              <select
                disabled={!canManage}
                id="rule-import-version"
                onChange={(event) => onRuleImportFormChange('policy_version_id', event.target.value)}
                value={ruleImportForm.policy_version_id}
              >
                <option value="">Select draft version</option>
                {draftVersionOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldValidationMessage field="policy_version_id" issues={ruleImportValidationIssues} />
            </label>
            <label className="checkbox-field" htmlFor="rule-import-replace">
              <input
                checked={ruleImportForm.replace_existing}
                disabled={!canManage}
                id="rule-import-replace"
                onChange={(event) =>
                  onRuleImportFormChange('replace_existing', event.target.checked)
                }
                type="checkbox"
              />
              <span>Replace existing rules in the target draft</span>
            </label>
            <label className={getValidationFieldClass(ruleImportValidationIssues, 'payload')} htmlFor="rule-import-json">
              <span>Import JSON</span>
              <textarea
                disabled={!canManage}
                id="rule-import-json"
                onChange={(event) => onRuleImportFormChange('payload', event.target.value)}
                value={ruleImportForm.payload}
              />
              <FieldValidationMessage field="payload" issues={ruleImportValidationIssues} />
            </label>
            <button
              className="primary-button"
              disabled={!canManage || ruleTransferStatus === 'importing'}
              onClick={onImportRules}
              type="button"
            >
              {ruleTransferStatus === 'importing' ? 'Importing...' : 'Import rules'}
            </button>
          </article>
        </div>
        <RuleTransferMessage message={ruleTransferMessage} status={ruleTransferStatus} />
      </section>

      <section className="detail-section" aria-label="Rule lifecycle controls">
        <h3>Rule editor</h3>
        <form className="workbench-form rule-editor-form" onSubmit={onSaveRule}>
          <ValidationSummary issues={ruleValidationIssues} />
          <div className="rule-editor-grid">
            <label className="form-field" htmlFor="rule-editor-selected">
              <span>Loaded rule</span>
              <select
                id="rule-editor-selected"
                onChange={(event) => {
                  const rule = rules.find((item) => String(item.id) === event.target.value)
                  if (rule) {
                    onLoadRule(rule)
                  } else {
                    onClearRuleEditor()
                  }
                }}
                value={ruleEditorForm.selected_rule_id}
              >
                <option value="">New rule</option>
                {rules.map((rule) => (
                  <option key={rule.id} value={rule.id}>
                    {rule.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={getValidationFieldClass(ruleValidationIssues, 'policy_version_id')} htmlFor="rule-editor-version">
              <span>Draft policy version</span>
              <select
                disabled={!canManage}
                id="rule-editor-version"
                onChange={(event) =>
                  onRuleEditorChange('policy_version_id', event.target.value)
                }
                value={selectedRuleEditorVersionId}
              >
                <option value="">Select version</option>
                {draftVersionOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldValidationMessage field="policy_version_id" issues={ruleValidationIssues} />
            </label>
            <label className={getValidationFieldClass(ruleValidationIssues, 'name')} htmlFor="rule-editor-name">
              <span>Rule name</span>
              <input
                disabled={!canManage}
                id="rule-editor-name"
                onChange={(event) => onRuleEditorChange('name', event.target.value)}
                value={ruleEditorForm.name}
              />
              <FieldValidationMessage field="name" issues={ruleValidationIssues} />
            </label>
            <label className={getValidationFieldClass(ruleValidationIssues, 'priority')} htmlFor="rule-editor-priority">
              <span>Priority</span>
              <input
                disabled={!canManage}
                id="rule-editor-priority"
                onChange={(event) => onRuleEditorChange('priority', event.target.value)}
                type="number"
                value={ruleEditorForm.priority}
              />
              <FieldValidationMessage field="priority" issues={ruleValidationIssues} />
            </label>
            <label className="form-field" htmlFor="rule-editor-severity">
              <span>Severity</span>
              <select
                disabled={!canManage}
                id="rule-editor-severity"
                onChange={(event) =>
                  onRuleEditorChange('severity', event.target.value as RuleSeverity)
                }
                value={ruleEditorForm.severity}
              >
                {ruleSeverityOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field" htmlFor="rule-editor-joiner">
              <span>Condition joiner</span>
              <select
                disabled={!canManage}
                id="rule-editor-joiner"
                onChange={(event) =>
                  onRuleEditorChange('condition_joiner', event.target.value as ConditionJoiner)
                }
                value={ruleEditorForm.condition_joiner}
              >
                {conditionJoinerOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="checkbox-field" htmlFor="rule-editor-enabled">
              <input
                checked={ruleEditorForm.enabled}
                disabled={!canManage}
                id="rule-editor-enabled"
                onChange={(event) => onRuleEditorChange('enabled', event.target.checked)}
                type="checkbox"
              />
              <span>Rule enabled</span>
            </label>
          </div>
          <label className="form-field" htmlFor="rule-editor-description">
            <span>Description</span>
            <textarea
              disabled={!canManage}
              id="rule-editor-description"
              onChange={(event) => onRuleEditorChange('description', event.target.value)}
              value={ruleEditorForm.description}
            />
          </label>
          <label className={getValidationFieldClass(ruleValidationIssues, 'reason')} htmlFor="rule-editor-reason">
            <span>Reason</span>
            <textarea
              disabled={!canManage}
              id="rule-editor-reason"
              onChange={(event) => onRuleEditorChange('reason', event.target.value)}
              value={ruleEditorForm.reason}
            />
            <FieldValidationMessage field="reason" issues={ruleValidationIssues} />
          </label>
          <div className="rule-json-grid">
            <label className={getValidationFieldClass(ruleValidationIssues, 'condition')} htmlFor="rule-editor-condition">
              <span>Condition JSON</span>
              <textarea
                disabled={!canManage}
                id="rule-editor-condition"
                onChange={(event) => onRuleEditorChange('condition', event.target.value)}
                value={ruleEditorForm.condition}
              />
              <FieldValidationMessage field="condition" issues={ruleValidationIssues} />
            </label>
            <label className={getValidationFieldClass(ruleValidationIssues, 'effect')} htmlFor="rule-editor-effect">
              <span>Effect JSON</span>
              <textarea
                disabled={!canManage}
                id="rule-editor-effect"
                onChange={(event) => onRuleEditorChange('effect', event.target.value)}
                value={ruleEditorForm.effect}
              />
              <FieldValidationMessage field="effect" issues={ruleValidationIssues} />
            </label>
          </div>
          <div className="form-actions compact-actions">
            <button className="primary-button" disabled={!canSaveRule} type="submit">
              {isRuleSaving
                ? 'Saving...'
                : ruleEditorForm.selected_rule_id
                  ? 'Update rule'
                  : 'Create rule'}
            </button>
            <button
              className="ghost-button"
              disabled={isRuleSaving}
              onClick={onClearRuleEditor}
              type="button"
            >
              Clear editor
            </button>
            <button
              className="ghost-button danger-action"
              disabled={!canManage || !ruleEditorForm.selected_rule_id || isRuleSaving}
              onClick={onDeleteRule}
              type="button"
            >
              Delete rule
            </button>
          </div>
          <MutationMessage message={ruleMutationMessage} status={ruleMutationStatus} />
        </form>
      </section>

      <section className="detail-section" aria-label="Policies from API">
        <h3>Published and draft versions</h3>
        <div className="policy-list">
          {policies.length > 0 ? (
            policies.map((policy) => {
              const policyId = String(policy.id)
              const isExpanded = expandedPolicyId === policyId
              const policyRules = getRulesForPolicy(policy, policyVersions, rules)

              return (
                <div className={`policy-row ${isExpanded ? 'expanded' : ''}`} key={policy.id}>
                  <button
                    aria-label={
                      isExpanded ? `Hide rules for ${policy.name}` : `Show rules for ${policy.name}`
                    }
                    aria-expanded={isExpanded}
                    className="policy-row-main"
                    onClick={() => setExpandedPolicyId(isExpanded ? null : policyId)}
                    type="button"
                  >
                    <div>
                      <strong>{policy.name}</strong>
                      <span>{policy.domain} · owner {formatUserName(policy.owner)}</span>
                      <small>
                        ID {policy.id} · current {formatPolicyVersionLabel(policy.current_version)} ·{' '}
                        updated {formatRelativeTime(policy.updated_at)}
                      </small>
                    </div>
                    <small>{policy.status}</small>
                    <b>{policy.rules_count} rules</b>
                    <span className="policy-row-toggle">
                      {isExpanded ? 'Hide rules' : 'Show rules'}
                    </span>
                  </button>
                  <button className="link-button" onClick={() => onLoadPolicy(policy)} type="button">
                    Load
                  </button>
                  {isExpanded ? (
                    <div className="policy-row-rules">
                      {policyRules.length > 0 ? (
                        policyRules.map((rule) => (
                          <article className="rule-definition-card" key={rule.id}>
                            <div>
                              <strong>{rule.name}</strong>
                              <small>
                                {rule.policy_version.policy_name} v{rule.policy_version.version_number}{' '}
                                · {rule.severity}
                              </small>
                            </div>
                            <p>{rule.reason || rule.description}</p>
                            <span>{formatRuleConditionSummary(rule.condition)}</span>
                            <button
                              aria-label={`Load rule ${rule.name}`}
                              className="link-button"
                              onClick={() => onLoadRule(rule)}
                              type="button"
                            >
                              Load rule
                            </button>
                          </article>
                        ))
                      ) : (
                        <p className="queue-state">No rules defined for this policy yet.</p>
                      )}
                    </div>
                  ) : null}
                </div>
              )
            })
          ) : (
            <p className="queue-state">No policies returned by the API.</p>
          )}
        </div>
      </section>

    </article>
  )
}

function AdminWorkspacePanel({
  adminMutationMessage,
  adminMutationStatus,
  adminUserValidationIssues,
  configurationForm,
  configurationValidationIssues,
  configurations,
  dictionaryEntries,
  dictionaryForm,
  dictionaryValidationIssues,
  errorMessage,
  onClearConfigurationForm,
  onClearDictionaryForm,
  onClearUserForm,
  onConfigurationFormChange,
  onDictionaryFormChange,
  onRefresh,
  onSaveConfiguration,
  onSaveDictionary,
  onSaveUser,
  onSelectConfiguration,
  onSelectDictionary,
  onSelectUser,
  onToggleUserRole,
  onUserFormChange,
  status,
  userForm,
  users,
}: {
  adminMutationMessage: string
  adminMutationStatus: AdminMutationStatus
  adminUserValidationIssues: FieldValidationIssue[]
  configurationForm: SystemConfigurationForm
  configurationValidationIssues: FieldValidationIssue[]
  configurations: SystemConfiguration[]
  dictionaryEntries: DomainDictionaryEntry[]
  dictionaryForm: DomainDictionaryForm
  dictionaryValidationIssues: FieldValidationIssue[]
  errorMessage: string
  onClearConfigurationForm: () => void
  onClearDictionaryForm: () => void
  onClearUserForm: () => void
  onConfigurationFormChange: <K extends keyof SystemConfigurationForm>(
    field: K,
    value: SystemConfigurationForm[K],
  ) => void
  onDictionaryFormChange: <K extends keyof DomainDictionaryForm>(
    field: K,
    value: DomainDictionaryForm[K],
  ) => void
  onRefresh: () => void
  onSaveConfiguration: (event: FormEvent<HTMLFormElement>) => void
  onSaveDictionary: (event: FormEvent<HTMLFormElement>) => void
  onSaveUser: (event: FormEvent<HTMLFormElement>) => void
  onSelectConfiguration: (configuration: SystemConfiguration) => void
  onSelectDictionary: (entry: DomainDictionaryEntry) => void
  onSelectUser: (user: AdminUser) => void
  onToggleUserRole: (roleCode: RoleCode) => void
  onUserFormChange: <K extends keyof AdminUserForm>(field: K, value: AdminUserForm[K]) => void
  status: AdminLoadStatus
  userForm: AdminUserForm
  users: AdminUser[]
}) {
  const isSaving = adminMutationStatus === 'submitting'

  if (status === 'idle' || status === 'loading') {
    return (
      <article className="panel admin-workspace-card">
        <p className="eyebrow">Admin workspace</p>
        <h2>Loading administration data</h2>
        <p>Reading admin-only users, dictionaries and system configuration endpoints.</p>
      </article>
    )
  }

  if (status === 'error') {
    return (
      <article className="panel admin-workspace-card">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Admin workspace</p>
            <h2>Administration unavailable</h2>
          </div>
          <button className="ghost-button" onClick={onRefresh} type="button">
            Retry
          </button>
        </div>
        <p className="queue-state queue-error">{errorMessage}</p>
      </article>
    )
  }

  return (
    <article className="panel admin-workspace-card">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Admin workspace</p>
          <h2>Users, dictionaries and configuration</h2>
        </div>
        <button className="ghost-button" onClick={onRefresh} type="button">
          Refresh
        </button>
      </div>

      <div className="workbench-summary">
        <span>{users.length} users</span>
        <span>{dictionaryEntries.length} dictionary entries</span>
        <span>{configurations.length} config keys</span>
      </div>

      <div className="admin-grid">
        <form className="workbench-form" onSubmit={onSaveUser}>
          <ValidationSummary issues={adminUserValidationIssues} />
          <div className="panel-heading compact-heading">
            <div>
              <p className="eyebrow">User management</p>
              <h3>{userForm.selected_user_id ? 'Edit user' : 'Create user'}</h3>
            </div>
            <button className="ghost-button" onClick={onClearUserForm} type="button">
              New user
            </button>
          </div>
          <label className="form-field" htmlFor="admin-user-selected">
            <span>Existing user</span>
            <select
              id="admin-user-selected"
              onChange={(event) => {
                const user = users.find((item) => item.id === event.target.value)
                if (user) {
                  onSelectUser(user)
                } else {
                  onClearUserForm()
                }
              }}
              value={userForm.selected_user_id}
            >
              <option value="">New user</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.username} ({user.role_codes.join(', ') || 'no roles'})
                </option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label className={getValidationFieldClass(adminUserValidationIssues, 'username')} htmlFor="admin-user-username">
              <span>Username</span>
              <input
                id="admin-user-username"
                onChange={(event) => onUserFormChange('username', event.target.value)}
                value={userForm.username}
              />
              <FieldValidationMessage field="username" issues={adminUserValidationIssues} />
            </label>
            <label className={getValidationFieldClass(adminUserValidationIssues, 'email')} htmlFor="admin-user-email">
              <span>Email</span>
              <input
                id="admin-user-email"
                onChange={(event) => onUserFormChange('email', event.target.value)}
                type="email"
                value={userForm.email}
              />
              <FieldValidationMessage field="email" issues={adminUserValidationIssues} />
            </label>
            <label className="form-field" htmlFor="admin-user-first-name">
              <span>First name</span>
              <input
                id="admin-user-first-name"
                onChange={(event) => onUserFormChange('first_name', event.target.value)}
                value={userForm.first_name}
              />
            </label>
            <label className="form-field" htmlFor="admin-user-last-name">
              <span>Last name</span>
              <input
                id="admin-user-last-name"
                onChange={(event) => onUserFormChange('last_name', event.target.value)}
                value={userForm.last_name}
              />
            </label>
          </div>
          <label className={getValidationFieldClass(adminUserValidationIssues, 'password')} htmlFor="admin-user-password">
            <span>{userForm.selected_user_id ? 'New password (optional)' : 'Password'}</span>
            <input
              id="admin-user-password"
              onChange={(event) => onUserFormChange('password', event.target.value)}
              type="password"
              value={userForm.password}
            />
            <FieldValidationMessage field="password" issues={adminUserValidationIssues} />
          </label>
          <div className="checkbox-grid" aria-label="User roles">
            {roleCodeOptions.map((roleOption) => (
              <label className="checkbox-field" htmlFor={`admin-user-role-${roleOption.value}`} key={roleOption.value}>
                <input
                  checked={userForm.role_codes.includes(roleOption.value)}
                  id={`admin-user-role-${roleOption.value}`}
                  onChange={() => onToggleUserRole(roleOption.value)}
                  type="checkbox"
                />
                <span>{roleOption.label}</span>
              </label>
            ))}
          </div>
          <div className="checkbox-grid compact-checkbox-grid">
            <label className="checkbox-field" htmlFor="admin-user-active">
              <input
                checked={userForm.is_active}
                id="admin-user-active"
                onChange={(event) => onUserFormChange('is_active', event.target.checked)}
                type="checkbox"
              />
              <span>Active account</span>
            </label>
            <label className="checkbox-field" htmlFor="admin-user-staff">
              <input
                checked={userForm.is_staff}
                id="admin-user-staff"
                onChange={(event) => onUserFormChange('is_staff', event.target.checked)}
                type="checkbox"
              />
              <span>Django staff</span>
            </label>
          </div>
          <button className="primary-button" disabled={isSaving} type="submit">
            {isSaving ? 'Saving...' : 'Save user'}
          </button>
        </form>

        <form className="workbench-form" onSubmit={onSaveDictionary}>
          <ValidationSummary issues={dictionaryValidationIssues} />
          <div className="panel-heading compact-heading">
            <div>
              <p className="eyebrow">Domain dictionaries</p>
              <h3>{dictionaryForm.selected_entry_id ? 'Edit dictionary entry' : 'Create entry'}</h3>
            </div>
            <button className="ghost-button" onClick={onClearDictionaryForm} type="button">
              New entry
            </button>
          </div>
          <label className="form-field" htmlFor="admin-dictionary-selected">
            <span>Existing entry</span>
            <select
              id="admin-dictionary-selected"
              onChange={(event) => {
                const entry = dictionaryEntries.find((item) => item.id === event.target.value)
                if (entry) {
                  onSelectDictionary(entry)
                } else {
                  onClearDictionaryForm()
                }
              }}
              value={dictionaryForm.selected_entry_id}
            >
              <option value="">New entry</option>
              {dictionaryEntries.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.dictionary}: {entry.code}
                </option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label className={getValidationFieldClass(dictionaryValidationIssues, 'dictionary')} htmlFor="admin-dictionary-name">
              <span>Dictionary</span>
              <select
                id="admin-dictionary-name"
                onChange={(event) =>
                  onDictionaryFormChange('dictionary', event.target.value as DomainDictionaryCode)
                }
                value={dictionaryForm.dictionary}
              >
                {domainDictionaryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldValidationMessage field="dictionary" issues={dictionaryValidationIssues} />
            </label>
            <label className={getValidationFieldClass(dictionaryValidationIssues, 'sort_order')} htmlFor="admin-dictionary-order">
              <span>Sort order</span>
              <input
                id="admin-dictionary-order"
                onChange={(event) => onDictionaryFormChange('sort_order', event.target.value)}
                type="number"
                value={dictionaryForm.sort_order}
              />
              <FieldValidationMessage field="sort_order" issues={dictionaryValidationIssues} />
            </label>
          </div>
          <label className={getValidationFieldClass(dictionaryValidationIssues, 'code')} htmlFor="admin-dictionary-code">
            <span>Code</span>
            <input
              id="admin-dictionary-code"
              onChange={(event) => onDictionaryFormChange('code', event.target.value)}
              value={dictionaryForm.code}
            />
            <FieldValidationMessage field="code" issues={dictionaryValidationIssues} />
          </label>
          <label className={getValidationFieldClass(dictionaryValidationIssues, 'label')} htmlFor="admin-dictionary-label">
            <span>Label</span>
            <input
              id="admin-dictionary-label"
              onChange={(event) => onDictionaryFormChange('label', event.target.value)}
              value={dictionaryForm.label}
            />
            <FieldValidationMessage field="label" issues={dictionaryValidationIssues} />
          </label>
          <label className={getValidationFieldClass(dictionaryValidationIssues, 'description')} htmlFor="admin-dictionary-description">
            <span>Description</span>
            <textarea
              id="admin-dictionary-description"
              onChange={(event) => onDictionaryFormChange('description', event.target.value)}
              value={dictionaryForm.description}
            />
            <FieldValidationMessage field="description" issues={dictionaryValidationIssues} />
          </label>
          <label className="checkbox-field" htmlFor="admin-dictionary-active">
            <input
              checked={dictionaryForm.is_active}
              id="admin-dictionary-active"
              onChange={(event) => onDictionaryFormChange('is_active', event.target.checked)}
              type="checkbox"
            />
            <span>Active dictionary value</span>
          </label>
          <button className="primary-button" disabled={isSaving} type="submit">
            {isSaving ? 'Saving...' : 'Save dictionary entry'}
          </button>
        </form>

        <form className="workbench-form" onSubmit={onSaveConfiguration}>
          <ValidationSummary issues={configurationValidationIssues} />
          <div className="panel-heading compact-heading">
            <div>
              <p className="eyebrow">System configuration</p>
              <h3>{configurationForm.selected_configuration_id ? 'Edit configuration' : 'Create config'}</h3>
            </div>
            <button className="ghost-button" onClick={onClearConfigurationForm} type="button">
              New config
            </button>
          </div>
          <label className="form-field" htmlFor="admin-config-selected">
            <span>Existing configuration</span>
            <select
              id="admin-config-selected"
              onChange={(event) => {
                const configuration = configurations.find((item) => item.id === event.target.value)
                if (configuration) {
                  onSelectConfiguration(configuration)
                } else {
                  onClearConfigurationForm()
                }
              }}
              value={configurationForm.selected_configuration_id}
            >
              <option value="">New configuration</option>
              {configurations.map((configuration) => (
                <option key={configuration.id} value={configuration.id}>
                  {configuration.key}
                </option>
              ))}
            </select>
          </label>
          <label className={getValidationFieldClass(configurationValidationIssues, 'key')} htmlFor="admin-config-key">
            <span>Key</span>
            <input
              id="admin-config-key"
              onChange={(event) => onConfigurationFormChange('key', event.target.value)}
              value={configurationForm.key}
            />
            <FieldValidationMessage field="key" issues={configurationValidationIssues} />
          </label>
          <label className={getValidationFieldClass(configurationValidationIssues, 'value')} htmlFor="admin-config-value">
            <span>Value JSON</span>
            <textarea
              id="admin-config-value"
              onChange={(event) => onConfigurationFormChange('value', event.target.value)}
              value={configurationForm.value}
            />
            <FieldValidationMessage field="value" issues={configurationValidationIssues} />
          </label>
          <label className={getValidationFieldClass(configurationValidationIssues, 'description')} htmlFor="admin-config-description">
            <span>Description</span>
            <textarea
              id="admin-config-description"
              onChange={(event) => onConfigurationFormChange('description', event.target.value)}
              value={configurationForm.description}
            />
            <FieldValidationMessage field="description" issues={configurationValidationIssues} />
          </label>
          <label className="checkbox-field" htmlFor="admin-config-public">
            <input
              checked={configurationForm.is_public}
              id="admin-config-public"
              onChange={(event) => onConfigurationFormChange('is_public', event.target.checked)}
              type="checkbox"
            />
            <span>Public configuration value</span>
          </label>
          <button className="primary-button" disabled={isSaving} type="submit">
            {isSaving ? 'Saving...' : 'Save configuration'}
          </button>
        </form>
      </div>

      <AdminMutationMessage message={adminMutationMessage} status={adminMutationStatus} />
    </article>
  )
}

function AdminMutationMessage({
  message,
  status,
}: {
  message: string
  status: AdminMutationStatus
}) {
  if (!message) {
    return null
  }

  return (
    <p className={`queue-state ${status === 'error' ? 'queue-error' : 'review-success'}`} role="status">
      {message}
    </p>
  )
}

function RuleTestingPanel({
  canView,
  errorMessage,
  onRuleTestInputChange,
  onRunRuleTest,
  onSelectedVersionChange,
  policies,
  policyVersions,
  ruleTestError,
  ruleTestInput,
  ruleTestResult,
  ruleTestStatus,
  rules,
  selectedVersionId,
  status,
}: {
  canView: boolean
  errorMessage: string
  onRuleTestInputChange: (value: string) => void
  onRunRuleTest: (event: FormEvent<HTMLFormElement>) => void
  onSelectedVersionChange: (value: string) => void
  policies: Policy[]
  policyVersions: PolicyVersion[]
  ruleTestError: string
  ruleTestInput: string
  ruleTestResult: RuleTestResult | null
  ruleTestStatus: RuleTestStatus
  rules: Rule[]
  selectedVersionId: string
  status: PolicyWorkbenchStatus
}) {
  const versionOptions = getPolicyVersionOptions(policies, policyVersions, rules)

  if (!canView) {
    return (
      <article className="panel rule-testing-card">
        <p className="eyebrow">Rule playground</p>
        <h2>Test input facts</h2>
        <p>Sign in as Admin or Policy Owner to run rule tests.</p>
      </article>
    )
  }

  if (status === 'idle' || status === 'loading') {
    return (
      <article className="panel rule-testing-card">
        <p className="eyebrow">Rule playground</p>
        <h2>Loading rule scope</h2>
        <p>Reading policy versions and enabled rules before running test evaluations.</p>
      </article>
    )
  }

  if (status === 'error') {
    return (
      <article className="panel rule-testing-card">
        <p className="eyebrow">Rule playground</p>
        <h2>Rule testing unavailable</h2>
        <p className="queue-state queue-error">{errorMessage}</p>
      </article>
    )
  }

  return (
    <article className="panel rule-testing-card">
      <form className="rule-test-form" onSubmit={onRunRuleTest}>
        <div className="panel-heading compact-heading">
          <div>
            <p className="eyebrow">Rule playground</p>
            <h3>Test input facts</h3>
          </div>
          <button className="primary-button" disabled={ruleTestStatus === 'running'} type="submit">
            {ruleTestStatus === 'running' ? 'Testing...' : 'Run rules'}
          </button>
        </div>

        <label className="form-field" htmlFor="rule-test-version">
          <span>Policy version scope</span>
          <select
            id="rule-test-version"
            onChange={(event) => onSelectedVersionChange(event.target.value)}
            value={selectedVersionId}
          >
            <option value="">All visible enabled rules</option>
            {versionOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="form-field" htmlFor="rule-test-input">
          <span>Input JSON</span>
          <textarea
            id="rule-test-input"
            onChange={(event) => onRuleTestInputChange(event.target.value)}
            value={ruleTestInput}
          />
        </label>

        <RuleTestResultView error={ruleTestError} result={ruleTestResult} status={ruleTestStatus} />
      </form>
    </article>
  )
}

function MutationMessage({
  message,
  status,
}: {
  message: string
  status: PolicyMutationStatus
}) {
  if (!message) {
    return null
  }

  return (
    <p className={`queue-state ${status === 'error' ? 'queue-error' : ''}`} role="status">
      {message}
    </p>
  )
}

function RuleTransferMessage({
  message,
  status,
}: {
  message: string
  status: RuleTransferStatus
}) {
  if (status === 'idle') {
    return null
  }

  if (status === 'exporting') {
    return <p className="queue-state">Preparing rules export from GET /api/rules/export/...</p>
  }

  if (status === 'importing') {
    return <p className="queue-state">Importing rules through POST /api/rules/import/...</p>
  }

  return (
    <p className={`queue-state ${status === 'error' ? 'queue-error' : 'review-success'}`} role="status">
      {message}
    </p>
  )
}

function DomainDictionaryPanel() {
  const dictionaries = [
    {
      title: 'Policy domains',
      values: policyDomainOptions.map((option) => option.value),
    },
    {
      title: 'Policy statuses',
      values: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'],
    },
    {
      title: 'Purchase categories',
      values: categoryOptions.map((option) => option.value),
    },
    {
      title: 'Request fields for rules',
      values: [
        'category',
        'annual_cost',
        'vendor_country',
        'vendor_risk',
        'processes_personal_data',
        'data_classification',
        'has_dpa',
        'urgency',
      ],
    },
    {
      title: 'Condition operators',
      values: [
        'equals',
        'not_equals',
        'greater_than',
        'greater_or_equal',
        'less_than',
        'less_or_equal',
        'contains',
        'not_contains',
        'is_empty',
        'is_not_empty',
        'in',
        'not_in',
      ],
    },
    {
      title: 'Rule effects',
      values: [
        'APPROVE',
        'REQUIRE_REVIEW',
        'REJECT',
        'REQUIRE_FIELD',
        'ADD_RISK_POINTS',
        'ADD_REASON_CODE',
      ],
    },
  ]

  return (
    <section className="domain-dictionary-panel" aria-label="Domain dictionaries">
      <div>
        <p className="eyebrow">Domain dictionaries</p>
        <h3>Allowed values for policies and rules</h3>
        <p>Use these values in policy forms and rule condition/effect JSON.</p>
      </div>
      <div className="dictionary-grid">
        {dictionaries.map((dictionary) => (
          <article className="dictionary-card" key={dictionary.title}>
            <strong>{dictionary.title}</strong>
            <div>
              {dictionary.values.map((value) => (
                <span key={value}>{value}</span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function RuleTestResultView({
  error,
  result,
  status,
}: {
  error: string
  result: RuleTestResult | null
  status: RuleTestStatus
}) {
  if (status === 'idle') {
    return <p className="queue-state">Run the playground to preview deterministic output.</p>
  }

  if (status === 'running') {
    return <p className="queue-state">Evaluating rules through POST /api/rules/test/...</p>
  }

  if (status === 'error') {
    return <p className="queue-state queue-error">{error}</p>
  }

  if (!result) {
    return null
  }

  return (
    <div className="rule-test-result" role="status">
      <strong>Decision: {result.decision}</strong>
      <span>{result.rules_tested} rules tested</span>
      <span>{result.matched_rules.length} matched</span>
      <span>
        Approvers:{' '}
        {result.required_approvers.length > 0 ? result.required_approvers.join(', ') : 'none'}
      </span>
      <span>
        Missing: {result.missing_fields.length > 0 ? result.missing_fields.join(', ') : 'none'}
      </span>
      {result.reasons.length > 0 ? <p>{result.reasons.join(' ')}</p> : null}
    </div>
  )
}

function KeyValuePills({ values }: { values: Record<string, unknown> }) {
  const entries = Object.entries(values).filter(
    ([key, value]) => !hiddenCompactSnapshotKeys.has(key) && !isEmptySnapshotValue(value),
  )

  if (entries.length === 0) {
    return <p>No result snapshot values were recorded.</p>
  }

  return (
    <div className="snapshot-strip">
      {entries.slice(0, 6).map(([key, value]) => (
        <span key={key}>{`${key}: ${formatCompactSnapshotValue(value)}`}</span>
      ))}
    </div>
  )
}

const hiddenCompactSnapshotKeys = new Set(['matched_rules', 'unmatched_rules'])

function StatusBadge({ status }: { status: RequestStatus }) {
  return <span className={`badge status-${status.toLowerCase()}`}>{status}</span>
}

function DecisionBadge({ decision }: { decision: Decision | null }) {
  if (!decision) {
    return <span className="badge decision-not_evaluated">NOT_EVALUATED</span>
  }

  return <span className={`badge decision-${decision.toLowerCase()}`}>{decision}</span>
}

function toWorkItem(request: PurchaseRequestResponse): WorkItem {
  return {
    apiId: request.id,
    id: `REQ-${request.id}`,
    title: request.title || 'Untitled request',
    vendor: request.vendor_name || 'Vendor missing',
    category: request.category || 'UNCATEGORISED',
    amount: formatAmount(request.annual_cost, request.currency),
    owner: request.department || formatUserName(request.business_owner) || 'No owner',
    status: normalizeStatus(request.status),
    decision: normalizeDecision(request.decision),
    approvers: getRequiredApprovers(request.latest_evaluation?.result_snapshot),
    age: formatRelativeTime(request.updated_at || request.created_at),
  }
}

function toPurchaseRequestFilters(filters: QueueFilters): PurchaseRequestFilters {
  return {
    category: filters.category,
    missing_information: filters.missingInformation,
    status: filters.status,
    urgency: filters.urgency,
    vendor: filters.vendor.trim(),
  }
}

function getVisibleQueueFilters(filters: QueueFilters, isReviewerFocusedView: boolean): QueueFilters {
  if (!isReviewerFocusedView) {
    return filters
  }

  return {
    ...filters,
    status: 'IN_REVIEW',
  }
}

function getNextSelectedRequestId(currentId: string | null, items: WorkItem[]) {
  if (currentId && items.some((item) => item.apiId === currentId)) {
    return currentId
  }

  return items[0]?.apiId ?? null
}

function normalizeStatus(status: string): RequestStatus {
  return requestStatusValues.includes(status as RequestStatus)
    ? (status as RequestStatus)
    : 'DRAFT'
}

function normalizeDecision(decision: string | null): Decision | null {
  if (!decision) {
    return null
  }

  return decisionValues.includes(decision as Decision) ? (decision as Decision) : null
}

function formatAmount(annualCost: string | null, currency: string | null) {
  if (!annualCost) {
    return 'Cost missing'
  }

  const amount = Number(annualCost)
  const formattedAmount = Number.isFinite(amount)
    ? amount.toLocaleString('en-US', { maximumFractionDigits: 2 })
    : annualCost

  return [formattedAmount, currency].filter(Boolean).join(' ')
}

function formatBytes(sizeBytes: number) {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`
  }

  const kilobytes = sizeBytes / 1024
  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(1)} KB`
  }

  return `${(kilobytes / 1024).toFixed(1)} MB`
}

function formatAuditEventTarget(event: AuditEvent) {
  if (event.request_title) {
    return `${event.request_title} (${event.request_id ?? 'no request id'})`
  }

  if (event.resource_id) {
    return `${event.resource_type} ${event.resource_id}`
  }

  return event.resource_type
}

function formatAuditActor(event: AuditEvent) {
  if (!event.actor) {
    return 'System actor'
  }

  const fullName = [event.actor.first_name, event.actor.last_name].filter(Boolean).join(' ')
  return `${fullName || event.actor.username} (${event.actor.email})`
}

function formatUserName(user: PurchaseRequestResponse['business_owner']) {
  if (!user) {
    return ''
  }

  return [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username
}

function formatPolicyVersionLabel(version: Policy['current_version']) {
  if (!version) {
    return 'no current version'
  }

  return `v${version.version_number} (${version.status})`
}

function getRulesForPolicy(policy: Policy, policyVersions: PolicyVersion[], rules: Rule[]) {
  const policyVersionIds = new Set(
    policyVersions
      .filter((version) => String(version.policy) === String(policy.id))
      .map((version) => String(version.id)),
  )

  return rules.filter((rule) => policyVersionIds.has(String(rule.policy_version.id)))
}

function parseRuleImportItems(payload: string): RuleImportItem[] {
  const parsed = JSON.parse(payload) as unknown
  const rulesValue = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.rules)
      ? parsed.rules
      : null

  if (!rulesValue) {
    throw new Error('Import JSON must be an array or an object with a rules array.')
  }

  return rulesValue.map((ruleValue, index) => parseRuleImportItem(ruleValue, index))
}

function parseRuleImportItem(ruleValue: unknown, index: number): RuleImportItem {
  if (!isRecord(ruleValue)) {
    throw new Error(`Rule at index ${index} must be a JSON object.`)
  }

  const condition = ruleValue.condition
  const effect = ruleValue.effect
  if (!isRecord(condition)) {
    throw new Error(`Rule at index ${index} must include condition object.`)
  }
  if (!Array.isArray(effect) || !effect.every(isRecord)) {
    throw new Error(`Rule at index ${index} must include effect array.`)
  }

  return {
    name: getRequiredString(ruleValue.name, `Rule at index ${index} requires name.`),
    description: typeof ruleValue.description === 'string' ? ruleValue.description : '',
    severity: parseRuleSeverity(ruleValue.severity, index),
    condition_joiner: parseConditionJoiner(ruleValue.condition_joiner, index),
    condition,
    effect,
    reason: getRequiredString(ruleValue.reason, `Rule at index ${index} requires reason.`),
    enabled: typeof ruleValue.enabled === 'boolean' ? ruleValue.enabled : true,
    priority: typeof ruleValue.priority === 'number' ? ruleValue.priority : Number(ruleValue.priority) || 100,
  }
}

function getRequiredString(value: unknown, message: string) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(message)
  }
  return value
}

function parseRuleSeverity(value: unknown, index: number): RuleSeverity {
  if (ruleSeverityOptions.some((option) => option.value === value)) {
    return value as RuleSeverity
  }
  throw new Error(`Rule at index ${index} has unsupported severity.`)
}

function parseConditionJoiner(value: unknown, index: number): ConditionJoiner {
  if (conditionJoinerOptions.some((option) => option.value === value)) {
    return value as ConditionJoiner
  }
  throw new Error(`Rule at index ${index} has unsupported condition_joiner.`)
}

function getRequiredApprovers(snapshot: Record<string, unknown> | undefined) {
  if (!snapshot) {
    return []
  }

  return getStringArray(snapshot.required_approvers)
}

function getStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter((item): item is string => typeof item === 'string')
}

function formatRelativeTime(value: string | undefined) {
  if (!value) {
    return 'Updated recently'
  }

  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) {
    return 'Updated recently'
  }

  const diffMs = Date.now() - timestamp
  if (diffMs < 60_000) {
    return 'Just now'
  }

  const diffMinutes = Math.floor(diffMs / 60_000)
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`
  }

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) {
    return `${diffHours}h ago`
  }

  return `${Math.floor(diffHours / 24)}d ago`
}

function formatRuleMatchMetadata(missingFields: string[], requiredApprovers: string[]) {
  const parts = []
  if (requiredApprovers.length > 0) {
    parts.push(`Approvers: ${requiredApprovers.join(', ')}`)
  }
  if (missingFields.length > 0) {
    parts.push(`Missing: ${missingFields.join(', ')}`)
  }

  return parts.join(' · ') || 'No additional effects recorded'
}

function isEmptySnapshotValue(value: unknown) {
  return (
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0) ||
    (isRecord(value) && Object.keys(value).length === 0)
  )
}

function formatCompactSnapshotValue(value: unknown): string {
  if (Array.isArray(value)) {
    return value.join(', ') || 'none'
  }

  if (isRecord(value)) {
    return JSON.stringify(value)
  }

  return String(value)
}

function getPolicyVersionOptions(
  policies: Policy[],
  policyVersions: PolicyVersion[],
  rules: Rule[],
) {
  const options = new Map<string, { id: string; label: string; status: string }>()

  for (const version of policyVersions) {
    const id = String(version.id)
    options.set(id, {
      id,
      label: `${version.policy_name} v${version.version_number} (${version.status})`,
      status: version.status,
    })
  }

  for (const policy of policies) {
    if (!policy.current_version) {
      continue
    }

    const id = String(policy.current_version.id)
    options.set(id, {
      id,
      label: `${policy.name} v${policy.current_version.version_number} (${policy.current_version.status})`,
      status: policy.current_version.status,
    })
  }

  for (const rule of rules) {
    const id = String(rule.policy_version.id)
    if (options.has(id)) {
      continue
    }

    options.set(id, {
      id,
      label: `${rule.policy_version.policy_name} v${rule.policy_version.version_number} (${rule.policy_version.status})`,
      status: rule.policy_version.status,
    })
  }

  return Array.from(options.values())
}

function keepValidSelectValue(value: string, allowedValues: Set<string>, fallback: string) {
  if (value && allowedValues.has(value)) {
    return value
  }

  return fallback
}

function getDraftPolicyVersionOptions(policyVersions: PolicyVersion[]) {
  return policyVersions
    .filter((version) => version.status === 'DRAFT')
    .map((version) => ({
      id: String(version.id),
      label: `${version.policy_name} v${version.version_number} (${version.status})`,
      status: version.status,
    }))
}

function getValidDraftPolicyVersionId(value: string, policyVersions: PolicyVersion[]) {
  const draftVersionOptions = getDraftPolicyVersionOptions(policyVersions)

  if (value && draftVersionOptions.some((option) => option.id === value)) {
    return value
  }

  return draftVersionOptions[0]?.id ?? ''
}

function parseRequiredId(value: string) {
  const trimmedValue = value.trim()
  return trimmedValue || null
}

function buildRulePayload(form: RuleEditorForm) {
  const policyVersionId = parseRequiredId(form.policy_version_id)
  if (!policyVersionId) {
    throw new Error('Select a draft policy version before saving a rule.')
  }

  if (!form.name.trim()) {
    throw new Error('Rule name is required.')
  }

  if (!form.reason.trim()) {
    throw new Error('Rule reason is required.')
  }

  const condition = JSON.parse(form.condition) as unknown
  if (!isRecord(condition)) {
    throw new Error('Condition JSON must be an object.')
  }

  const effect = JSON.parse(form.effect) as unknown
  if (!Array.isArray(effect) || !effect.every(isRecord)) {
    throw new Error('Effect JSON must be an array of objects.')
  }

  const priority = Number.parseInt(form.priority, 10)
  if (!Number.isFinite(priority)) {
    throw new Error('Rule priority must be a number.')
  }

  return {
    policy_version_id: policyVersionId,
    name: form.name.trim(),
    description: form.description.trim(),
    severity: form.severity,
    condition_joiner: form.condition_joiner,
    condition,
    effect: effect as Array<Record<string, unknown>>,
    reason: form.reason.trim(),
    enabled: form.enabled,
    priority,
  }
}

function formatRuleConditionSummary(condition: Record<string, unknown>) {
  const conditions = condition.conditions
  if (!Array.isArray(conditions)) {
    return 'No condition summary available'
  }

  return conditions
    .filter(isRecord)
    .map((item) => `${item.field} ${item.operator} ${formatCompactSnapshotValue(item.value)}`)
    .join(' AND ')
}

function getMissingSubmitFields(form: RequestDraftForm) {
  const fieldsToCheck = form.processes_personal_data
    ? [...requiredSubmitFields, ...personalDataSubmitFields]
    : requiredSubmitFields

  return fieldsToCheck.filter((field) => isMissingRequestValue(form[field.field]))
}

function isMissingRequestValue(value: RequestDraftForm[keyof RequestDraftForm]) {
  if (typeof value === 'boolean') {
    return false
  }

  return value.trim() === '' || value === 'UNKNOWN'
}

function buildRequestDraftPayload(form: RequestDraftForm): PurchaseRequestPayload {
  return {
    title: form.title,
    description: form.description,
    type: form.type || null,
    category: form.category || null,
    annual_cost: form.annual_cost === '' ? null : Number(form.annual_cost),
    currency: form.currency || null,
    department: form.department,
    business_owner_id: form.business_owner_id || null,
    vendor_name: form.vendor_name,
    vendor_country: form.vendor_country,
    vendor_risk: form.vendor_risk,
    processes_personal_data: form.processes_personal_data,
    data_categories: splitDataCategories(form.data_categories),
    data_classification: form.data_classification,
    has_dpa: toNullableBoolean(form.has_dpa),
    personal_data_transfer_outside_eea: toNullableBoolean(
      form.personal_data_transfer_outside_eea,
    ),
    security_questionnaire_required: form.security_questionnaire_required,
    urgency: form.urgency,
    justification: form.justification,
  }
}

function toRequestDraftForm(request: PurchaseRequestResponse): RequestDraftForm {
  return {
    title: request.title ?? '',
    description: request.description ?? '',
    type: toRequestType(request.type),
    category: toPurchaseCategory(request.category),
    annual_cost: request.annual_cost ?? '',
    currency: toCurrency(request.currency),
    department: request.department ?? '',
    business_owner_id: request.business_owner?.id ?? '',
    vendor_name: request.vendor_name ?? '',
    vendor_country: request.vendor_country ?? '',
    vendor_risk: toVendorRisk(request.vendor_risk),
    processes_personal_data: request.processes_personal_data,
    data_categories: request.data_categories.join(', '),
    data_classification: toDataClassification(request.data_classification),
    has_dpa: fromNullableBoolean(request.has_dpa),
    personal_data_transfer_outside_eea: fromNullableBoolean(
      request.personal_data_transfer_outside_eea,
    ),
    security_questionnaire_required: request.security_questionnaire_required,
    urgency: toUrgency(request.urgency),
    justification: request.justification ?? '',
  }
}

function toRequestType(value: string | null): RequestDraftForm['type'] {
  return requestTypeOptions.some((option) => option.value === value)
    ? (value as RequestType)
    : ''
}

function toPurchaseCategory(value: string | null): RequestDraftForm['category'] {
  return categoryOptions.some((option) => option.value === value)
    ? (value as PurchaseCategory)
    : ''
}

function toCurrency(value: string | null): RequestDraftForm['currency'] {
  return currencyOptions.some((option) => option.value === value) ? (value as Currency) : ''
}

function toVendorRisk(value: string): VendorRisk {
  return vendorRiskOptions.some((option) => option.value === value) ? (value as VendorRisk) : 'UNKNOWN'
}

function toDataClassification(value: string): DataClassification {
  return dataClassificationOptions.some((option) => option.value === value)
    ? (value as DataClassification)
    : 'NONE'
}

function toUrgency(value: string): Urgency {
  return urgencyOptions.some((option) => option.value === value) ? (value as Urgency) : 'NORMAL'
}

function splitDataCategories(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function toNullableBoolean(value: NullableBoolean) {
  if (value === 'YES') {
    return true
  }

  if (value === 'NO') {
    return false
  }

  return null
}

function fromNullableBoolean(value: boolean | null): NullableBoolean {
  if (value === true) {
    return 'YES'
  }

  if (value === false) {
    return 'NO'
  }

  return 'UNKNOWN'
}

function getOwnerPlaceholder(status: OwnerLoadStatus) {
  if (status === 'idle') {
    return 'Sign in to load owners'
  }

  if (status === 'loading') {
    return 'Loading owners...'
  }

  if (status === 'error') {
    return 'Owners unavailable'
  }

  return 'Select owner'
}

function userHasAnyRole(user: UserOption | null, roleCodes: string[]) {
  if (!user) {
    return false
  }

  if (user.role_codes.includes('ADMIN')) {
    return true
  }

  return roleCodes.some((roleCode) => user.role_codes.includes(roleCode))
}

function isAdminUser(user: UserOption | null) {
  return Boolean(user?.role_codes.includes('ADMIN'))
}

function isRequesterOnlyUser(user: UserOption | null) {
  return Boolean(
    user &&
      user.role_codes.includes('REQUESTER') &&
      !user.role_codes.some((roleCode) => roleCode !== 'REQUESTER'),
  )
}

function isReviewerOnlyUser(user: UserOption | null) {
  return Boolean(
    user &&
      user.role_codes.includes('REVIEWER') &&
      !user.role_codes.some((roleCode) => roleCode !== 'REVIEWER'),
  )
}

function isPolicyOwnerOnlyUser(user: UserOption | null) {
  return Boolean(
    user &&
      user.role_codes.includes('POLICY_OWNER') &&
      !user.role_codes.some((roleCode) => roleCode !== 'POLICY_OWNER'),
  )
}

function isPolicyApproverOnlyUser(user: UserOption | null) {
  return Boolean(
    user &&
      user.role_codes.includes('POLICY_APPROVER') &&
      !user.role_codes.some((roleCode) => roleCode !== 'POLICY_APPROVER'),
  )
}

function isRequestParticipant(request: PurchaseRequestResponse, user: UserOption) {
  return [request.requester?.id, request.business_owner?.id, request.budget_owner?.id].includes(user.id)
}

function isEditableRequesterRequest(request: PurchaseRequestResponse, user: UserOption) {
  return request.requester?.id === user.id && ['DRAFT', 'NEEDS_INFORMATION'].includes(request.status)
}

function getAvatarLabel(user: UserOption | null) {
  if (!user) {
    return '??'
  }

  const initials = [user.first_name, user.last_name]
    .filter(Boolean)
    .map((name) => name[0])
    .join('')

  return (initials || user.username.slice(0, 2)).toUpperCase()
}

function getCurrentUserLabel(status: AuthStatus, user: UserOption | null) {
  if (status === 'checking') {
    return 'Checking session'
  }

  if (!user) {
    return 'Not signed in'
  }

  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ')
  return fullName || user.username
}

function getCurrentUserRoleLine(status: AuthStatus, user: UserOption | null) {
  if (status === 'checking') {
    return 'Reading /api/auth/me/'
  }

  if (!user) {
    return 'Session required for request APIs'
  }

  return user.role_codes.join(', ') || 'No roles assigned'
}

function getRequestApiBlockedReason(
  status: AuthStatus,
  user: UserOption | null,
  canCreateRequests: boolean,
) {
  if (status === 'checking') {
    return 'Checking backend session before enabling request actions.'
  }

  if (!user) {
    return 'Sign in as a requester before saving or submitting requests.'
  }

  if (!canCreateRequests) {
    return 'Current user needs the REQUESTER role to create and submit requests.'
  }

  return ''
}

function formatUserOption(user: UserOption) {
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ')
  const displayName = fullName || user.username

  return `${displayName} (${user.email})`
}

function formatApiError(error: unknown) {
  if (error instanceof ApiRequestError) {
    const fieldErrors = formatFieldErrors(error.payload)
    return fieldErrors ? `${error.status}: ${fieldErrors}` : `${error.status}: ${error.message}`
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'Unknown API error.'
}

function formatFieldErrors(payload: unknown) {
  if (!isRecord(payload)) {
    return ''
  }

  return Object.entries(payload)
    .map(([field, value]) => `${field}: ${formatPayloadValue(value)}`)
    .join('; ')
}

function formatPayloadValue(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map(formatPayloadValue).join(', ')
  }

  if (isRecord(value)) {
    return Object.entries(value)
      .map(([field, fieldValue]) => `${field} ${formatPayloadValue(fieldValue)}`)
      .join(', ')
  }

  return String(value)
}

function downloadJsonFile(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function createValidationIssue(field: string, label: string, message?: string): FieldValidationIssue {
  return { field, label, message }
}

function hasValidationIssue(issues: FieldValidationIssue[], field: string) {
  return issues.some((issue) => issue.field === field)
}

function getValidationIssue(issues: FieldValidationIssue[], field: string) {
  return issues.find((issue) => issue.field === field)
}

function getValidationFieldClass(
  issues: FieldValidationIssue[],
  field: string,
  extraClass = '',
) {
  return [
    'form-field',
    extraClass,
    hasValidationIssue(issues, field) ? 'field-invalid' : '',
  ]
    .filter(Boolean)
    .join(' ')
}

function clearValidationIssue(
  setIssues: Dispatch<SetStateAction<FieldValidationIssue[]>>,
  field: string,
) {
  setIssues((currentIssues) => currentIssues.filter((issue) => issue.field !== field))
}

function formatValidationMessage(issues: FieldValidationIssue[]) {
  return `Complete required fields: ${issues.map((issue) => issue.label).join(', ')}.`
}

function ValidationSummary({ issues }: { issues: FieldValidationIssue[] }) {
  if (issues.length === 0) {
    return null
  }

  return (
    <div className="validation-summary" role="alert">
      <strong>Complete required fields</strong>
      <ul>
        {issues.map((issue) => (
          <li key={issue.field}>{issue.label}</li>
        ))}
      </ul>
    </div>
  )
}

function FieldValidationMessage({
  field,
  issues,
}: {
  field: string
  issues: FieldValidationIssue[]
}) {
  const issue = getValidationIssue(issues, field)
  if (!issue) {
    return null
  }

  return <small className="field-error">{issue.message ?? 'Required field.'}</small>
}

function getRequestSubmitValidationIssues(form: RequestDraftForm) {
  return getMissingSubmitFields(form).map((field) =>
    createValidationIssue(field.field, field.label),
  )
}

function validatePolicyEditorForm(form: PolicyEditorForm) {
  return form.name.trim() ? [] : [createValidationIssue('name', 'Policy name')]
}

function validatePolicyVersionCreateForm(form: PolicyVersionLifecycleForm) {
  return form.policy_id.trim()
    ? []
    : [createValidationIssue('policy_id', 'Policy for next version')]
}

function validateRuleImportForm(form: RuleImportForm) {
  const issues: FieldValidationIssue[] = []
  if (!form.policy_version_id.trim()) {
    issues.push(createValidationIssue('policy_version_id', 'Target draft policy version'))
  }
  if (!form.payload.trim()) {
    issues.push(createValidationIssue('payload', 'Import JSON'))
  }
  return issues
}

function validateRuleEditorForm(form: RuleEditorForm) {
  const issues: FieldValidationIssue[] = []
  if (!form.policy_version_id.trim()) {
    issues.push(createValidationIssue('policy_version_id', 'Draft policy version'))
  }
  if (!form.name.trim()) {
    issues.push(createValidationIssue('name', 'Rule name'))
  }
  if (!form.reason.trim()) {
    issues.push(createValidationIssue('reason', 'Reason'))
  }
  if (!Number.isFinite(Number.parseInt(form.priority, 10))) {
    issues.push(createValidationIssue('priority', 'Priority', 'Priority must be a number.'))
  }
  try {
    const condition = JSON.parse(form.condition) as unknown
    if (!isRecord(condition)) {
      issues.push(createValidationIssue('condition', 'Condition JSON', 'Condition JSON must be an object.'))
    }
  } catch {
    issues.push(createValidationIssue('condition', 'Condition JSON', 'Condition JSON is invalid.'))
  }
  try {
    const effect = JSON.parse(form.effect) as unknown
    if (!Array.isArray(effect) || !effect.every(isRecord)) {
      issues.push(createValidationIssue('effect', 'Effect JSON', 'Effect JSON must be an array of objects.'))
    }
  } catch {
    issues.push(createValidationIssue('effect', 'Effect JSON', 'Effect JSON is invalid.'))
  }
  return issues
}

function validateAdminUserForm(form: AdminUserForm) {
  const issues: FieldValidationIssue[] = []
  if (!form.username.trim()) {
    issues.push(createValidationIssue('username', 'Username'))
  }
  if (!form.email.trim()) {
    issues.push(createValidationIssue('email', 'Email'))
  }
  if (!form.selected_user_id && !form.password.trim()) {
    issues.push(createValidationIssue('password', 'Password'))
  }
  return issues
}

function validateDomainDictionaryForm(form: DomainDictionaryForm) {
  const issues: FieldValidationIssue[] = []
  if (!form.code.trim()) {
    issues.push(createValidationIssue('code', 'Code'))
  }
  if (!form.label.trim()) {
    issues.push(createValidationIssue('label', 'Label'))
  }
  if (!Number.isFinite(Number.parseInt(form.sort_order, 10))) {
    issues.push(createValidationIssue('sort_order', 'Sort order', 'Sort order must be a number.'))
  }
  return issues
}

function validateSystemConfigurationForm(form: SystemConfigurationForm) {
  const issues: FieldValidationIssue[] = []
  if (!form.key.trim()) {
    issues.push(createValidationIssue('key', 'Key'))
  }
  if (!form.value.trim()) {
    issues.push(createValidationIssue('value', 'Value JSON'))
  }
  return issues
}

function validateReviewDecisionForm(comment: string, reason: string, approvedById: string) {
  const issues: FieldValidationIssue[] = []
  if (!comment.trim()) {
    issues.push(createValidationIssue('comment', 'Reviewer comment'))
  }
  if (!reason.trim()) {
    issues.push(createValidationIssue('reason', 'Reason'))
  }
  if (!approvedById.trim()) {
    issues.push(createValidationIssue('approved_by_id', 'Exception approver'))
  }
  return issues
}

function getFormStatusMessage(
  status: FormStatus,
  missingFieldCount: number,
  savedRequest: PurchaseRequestResponse | null,
  apiErrorMessage: string,
) {
  if (status === 'saving-draft') {
    return savedRequest
      ? `Updating request #${savedRequest.id} with PATCH /api/requests/${savedRequest.id}/.`
      : 'Saving draft with POST /api/requests/.'
  }

  if (status === 'draft-saved') {
    return savedRequest
      ? `Draft saved in backend as request #${savedRequest.id}.`
      : 'Draft saved in backend.'
  }

  if (status === 'draft-error') {
    return apiErrorMessage || 'Draft could not be saved.'
  }

  if (status === 'missing') {
    return `Cannot submit yet. Complete ${missingFieldCount} required fields first.`
  }

  if (status === 'submitting') {
    return 'Submitting request and running deterministic backend evaluation.'
  }

  if (status === 'submitted') {
    return savedRequest
      ? `Request #${savedRequest.id} evaluated. Status: ${savedRequest.status}, decision: ${savedRequest.decision ?? 'pending'}.`
      : 'Request evaluated.'
  }

  if (status === 'submit-error') {
    return apiErrorMessage || 'Request could not be submitted.'
  }

  return ''
}

export default App
