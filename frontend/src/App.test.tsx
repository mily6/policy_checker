import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'

const ownerUser = {
  id: '8c9f2b97-28c4-4a49-9a14-dc8439c3a111',
  username: 'ada-owner',
  email: 'ada.owner@example.com',
  first_name: 'Ada',
  last_name: 'Owner',
  role_codes: ['ADMIN'],
}

const multiRoleUser = {
  ...ownerUser,
  role_codes: ['REQUESTER', 'REVIEWER', 'POLICY_OWNER', 'POLICY_APPROVER', 'AUDITOR'],
}

const mockAdminUser = {
  ...ownerUser,
  is_active: true,
  is_staff: true,
  is_superuser: false,
  date_joined: '2026-01-01T00:00:00Z',
  updated_at: '2026-06-03T09:00:00Z',
}

const mockAdminRoles = [
  {
    id: 'role-admin',
    code: 'ADMIN',
    name: 'Admin',
    description: 'System administrator.',
    users_count: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
  {
    id: 'role-requester',
    code: 'REQUESTER',
    name: 'Requester',
    description: 'Request submitter.',
    users_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
]

const mockDomainDictionaryEntries = [
  {
    id: 'dictionary-procurement',
    dictionary: 'POLICY_DOMAIN',
    code: 'PROCUREMENT',
    label: 'Procurement',
    description: 'Procurement policy domain.',
    is_active: true,
    sort_order: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
]

const mockSystemConfigurations = [
  {
    id: 'config-import',
    key: 'policy_import_enabled',
    value: { enabled: true },
    description: 'Controls rule imports.',
    is_public: false,
    updated_by: ownerUser,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
]

const mockPolicies = [
  {
    id: 501,
    name: 'Purchase approval policy',
    description: 'Thresholds and approval routing.',
    domain: 'PROCUREMENT',
    status: 'PUBLISHED',
    owner: ownerUser,
    current_version: {
      id: 701,
      version_number: 2,
      status: 'PUBLISHED',
      effective_from: '2026-01-01T00:00:00Z',
      effective_to: null,
    },
    versions_count: 2,
    rules_count: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
]

const mockPolicyVersions = [
  {
    id: 701,
    policy: 501,
    policy_name: 'Purchase approval policy',
    policy_domain: 'PROCUREMENT',
    version_number: 2,
    status: 'PUBLISHED',
    effective_from: '2026-01-01T00:00:00Z' as string | null,
    effective_to: null as string | null,
    author: ownerUser,
    change_summary: 'Published threshold update.',
    rules_count: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
]

const allMockRules = [
  {
    id: 901,
    policy_version: {
      id: 701,
      policy_name: 'Purchase approval policy',
      version_number: 2,
      status: 'PUBLISHED',
    },
    name: 'SaaS above 5,000 EUR requires Procurement review',
    description: 'Routes larger SaaS purchases to Procurement.',
    severity: 'WARNING',
    condition_joiner: 'ALL',
    condition: {
      conditions: [
        { field: 'category', operator: 'equals', value: 'SAAS' },
        { field: 'annual_cost', operator: 'greater_than', value: 5000 },
      ],
    },
    effect: [{ type: 'REQUIRE_REVIEW', approver: 'PROCUREMENT_MANAGER' }],
    reason: 'SaaS purchases above 5,000 EUR require Procurement review.',
    enabled: true,
    priority: 10,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
  {
    id: 902,
    policy_version: {
      id: 701,
      policy_name: 'Purchase approval policy',
      version_number: 2,
      status: 'PUBLISHED',
    },
    name: 'Emergency purchases require legal review',
    description: 'Routes emergency purchases to Legal.',
    severity: 'WARNING',
    condition_joiner: 'ALL',
    condition: {
      conditions: [{ field: 'urgency', operator: 'equals', value: 'EMERGENCY' }],
    },
    effect: [{ type: 'REQUIRE_REVIEW', approver: 'LEGAL' }],
    reason: 'Emergency purchases require legal review.',
    enabled: true,
    priority: 20,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
  {
    id: 903,
    policy_version: {
      id: 701,
      policy_name: 'Vendor risk policy',
      version_number: 1,
      status: 'PUBLISHED',
    },
    name: 'High risk vendors require security approval',
    description: 'Routes high vendor risk to Security.',
    severity: 'BLOCKER',
    condition_joiner: 'ALL',
    condition: {
      conditions: [{ field: 'vendor_risk', operator: 'equals', value: 'HIGH' }],
    },
    effect: [{ type: 'REQUIRE_REVIEW', approver: 'SECURITY' }],
    reason: 'High risk vendors require security approval.',
    enabled: true,
    priority: 30,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
  {
    id: 904,
    policy_version: {
      id: 701,
      policy_name: 'Personal data processing policy',
      version_number: 1,
      status: 'PUBLISHED',
    },
    name: 'DPA is required when vendor processes personal data',
    description: 'Requires DPA evidence for personal data processing.',
    severity: 'BLOCKER',
    condition_joiner: 'ALL',
    condition: {
      conditions: [
        { field: 'processes_personal_data', operator: 'equals', value: true },
        { field: 'has_dpa', operator: 'equals', value: false },
      ],
    },
    effect: [{ type: 'REQUIRE_MISSING_INFORMATION', field: 'dpa_document' }],
    reason: 'DPA is required when the vendor processes personal data.',
    enabled: true,
    priority: 40,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
  {
    id: 905,
    policy_version: {
      id: 701,
      policy_name: 'Finance approval policy',
      version_number: 1,
      status: 'PUBLISHED',
    },
    name: 'Purchases above 50,000 EUR require CFO approval',
    description: 'Routes large purchases to Finance.',
    severity: 'WARNING',
    condition_joiner: 'ALL',
    condition: {
      conditions: [{ field: 'annual_cost', operator: 'greater_or_equal', value: 50000 }],
    },
    effect: [{ type: 'REQUIRE_REVIEW', approver: 'CFO' }],
    reason: 'Purchases above 50,000 EUR require financial approval.',
    enabled: true,
    priority: 50,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
  {
    id: 906,
    policy_version: {
      id: 701,
      policy_name: 'Data retention policy',
      version_number: 1,
      status: 'PUBLISHED',
    },
    name: 'Sensitive personal data requires DPO approval',
    description: 'Routes sensitive personal data requests to DPO.',
    severity: 'BLOCKER',
    condition_joiner: 'ALL',
    condition: {
      conditions: [
        { field: 'data_classification', operator: 'equals', value: 'SENSITIVE_PERSONAL_DATA' },
      ],
    },
    effect: [{ type: 'REQUIRE_REVIEW', approver: 'DPO' }],
    reason: 'Sensitive personal data requires DPO approval.',
    enabled: true,
    priority: 60,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
  },
]

const mockRules = [allMockRules[0]]

type MockRequest = {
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
  requester: typeof ownerUser
  business_owner: typeof ownerUser | null
  budget_owner: typeof ownerUser | null
  created_at: string
  updated_at: string
  submitted_at: string | null
  last_evaluated_at: string | null
  missing_submit_fields: string[]
  latest_evaluation: {
    id: string
    decision: string
    evaluated_at: string
    duration_ms: number | null
    input_snapshot: Record<string, unknown>
    applied_policy_versions: string[]
    result_snapshot: Record<string, unknown>
    rule_matches: Array<{
      rule_name: string
      matched: boolean
      reason: string
      missing_fields: string[]
      required_approvers: string[]
      risk_points: number
      reason_codes: string[]
      priority: number
    }>
  } | null
}

type MockEvaluation = NonNullable<MockRequest['latest_evaluation']>

type MockComment = {
  id: string
  request: string
  author: typeof ownerUser
  visibility: 'PUBLIC' | 'INTERNAL'
  body: string
  created_at: string
  updated_at: string
}

type MockAttachment = {
  id: string
  request: string
  uploaded_by: typeof ownerUser
  attachment_type: string
  original_filename: string
  content_type: string
  size_bytes: number
  description: string
  file_url: string | null
  created_at: string
  updated_at: string
}

type MockOverride = {
  id: string
  request: string
  evaluation_id: string | null
  original_decision: string
  new_decision: string
  reason: string
  comment: string
  created_by: typeof ownerUser
  approved_by: typeof ownerUser
  attachment: {
    id: string
    original_filename: string
    attachment_type: string
  } | null
  created_at: string
  updated_at: string
}

type MockAuditEvent = {
  id: string
  action: string
  resource_type: string
  resource_id: string
  request_id: string
  request_title: string
  actor: typeof ownerUser
  metadata: Record<string, unknown>
  occurred_at: string
}

let currentSessionUser: typeof ownerUser | null = multiRoleUser
let createdPolicyVersion: (typeof mockPolicyVersions)[number] | null = null
let requestListItems: MockRequest[] = [
  buildMockRequest({ id: '88', title: 'Backend procurement queue item' }),
]
let commentItems: MockComment[] = [buildMockComment()]
let attachmentItems: MockAttachment[] = [buildMockAttachment()]
let evaluationItems: MockEvaluation[] = [buildMockEvaluation()]
let overrideItems: MockOverride[] = []
let auditEventItems: MockAuditEvent[] = [buildMockAuditEvent()]
let ruleItems = mockRules

describe('App', () => {
  beforeEach(() => {
    document.cookie = 'csrftoken=test-csrf-token'
    currentSessionUser = multiRoleUser
    createdPolicyVersion = null
    requestListItems = [buildMockRequest({ id: '88', title: 'Backend procurement queue item' })]
    commentItems = [buildMockComment()]
    attachmentItems = [buildMockAttachment()]
    evaluationItems = [buildMockEvaluation()]
    overrideItems = []
    auditEventItems = [buildMockAuditEvent()]
    ruleItems = mockRules
    vi.stubGlobal('fetch', vi.fn(mockApiFetch))
  })

  it('renders the dashboard shell and navigation', async () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'Policy Checker' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '#dashboard')
    expect(await screen.findByRole('link', { name: 'Requests' })).toHaveAttribute('href', '#requests')
    expect(screen.getByRole('link', { name: 'Policies' })).toHaveAttribute('href', '#policies')
    expect(screen.getByRole('link', { name: 'Rule Testing' })).toHaveAttribute('href', '#rule-testing')
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Audit Log' })).toHaveAttribute('href', '#audit-log')
    expect(screen.getByRole('heading', { name: 'Operational overview' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Request intake and review workspace' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Policy lifecycle and rule editor' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Rule playground' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Audit trail' })).toBeInTheDocument()
    expect(screen.getByText('Requests from API')).toBeInTheDocument()
    expect((await screen.findAllByText('REQUIRES_REVIEW')).length).toBeGreaterThan(0)
    expect(await screen.findByRole('option', { name: /Ada Owner/i })).toBeInTheDocument()
    expect((await screen.findAllByText('Backend procurement queue item')).length).toBeGreaterThan(0)
    expect(
      (await screen.findAllByText('SaaS above 5,000 EUR requires Procurement review')).length,
    ).toBeGreaterThan(0)
    expect(screen.getByText('Input snapshot')).toBeInTheDocument()
    expect(await screen.findByText('Evaluation history')).toBeInTheDocument()
    expect(screen.getByText('#1 REQUIRES_REVIEW')).toBeInTheDocument()
  })

  it('loads operational metrics from the dashboard API', async () => {
    render(<App />)

    expect((await screen.findAllByText('+1 last 7 days')).length).toBeGreaterThan(0)
    expect(screen.getByText('1 high urgency')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Policy lifecycle overview' })).toBeInTheDocument()
    expect(screen.getByText('editable rule scope')).toBeInTheDocument()
    expect(await screen.findByText('Dashboard rule signal')).toBeInTheDocument()
    expect(screen.getByText('3 matches')).toBeInTheDocument()
  })

  it('hides technical rule arrays from the compact evaluation snapshot', async () => {
    const latestEvaluation = buildMockEvaluation({
      result_snapshot: {
        required_approvers: ['Security', 'Finance'],
        matched_rules: [{ rule_name: 'Raw matched duplicate', matched: true }],
        unmatched_rules: [{ rule_name: 'Raw unmatched duplicate', matched: false }],
      },
    })
    requestListItems = [
      buildMockRequest({
        id: '88',
        title: 'Backend procurement queue item',
        latest_evaluation: latestEvaluation,
      }),
    ]
    evaluationItems = [latestEvaluation]
    render(<App />)

    expect(await screen.findByText('required_approvers: Security, Finance')).toBeInTheDocument()
    expect(screen.queryByText(/matched_rules:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/unmatched_rules:/)).not.toBeInTheDocument()
    expect(screen.queryByText('Raw matched duplicate')).not.toBeInTheDocument()
    expect(screen.queryByText('Raw unmatched duplicate')).not.toBeInTheDocument()
  })

  it('loads immutable audit events from the audit API', async () => {
    render(<App />)

    expect(await screen.findByText('REQUEST_EVALUATED')).toBeInTheDocument()
    expect((await screen.findAllByText(/Backend procurement queue item/)).length).toBeGreaterThan(0)
    expect((await screen.findAllByText(/Ada Owner/)).length).toBeGreaterThan(0)
  })

  it('exports audit data for auditors and admins', async () => {
    const createObjectUrl = vi.fn(() => 'blob:audit-events')
    const revokeObjectUrl = vi.fn()
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrl,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectUrl,
    })
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('REQUEST_EVALUATED')
    await user.click(screen.getByRole('button', { name: 'Export audit data' }))

    expect(await screen.findByText('Audit data export downloaded.')).toBeInTheDocument()
    expect(createObjectUrl).toHaveBeenCalledTimes(1)
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:audit-events')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(
      vi.mocked(fetch).mock.calls.some(
        ([input, init]) => String(input).includes('/api/audit/events/export/') && init?.method === 'GET',
      ),
    ).toBe(true)
  })

  it('lets admins update users from the admin workspace', async () => {
    currentSessionUser = ownerUser
    render(<App />)

    expect(await screen.findByRole('link', { name: 'Admin' })).toHaveAttribute('href', '#admin')
    expect(screen.getByRole('heading', { name: 'System administration' })).toBeInTheDocument()
    expect(await screen.findByText('User management')).toBeInTheDocument()
    expect(screen.queryByText('Role management')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save role' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Existing user'), {
      target: { value: ownerUser.id },
    })
    fireEvent.change(screen.getByLabelText('First name'), {
      target: { value: 'Admin' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save user' }))

    expect(await screen.findByText('User ada-owner saved.')).toBeInTheDocument()
    expect(
      vi.mocked(fetch).mock.calls.some(
        ([input, init]) =>
          String(input) === `/api/admin/users/${ownerUser.id}/` && init?.method === 'PATCH',
      ),
    ).toBe(true)
  })

  it('filters the request queue through backend query params', async () => {
    requestListItems = [
      buildMockRequest({ id: '88', title: 'Review queue item', status: 'IN_REVIEW' }),
      buildMockRequest({
        id: '89',
        title: 'Missing DPA queue item',
        status: 'NEEDS_INFORMATION',
        decision: 'MISSING_INFORMATION',
      }),
    ]
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByText('Review queue item')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Queue status'), 'NEEDS_INFORMATION')

    expect((await screen.findAllByText('Missing DPA queue item')).length).toBeGreaterThan(0)

    const fetchMock = vi.mocked(fetch)
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).includes('/api/requests/?ordering=-updated_at&status=NEEDS_INFORMATION'),
      ),
    ).toBe(true)
  })

  it('posts a public comment on the selected request', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Please upload the DPA document before approval.')
    await user.type(screen.getByLabelText('Comment body'), 'DPA uploaded for review.')
    await user.click(screen.getByRole('button', { name: 'Post comment' }))

    expect(await screen.findByText('DPA uploaded for review.')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    const commentCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/requests/88/comments/' && init?.method === 'POST',
    )
    expect(commentCall).toBeDefined()
    expect(JSON.parse(String(commentCall?.[1]?.body))).toMatchObject({
      body: 'DPA uploaded for review.',
      visibility: 'PUBLIC',
    })
  })

  it('lets reviewers post internal comments on review requests', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['REVIEWER'] }
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Please upload the DPA document before approval.')
    const visibilityControls = await screen.findAllByLabelText('Comment visibility')
    await user.selectOptions(visibilityControls[visibilityControls.length - 1]!, 'INTERNAL')
    await user.type(screen.getByLabelText('Comment body'), 'Internal reviewer note.')
    await user.click(screen.getByRole('button', { name: 'Post comment' }))

    expect(await screen.findByText('Internal reviewer note.')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    const commentCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/requests/88/comments/' && init?.method === 'POST',
    )
    expect(commentCall).toBeDefined()
    expect(JSON.parse(String(commentCall?.[1]?.body))).toMatchObject({
      body: 'Internal reviewer note.',
      visibility: 'INTERNAL',
    })
  })

  it('resubmits selected request evidence after missing information is resolved', async () => {
    requestListItems = [
      buildMockRequest({
        id: '88',
        title: 'DPA follow-up request',
        status: 'NEEDS_INFORMATION',
        decision: 'MISSING_INFORMATION',
        latest_evaluation: {
          id: 'eval-88-missing',
          decision: 'MISSING_INFORMATION',
          evaluated_at: '2026-06-03T09:00:00Z',
          duration_ms: 24,
          input_snapshot: { category: 'SAAS', dpa_document: false },
          applied_policy_versions: ['Personal data processing policy v1'],
          result_snapshot: { missing_fields: ['dpa_document'] },
          rule_matches: [],
        },
      }),
    ]
    attachmentItems = [buildMockAttachment({ request: '88', attachment_type: 'DPA' })]
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByText('DPA follow-up request')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Resubmit evidence' }))

    expect(await screen.findByText('Evidence resubmitted and evaluated.')).toBeInTheDocument()
    expect(screen.getByText('Status: IN_REVIEW')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) => String(input) === '/api/requests/88/submit/' && init?.method === 'POST',
      ),
    ).toBe(true)
  })

  it('limits navigation and sections to requester permissions', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['REQUESTER'] }
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'My request workspace' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My Requests' })).toHaveAttribute('href', '#requests')
    expect(screen.getByRole('heading', { name: 'My requests' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Requests' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Policies' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Rule Testing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'New request intake' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Operational overview' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Policy lifecycle and rule editor' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Rule playground' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Audit trail' })).not.toBeInTheDocument()
  })

  it('loads an owned draft into the requester form and saves it with PATCH', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['REQUESTER'] }
    requestListItems = [
      buildMockRequest({
        id: 'draft-request-1',
        title: 'Initial requester draft',
        description: 'Draft before requester edits.',
        status: 'DRAFT',
        decision: null,
        latest_evaluation: null,
        submitted_at: null,
        last_evaluated_at: null,
      }),
    ]
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'My request workspace' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Edit draft' }))

    expect(screen.getByRole('heading', { name: 'Editing request #draft-request-1' })).toBeInTheDocument()
    expect(screen.getByLabelText('Request title')).toHaveValue('Initial requester draft')
    expect(screen.getByLabelText('Description', { selector: 'textarea' })).toHaveValue(
      'Draft before requester edits.',
    )

    await user.clear(screen.getByLabelText('Request title'))
    await user.type(screen.getByLabelText('Request title'), 'Updated requester draft')
    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Draft saved in backend as request #draft-request-1.',
    )

    const fetchMock = vi.mocked(fetch)
    const patchCall = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input) === '/api/requests/draft-request-1/' && init?.method === 'PATCH',
    )
    expect(patchCall).toBeDefined()
    expect(JSON.parse(String(patchCall?.[1]?.body))).toMatchObject({
      title: 'Updated requester draft',
    })
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) => String(input) === '/api/requests/' && init?.method === 'POST',
      ),
    ).toBe(false)
  })

  it('limits navigation and locks the queue to human review for reviewers', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['REVIEWER'] }
    requestListItems = [
      buildMockRequest({ id: '88', title: 'Human review item', status: 'IN_REVIEW' }),
      buildMockRequest({ id: '89', title: 'Requester draft item', status: 'DRAFT' }),
    ]
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Operational overview' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Human review queue' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '#dashboard')
    expect(screen.getByRole('link', { name: 'Review Queue' })).toHaveAttribute('href', '#requests')
    expect(screen.queryByRole('link', { name: 'Policies' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Rule Testing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'New request intake' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Requests requiring human decision' })).toBeInTheDocument()
    const queueStatusFilter = screen.getByLabelText(/Queue status/)
    expect(queueStatusFilter).toHaveValue('IN_REVIEW')
    expect(queueStatusFilter).toBeDisabled()
    expect(await screen.findByText('Human review item')).toBeInTheDocument()
    expect(screen.queryByText('Requester draft item')).not.toBeInTheDocument()
    expect(
      vi.mocked(fetch).mock.calls.some(([input]) =>
        String(input).includes('/api/requests/?ordering=-updated_at&status=IN_REVIEW'),
      ),
    ).toBe(true)
  })

  it('limits navigation and exposes policy tools to policy owners', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['POLICY_OWNER'] }
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Policy operations overview' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Policy Dashboard' })).toHaveAttribute('href', '#dashboard')
    expect(screen.getByRole('link', { name: 'Policy Workbench' })).toHaveAttribute('href', '#policies')
    expect(screen.getByRole('link', { name: 'Rule Testing' })).toHaveAttribute('href', '#rule-testing')
    expect(await screen.findByRole('heading', { name: 'Policy lifecycle overview' })).toBeInTheDocument()
    expect(screen.getByText('Owned policy metrics')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'All policy lifecycle overview' })).toBeInTheDocument()
    expect(screen.getByText('System policy metrics')).toBeInTheDocument()
    expect(screen.getAllByText('active policy logic').length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: 'Requests' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Review Queue' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Policy definition workbench' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Rule test console' })).toBeInTheDocument()
    expect(screen.getByText('Allowed values for policies and rules')).toBeInTheDocument()
    expect(screen.getByText('Policy domains')).toBeInTheDocument()
    expect(screen.getByText('Purchase categories')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit for publication' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Archive version' })).not.toBeInTheDocument()
  })

  it('keeps rule testing hidden from policy approvers', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['POLICY_APPROVER'] }
    createdPolicyVersion = {
      ...mockPolicyVersions[0],
      id: 702,
      version_number: 3,
      status: 'IN_REVIEW',
      effective_from: null,
      change_summary: 'Submitted threshold changes for publication.',
      rules_count: 1,
    }
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Policy operations overview' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Policy Dashboard' })).toHaveAttribute('href', '#dashboard')
    expect(await screen.findByRole('heading', { name: 'Policy approval queue' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Policy Approval' })).toHaveAttribute('href', '#policies')
    expect(screen.queryByRole('link', { name: 'Rule Testing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Requests' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Policy lifecycle overview' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'All policy lifecycle overview' })).not.toBeInTheDocument()
    expect(screen.queryByText('Policy signals')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Top fired rules' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Rule playground' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Request intake and review workspace' })).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Submitted policy versions' })).toBeInTheDocument()
    expect(screen.getByText('Submitted threshold changes for publication.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish approved version' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Reject version' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Create policy' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create rule' })).not.toBeInTheDocument()
  })

  it('publishes submitted policy versions as a policy approver', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['POLICY_APPROVER'] }
    createdPolicyVersion = {
      ...mockPolicyVersions[0],
      id: 702,
      version_number: 3,
      status: 'IN_REVIEW',
      effective_from: null,
      change_summary: 'Submitted threshold changes for publication.',
      rules_count: 1,
    }
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('button', { name: 'Publish approved version' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Publish approved version' }))

    expect(await screen.findByText('Policy version published.')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          String(input) === '/api/policy-versions/702/publish/' && init?.method === 'POST',
      ),
    ).toBe(true)
  })

  it('rejects submitted policy versions as a policy approver', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['POLICY_APPROVER'] }
    createdPolicyVersion = {
      ...mockPolicyVersions[0],
      id: 702,
      version_number: 3,
      status: 'IN_REVIEW',
      effective_from: null,
      change_summary: 'Submitted threshold changes for publication.',
      rules_count: 1,
    }
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('button', { name: 'Reject version' })).toBeEnabled()

    fireEvent.change(screen.getByLabelText('Reject reason'), {
      target: { value: 'Missing approval evidence.' },
    })
    await user.click(screen.getByRole('button', { name: 'Reject version' }))

    expect(await screen.findByText('Policy version rejected and archived.')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    const rejectCall = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input) === '/api/policy-versions/702/reject/' && init?.method === 'POST',
    )
    expect(rejectCall).toBeDefined()
    expect(JSON.parse(String(rejectCall?.[1]?.body))).toMatchObject({
      reason: 'Missing approval evidence.',
    })
  })

  it('unarchives archived policy versions as a policy approver with a comment', async () => {
    currentSessionUser = { ...ownerUser, role_codes: ['POLICY_APPROVER'] }
    createdPolicyVersion = {
      ...mockPolicyVersions[0],
      id: 702,
      version_number: 3,
      status: 'ARCHIVED',
      effective_from: null,
      effective_to: '2026-06-04T10:00:00Z',
      change_summary: 'Archived version requiring restoration.',
      rules_count: 1,
    }
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByLabelText('Unarchive comment')).toBeInTheDocument()
    expect(screen.queryByLabelText('Reject reason')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Archive selected version' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Unarchive selected version' })).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Unarchive comment'), {
      target: { value: 'Restoring after policy owner supplied evidence.' },
    })
    expect(screen.getByRole('button', { name: 'Unarchive selected version' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Unarchive selected version' }))

    expect(await screen.findByText('Policy version unarchived for review.')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    const unarchiveCall = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input) === '/api/policy-versions/702/unarchive/' && init?.method === 'POST',
    )
    expect(unarchiveCall).toBeDefined()
    expect(JSON.parse(String(unarchiveCall?.[1]?.body))).toMatchObject({
      comment: 'Restoring after policy owner supplied evidence.',
    })
  })

  it('tracks request intake draft and missing submit fields', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('option', { name: /Ada Owner/i })

    expect(screen.getByRole('heading', { name: 'New request intake' })).toBeInTheDocument()
    expect(screen.getByText('11 fields missing')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Request title'), 'SOC 2 audit renewal')

    expect(screen.getByText('10 fields missing')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Submit for evaluation' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cannot submit yet. Complete 10 required fields first.',
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Complete required fields')
    
    const typeInput = screen.getByLabelText(/Request type/)
    expect(typeInput.closest('label')).toHaveClass('field-invalid')

    await user.click(screen.getByRole('button', { name: 'Save draft' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Draft saved in backend as request #101.',
    )
  })

  it('adds personal data requirements when the request needs privacy review', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('option', { name: /Ada Owner/i })

    expect(screen.getByLabelText('Data categories')).toBeDisabled()

    await user.click(screen.getByLabelText(/Vendor processes personal data/i))

    expect(screen.getByLabelText('Data categories')).toBeEnabled()
    expect(screen.getByText('14 fields missing')).toBeInTheDocument()
    expect(screen.getByText('data_categories')).toBeInTheDocument()
    expect(screen.getAllByText('has_dpa').length).toBeGreaterThan(0)
  })

  it('saves a complete request and submits it for backend evaluation', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('option', { name: /Ada Owner/i })

    fillRequiredRequestFields()
    await user.click(screen.getByRole('button', { name: 'Submit for evaluation' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Request #101 evaluated. Status: AUTO_APPROVED, decision: APPROVED.',
    )
    expect(screen.getByLabelText('Latest API result')).toHaveTextContent('Request #101')
    expect((await screen.findAllByText('REQ-101')).length).toBeGreaterThan(0)

    const fetchMock = vi.mocked(fetch)
    const createCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/requests/' && init?.method === 'POST',
    )
    const submitCall = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input) === '/api/requests/101/submit/' && init?.method === 'POST',
    )
    expect(createCall).toBeDefined()
    expect(submitCall).toBeDefined()
    expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({
      business_owner_id: ownerUser.id,
      title: 'Acme Analytics renewal',
    })
  }, 10_000)

  it('logs into the backend session when no session exists', async () => {
    currentSessionUser = null
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByLabelText('Username')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Username'), 'admin')
    await user.type(screen.getByLabelText('Password'), 'PolicyChecker123!')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('option', { name: /Ada Owner/i })).toBeInTheDocument()
    expect(screen.getAllByText('ADMIN').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled()

    const fetchMock = vi.mocked(fetch)
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) => String(input) === '/api/auth/login/' && init?.method === 'POST',
      ),
    ).toBe(true)
  })

  it('loads policies and runs the rule playground', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect((await screen.findAllByText('Purchase approval policy')).length).toBeGreaterThan(0)
    expect(
      (await screen.findAllByText('SaaS above 5,000 EUR requires Procurement review')).length,
    ).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Run rules' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Decision: REQUIRES_REVIEW',
    )
    expect(screen.getByRole('status')).toHaveTextContent('1 rules tested')
    expect(screen.getByRole('status')).toHaveTextContent('PROCUREMENT_MANAGER')

    const fetchMock = vi.mocked(fetch)
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) => String(input) === '/api/rules/test/' && init?.method === 'POST',
      ),
    ).toBe(true)
  })

  it('expands policy rows to show rules on demand', async () => {
    ruleItems = allMockRules
    const user = userEvent.setup()
    render(<App />)

    expect(
      screen.queryByRole('button', {
        name: `Load rule ${allMockRules[0]!.name}`,
      }),
    ).not.toBeInTheDocument()

    await user.click(
      await screen.findByRole('button', { name: 'Show rules for Purchase approval policy' }),
    )

    expect(
      await screen.findByRole('button', {
        name: `Load rule ${allMockRules[0]!.name}`,
      }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('button', {
        name: `Load rule ${allMockRules[1]!.name}`,
      }),
    ).toBeInTheDocument()
  })

  it('creates policy drafts, versions and rules from the workbench', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByRole('heading', { name: 'Policy lifecycle' })
    fireEvent.change(screen.getByLabelText('Policy name'), {
      target: { value: 'Vendor risk exception policy' },
    })
    await user.click(screen.getByRole('button', { name: 'Create policy' }))

    expect(await screen.findByText('Policy draft created.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Create next draft version' }))

    expect(await screen.findByText('Draft version v3 created.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rule name'), {
      target: { value: 'Security questionnaire blocker' },
    })
    fireEvent.change(screen.getByLabelText('Reason', { selector: 'textarea' }), {
      target: { value: 'Security questionnaire is required for SaaS purchases.' },
    })
    fireEvent.change(screen.getByLabelText('Condition JSON'), {
      target: {
        value: JSON.stringify({
          conditions: [{ field: 'category', operator: 'equals', value: 'SAAS' }],
        }),
      },
    })
    fireEvent.change(screen.getByLabelText('Effect JSON'), {
      target: {
        value: JSON.stringify([
          { type: 'REQUIRE_REVIEW', approver: 'PROCUREMENT_MANAGER' },
        ]),
      },
    })
    await user.click(screen.getByRole('button', { name: 'Create rule' }))

    expect(await screen.findByText('Rule created.')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) => String(input) === '/api/policies/' && init?.method === 'POST',
      ),
    ).toBe(true)
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          String(input) === '/api/policies/501/create_version/' && init?.method === 'POST',
      ),
    ).toBe(true)

    const ruleCreateCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/rules/' && init?.method === 'POST',
    )
    expect(ruleCreateCall).toBeDefined()
    expect(JSON.parse(String(ruleCreateCall?.[1]?.body))).toMatchObject({
      name: 'Security questionnaire blocker',
      policy_version_id: '702',
    })
  })

  it('imports rules into a draft policy version', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByRole('heading', { name: 'Rule import/export' })
    await user.click(screen.getByRole('button', { name: 'Create next draft version' }))
    expect(await screen.findByText('Draft version v3 created.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Import JSON'), {
      target: {
        value: JSON.stringify({
          rules: [
            {
              name: 'Imported procurement review',
              description: 'Imported from JSON.',
              severity: 'WARNING',
              condition_joiner: 'ALL',
              condition: {
                conditions: [{ field: 'category', operator: 'equals', value: 'SAAS' }],
              },
              effect: [{ type: 'REQUIRE_REVIEW', approver: 'PROCUREMENT_MANAGER' }],
              reason: 'Imported SaaS rule.',
              enabled: true,
              priority: 42,
            },
          ],
        }),
      },
    })
    await user.click(screen.getByRole('button', { name: 'Import rules' }))

    expect(await screen.findByText('Imported 1 rules.')).toBeInTheDocument()
    const importCall = vi.mocked(fetch).mock.calls.find(
      ([input, init]) => String(input) === '/api/rules/import/' && init?.method === 'POST',
    )
    expect(importCall).toBeDefined()
    expect(JSON.parse(String(importCall?.[1]?.body))).toMatchObject({
      policy_version_id: '702',
      rules: [{ name: 'Imported procurement review' }],
    })
  })

  it('submits a manual review decision for the selected request', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByText('Reviewer decision')).toBeInTheDocument()
    await screen.findByRole('option', { name: /dpa.pdf/i })
    await user.selectOptions(screen.getByLabelText('New decision'), 'APPROVE_WITH_EXCEPTION')
    fireEvent.change(screen.getByLabelText('Exception approver'), {
      target: { value: ownerUser.id },
    })
    await user.selectOptions(screen.getByLabelText('Optional attachment'), 'attachment-88')
    await user.selectOptions(screen.getAllByLabelText('Comment visibility')[0], 'INTERNAL')
    fireEvent.change(screen.getByLabelText('Reason', { selector: 'input' }), {
      target: { value: 'Reviewer exception approval' },
    })
    fireEvent.change(screen.getByLabelText('Reviewer comment'), {
      target: { value: 'Approved as a controlled exception.' },
    })
    await user.click(screen.getByRole('button', { name: 'Save manual decision' }))

    expect(await screen.findByText('Review decision saved and audited.')).toBeInTheDocument()
    expect(screen.getByText('Status: APPROVED_WITH_EXCEPTION')).toBeInTheDocument()
    expect(screen.getByText('Decision: APPROVED')).toBeInTheDocument()

    const fetchMock = vi.mocked(fetch)
    const reviewCall = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input) === '/api/requests/88/review/' && init?.method === 'POST',
    )
    expect(reviewCall).toBeDefined()
    expect(JSON.parse(String(reviewCall?.[1]?.body))).toMatchObject({
      action: 'APPROVE_WITH_EXCEPTION',
      approved_by_id: ownerUser.id,
      attachment_id: 'attachment-88',
      comment: 'Approved as a controlled exception.',
      visibility: 'INTERNAL',
    })
    expect(await screen.findByText('Manual override history')).toBeInTheDocument()
    expect(screen.getByText('Reviewer exception approval')).toBeInTheDocument()
  })
})

function fillRequiredRequestFields() {
  fireEvent.change(screen.getByLabelText('Request title'), {
    target: { value: 'Acme Analytics renewal' },
  })
  fireEvent.change(screen.getByLabelText('Request type'), {
    target: { value: 'NEW_SOFTWARE' },
  })
  fireEvent.change(screen.getByPlaceholderText(/What is being purchased/i), {
    target: { value: 'Annual analytics platform subscription for campaign reporting.' },
  })
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'SAAS' } })
  fireEvent.change(screen.getByLabelText('Annual cost'), { target: { value: '8000' } })
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'EUR' } })
  fireEvent.change(screen.getByLabelText('Department'), { target: { value: 'Marketing' } })
  fireEvent.change(screen.getByLabelText('Business owner'), {
    target: { value: ownerUser.id },
  })
  fireEvent.change(screen.getByLabelText('Vendor name'), {
    target: { value: 'Acme Analytics' },
  })
  fireEvent.change(screen.getByLabelText('Vendor country'), { target: { value: 'US' } })
  fireEvent.change(screen.getByLabelText('Justification'), {
    target: { value: 'Needed for campaign reporting and renewal continuity.' },
  })
}

async function mockApiFetch(input: RequestInfo | URL, init?: RequestInit) {
  const url = String(input)
  const method = init?.method ?? 'GET'

  if (url === '/api/auth/me/' && method === 'GET') {
    return currentSessionUser
      ? jsonResponse(currentSessionUser)
      : jsonResponse({ detail: 'Authentication credentials were not provided.' }, 403)
  }

  if (url === '/api/auth/login/' && method === 'POST') {
    currentSessionUser = ownerUser
    return jsonResponse({ user: ownerUser })
  }

  if (url === '/api/auth/logout/' && method === 'POST') {
    currentSessionUser = null
    return Promise.resolve(new Response(null, { status: 204 }))
  }

  if (url === '/api/users/' && method === 'GET') {
    return jsonResponse([ownerUser])
  }

  if (url === '/api/admin/users/' && method === 'GET') {
    return jsonResponse({
      count: 1,
      next: null,
      previous: null,
      results: [mockAdminUser],
    })
  }

  if (url === '/api/admin/users/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse(
      {
        ...mockAdminUser,
        ...payload,
        id: 'admin-user-created',
        password: undefined,
      },
      201,
    )
  }

  if (url.match(/^\/api\/admin\/users\/[^/]+\/$/) && method === 'PATCH') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse({ ...mockAdminUser, ...payload })
  }

  if (url === '/api/admin/roles/' && method === 'GET') {
    return jsonResponse({
      count: mockAdminRoles.length,
      next: null,
      previous: null,
      results: mockAdminRoles,
    })
  }

  if (url === '/api/admin/roles/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse({ ...mockAdminRoles[0], ...payload, id: 'role-created' }, 201)
  }

  if (url.match(/^\/api\/admin\/roles\/[^/]+\/$/) && method === 'PATCH') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse({ ...mockAdminRoles[0], ...payload })
  }

  if (url === '/api/admin/domain-dictionaries/' && method === 'GET') {
    return jsonResponse({
      count: mockDomainDictionaryEntries.length,
      next: null,
      previous: null,
      results: mockDomainDictionaryEntries,
    })
  }

  if (url === '/api/admin/domain-dictionaries/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse({ ...mockDomainDictionaryEntries[0], ...payload, id: 'dictionary-created' }, 201)
  }

  if (url.match(/^\/api\/admin\/domain-dictionaries\/[^/]+\/$/) && method === 'PATCH') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse({ ...mockDomainDictionaryEntries[0], ...payload })
  }

  if (url === '/api/admin/system-configuration/' && method === 'GET') {
    return jsonResponse({
      count: mockSystemConfigurations.length,
      next: null,
      previous: null,
      results: mockSystemConfigurations,
    })
  }

  if (url === '/api/admin/system-configuration/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse({ ...mockSystemConfigurations[0], ...payload, id: 'config-created' }, 201)
  }

  if (url.match(/^\/api\/admin\/system-configuration\/[^/]+\/$/) && method === 'PATCH') {
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    return jsonResponse({ ...mockSystemConfigurations[0], ...payload })
  }

  if (url === '/api/dashboard/summary/' && method === 'GET') {
    return jsonResponse(buildMockDashboardSummary())
  }

  if (url.startsWith('/api/audit/events/export/?') && method === 'GET') {
    return jsonResponse({
      generated_at: '2026-06-03T10:45:00Z',
      generated_by: ownerUser.id,
      count: auditEventItems.length,
      results: auditEventItems,
    })
  }

  if (url.startsWith('/api/audit/events/?') && method === 'GET') {
    return jsonResponse({
      count: auditEventItems.length,
      next: null,
      previous: null,
      results: auditEventItems,
    })
  }

  if (url === '/api/policies/' && method === 'GET') {
    return jsonResponse({
      count: mockPolicies.length,
      next: null,
      previous: null,
      results: mockPolicies,
    })
  }

  if (url === '/api/policies/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as {
      name: string
      description: string
      domain: string
    }
    return jsonResponse(
      {
        id: 777,
        ...payload,
        status: 'DRAFT',
        owner: ownerUser,
        current_version: {
          id: 778,
          version_number: 1,
          status: 'DRAFT',
          effective_from: null,
          effective_to: null,
        },
        versions_count: 1,
        rules_count: 0,
        created_at: '2026-06-03T10:30:00Z',
        updated_at: '2026-06-03T10:30:00Z',
      },
      201,
    )
  }

  if (url === '/api/policy-versions/' && method === 'GET') {
    const policyVersions = createdPolicyVersion
      ? [createdPolicyVersion, ...mockPolicyVersions]
      : mockPolicyVersions
    return jsonResponse({
      count: policyVersions.length,
      next: null,
      previous: null,
      results: policyVersions,
    })
  }

  if (url === '/api/policies/501/create_version/' && method === 'POST') {
    createdPolicyVersion = {
      ...mockPolicyVersions[0],
      id: 702,
      version_number: 3,
      status: 'DRAFT',
      effective_from: null,
      change_summary: 'Draft from workbench.',
      rules_count: 0,
    }
    return jsonResponse(createdPolicyVersion, 201)
  }

  if (url === '/api/policies/501/archive/' && method === 'POST') {
    return jsonResponse({ ...mockPolicies[0], status: 'ARCHIVED' })
  }

  const policyVersionActionMatch = url.match(
    /^\/api\/policy-versions\/(\d+)\/(submit_for_review|publish|reject|archive|unarchive)\/$/,
  )
  if (policyVersionActionMatch && method === 'POST') {
    const versionId = Number(policyVersionActionMatch[1])
    const action = policyVersionActionMatch[2]
    const status =
      action === 'submit_for_review'
        ? 'IN_REVIEW'
        : action === 'unarchive'
          ? 'IN_REVIEW'
        : action === 'publish'
          ? 'PUBLISHED'
          : action === 'reject'
            ? 'ARCHIVED'
          : 'ARCHIVED'
    const sourceVersion =
      createdPolicyVersion && createdPolicyVersion.id === versionId
        ? createdPolicyVersion
        : mockPolicyVersions[0]
    const updatedVersion = { ...sourceVersion, id: versionId, status }
    if (createdPolicyVersion && createdPolicyVersion.id === versionId) {
      createdPolicyVersion = updatedVersion
    }
    return jsonResponse(updatedVersion)
  }

  if (url === '/api/rules/' && method === 'GET') {
    return jsonResponse({
      count: ruleItems.length,
      next: null,
      previous: null,
      results: ruleItems,
    })
  }

  if (url.startsWith('/api/rules/export/') && method === 'GET') {
    return jsonResponse({
      schema_version: 1,
      exported_at: '2026-06-03T10:50:00Z',
      exported_by: ownerUser.id,
      count: ruleItems.length,
      rules: ruleItems.map((rule) => ({
        name: rule.name,
        description: rule.description,
        severity: rule.severity,
        condition_joiner: rule.condition_joiner,
        condition: rule.condition,
        effect: rule.effect,
        reason: rule.reason,
        enabled: rule.enabled,
        priority: rule.priority,
      })),
    })
  }

  if (url === '/api/rules/import/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as {
      policy_version_id: string
      rules: Array<Record<string, unknown>>
    }
    return jsonResponse(
      {
        imported_count: payload.rules.length,
        policy_version_id: payload.policy_version_id,
        rules: payload.rules.map((rule, index) => ({
          ...mockRules[0],
          ...rule,
          id: `imported-rule-${index}`,
          policy_version: {
            id: payload.policy_version_id,
            policy_name: 'Purchase approval policy',
            version_number: 3,
            status: 'DRAFT',
          },
        })),
      },
      201,
    )
  }

  if (url === '/api/rules/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body))
    return jsonResponse(
      {
        id: 902,
        ...payload,
        policy_version: {
          id: payload.policy_version_id,
          policy_name: 'Purchase approval policy',
          version_number: 3,
          status: 'DRAFT',
        },
        created_at: '2026-06-03T10:35:00Z',
        updated_at: '2026-06-03T10:35:00Z',
      },
      201,
    )
  }

  const ruleDetailMatch = url.match(/^\/api\/rules\/(\d+)\/$/)
  if (ruleDetailMatch && method === 'PATCH') {
    const payload = JSON.parse(String(init?.body))
    return jsonResponse({
      ...mockRules[0],
      ...payload,
      id: Number(ruleDetailMatch[1]),
      policy_version: mockRules[0].policy_version,
    })
  }

  if (ruleDetailMatch && method === 'DELETE') {
    return Promise.resolve(new Response(null, { status: 204 }))
  }

  if (url === '/api/rules/test/' && method === 'POST') {
    return jsonResponse({
      decision: 'REQUIRES_REVIEW',
      matched_rules: [
        {
          rule_name: 'SaaS above 5,000 EUR requires Procurement review',
          matched: true,
        },
      ],
      unmatched_rules: [],
      missing_fields: [],
      required_approvers: ['PROCUREMENT_MANAGER'],
      reasons: ['SaaS purchases above 5,000 EUR require Procurement review.'],
      next_steps: ['Obtain Procurement approval.'],
      reason_codes: [],
      risk_points: 0,
      facts: { category: 'SAAS', annual_cost: 8000 },
      applied_policy_versions: [
        {
          policy_name: 'Purchase approval policy',
          policy_version: 'v2',
          policy_version_id: '701',
        },
      ],
      rules_tested: 1,
    })
  }

  if (url.startsWith('/api/requests/?') && method === 'GET') {
    const filteredRequests = filterMockRequests(url)
    return jsonResponse({
      count: filteredRequests.length,
      next: null,
      previous: null,
      results: filteredRequests,
    })
  }

  const detailMatch = url.match(/^\/api\/requests\/([^/]+)\/$/)
  if (detailMatch && method === 'GET') {
    const requestId = detailMatch[1]
    const request = requestListItems.find((item) => item.id === requestId)
    return request
      ? jsonResponse(request)
      : jsonResponse({ detail: 'Not found.' }, 404)
  }

  if (detailMatch && method === 'PATCH') {
    const requestId = detailMatch[1]
    const request = requestListItems.find((item) => item.id === requestId)
    if (!request) {
      return jsonResponse({ detail: 'Not found.' }, 404)
    }

    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>
    const updatedRequest = {
      ...request,
      ...payload,
      annual_cost:
        payload.annual_cost === null || payload.annual_cost === undefined
          ? null
          : String(payload.annual_cost),
      business_owner: payload.business_owner_id ? ownerUser : null,
      updated_at: '2026-06-03T10:55:00Z',
    } as MockRequest
    requestListItems = [
      updatedRequest,
      ...requestListItems.filter((item) => item.id !== updatedRequest.id),
    ]

    return jsonResponse(updatedRequest)
  }

  const commentsMatch = url.match(/^\/api\/requests\/([^/]+)\/comments\/$/)
  if (commentsMatch && method === 'GET') {
    return jsonResponse(
      commentItems.filter((comment) => comment.request === commentsMatch[1]),
    )
  }

  if (commentsMatch && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as {
      body: string
      visibility: 'PUBLIC' | 'INTERNAL'
    }
    const comment = buildMockComment({
      id: `comment-${commentItems.length + 1}`,
      request: commentsMatch[1],
      body: payload.body,
      visibility: payload.visibility,
      created_at: '2026-06-03T10:20:00Z',
      updated_at: '2026-06-03T10:20:00Z',
    })
    commentItems = [...commentItems, comment]
    auditEventItems = [
      buildMockAuditEvent({
        id: `audit-comment-${comment.id}`,
        action: 'REQUEST_COMMENTED',
        metadata: { comment_id: comment.id, visibility: comment.visibility },
      }),
      ...auditEventItems,
    ]
    return jsonResponse(comment, 201)
  }

  const attachmentsMatch = url.match(/^\/api\/requests\/([^/]+)\/attachments\/$/)
  if (attachmentsMatch && method === 'GET') {
    return jsonResponse(
      attachmentItems.filter((attachment) => attachment.request === attachmentsMatch[1]),
    )
  }

  if (attachmentsMatch && method === 'POST') {
    const attachment = buildMockAttachment({
      id: `attachment-${attachmentItems.length + 1}`,
      request: attachmentsMatch[1],
      original_filename: 'uploaded-document.txt',
      description: 'Uploaded from test.',
    })
    attachmentItems = [attachment, ...attachmentItems]
    return jsonResponse(attachment, 201)
  }

  const overridesMatch = url.match(/^\/api\/requests\/([^/]+)\/overrides\/$/)
  if (overridesMatch && method === 'GET') {
    return jsonResponse(
      overrideItems.filter((override) => override.request === overridesMatch[1]),
    )
  }

  const evaluationsMatch = url.match(/^\/api\/requests\/([^/]+)\/evaluations\/$/)
  if (evaluationsMatch && method === 'GET') {
    return jsonResponse(evaluationItems)
  }

  if (url === '/api/requests/' && method === 'POST') {
    const draftRequest = buildMockRequest({
      id: '101',
      title: 'Acme Analytics renewal',
      status: 'DRAFT',
      decision: null,
      latest_evaluation: null,
    })
    requestListItems = [draftRequest, ...requestListItems]

    return jsonResponse(
      draftRequest,
      201,
    )
  }

  if (url === '/api/requests/101/submit/' && method === 'POST') {
    const submittedRequest = buildMockRequest({
      id: '101',
      title: 'Acme Analytics renewal',
      status: 'AUTO_APPROVED',
      decision: 'APPROVED',
      latest_evaluation: {
        id: 'eval-101',
        decision: 'APPROVED',
        evaluated_at: '2026-06-03T10:00:00Z',
        duration_ms: 18,
        input_snapshot: { category: 'SAAS', annual_cost: 8000 },
        applied_policy_versions: ['Purchase approval policy v2'],
        result_snapshot: { reasons: ['All rules passed'] },
        rule_matches: [],
      },
    })
    requestListItems = [
      submittedRequest,
      ...requestListItems.filter((request) => request.id !== submittedRequest.id),
    ]
    evaluationItems = submittedRequest.latest_evaluation
      ? [submittedRequest.latest_evaluation]
      : evaluationItems

    return jsonResponse(submittedRequest)
  }

  if (url === '/api/requests/88/submit/' && method === 'POST') {
    const submittedRequest = buildMockRequest({
      id: '88',
      title: requestListItems.find((request) => request.id === '88')?.title ?? 'DPA follow-up request',
      status: 'IN_REVIEW',
      decision: 'REQUIRES_REVIEW',
      latest_evaluation: {
        id: 'eval-88-resubmitted',
        decision: 'REQUIRES_REVIEW',
        evaluated_at: '2026-06-03T10:40:00Z',
        duration_ms: 19,
        input_snapshot: { category: 'SAAS', dpa_document: true },
        applied_policy_versions: ['Personal data processing policy v1'],
        result_snapshot: {
          missing_fields: [],
          required_approvers: ['PROCUREMENT_MANAGER', 'DPO'],
        },
        rule_matches: [],
      },
    })
    requestListItems = [
      submittedRequest,
      ...requestListItems.filter((request) => request.id !== submittedRequest.id),
    ]
    evaluationItems = submittedRequest.latest_evaluation
      ? [submittedRequest.latest_evaluation, ...evaluationItems]
      : evaluationItems

    return jsonResponse(submittedRequest)
  }

  if (url === '/api/requests/88/review/' && method === 'POST') {
    const payload = JSON.parse(String(init?.body)) as {
      action: string
      approved_by_id?: string
      attachment_id?: string | null
      comment: string
      reason?: string
      visibility?: 'PUBLIC' | 'INTERNAL'
    }
    const reviewedStatus =
      payload.action === 'APPROVE_WITH_EXCEPTION'
        ? 'APPROVED_WITH_EXCEPTION'
        : payload.action === 'REJECT'
          ? 'REJECTED'
          : payload.action === 'REQUEST_INFORMATION'
            ? 'NEEDS_INFORMATION'
            : 'APPROVED'
    const reviewedDecision =
      payload.action === 'REJECT'
        ? 'REJECTED'
        : payload.action === 'REQUEST_INFORMATION'
          ? 'MISSING_INFORMATION'
          : 'APPROVED'
    const reviewedRequest = buildMockRequest({
      id: '88',
      title: 'Backend procurement queue item',
      status: reviewedStatus,
      decision: reviewedDecision,
    })
    requestListItems = [
      reviewedRequest,
      ...requestListItems.filter((request) => request.id !== reviewedRequest.id),
    ]
    overrideItems = [
      buildMockOverride({
        request: '88',
        original_decision: 'REQUIRES_REVIEW',
        new_decision: reviewedDecision,
        reason: payload.reason || payload.action,
        comment: payload.comment,
        attachment: payload.attachment_id
          ? {
              id: payload.attachment_id,
              original_filename: 'dpa.pdf',
              attachment_type: 'DPA',
            }
          : null,
      }),
      ...overrideItems,
    ]
    commentItems = [
      buildMockComment({
        id: 'comment-review-88',
        request: '88',
        body: payload.comment,
        visibility: payload.visibility ?? 'PUBLIC',
      }),
      ...commentItems,
    ]

    return jsonResponse(reviewedRequest)
  }

  return jsonResponse({ detail: `Unexpected ${method} ${url}` }, 500)
}

function filterMockRequests(url: string) {
  const params = new URL(url, 'http://testserver').searchParams
  let requests = requestListItems

  for (const field of ['status', 'category', 'urgency'] as const) {
    const value = params.get(field)
    if (value) {
      requests = requests.filter((request) => request[field] === value)
    }
  }

  const vendor = params.get('vendor')?.toLowerCase()
  if (vendor) {
    requests = requests.filter((request) =>
      request.vendor_name.toLowerCase().includes(vendor),
    )
  }

  if (params.get('missing_information') === 'true') {
    requests = requests.filter((request) => request.status === 'NEEDS_INFORMATION')
  }

  return requests
}

function buildMockComment(overrides: Partial<MockComment> = {}): MockComment {
  return {
    id: 'comment-88',
    request: '88',
    author: ownerUser,
    visibility: 'PUBLIC',
    body: 'Please upload the DPA document before approval.',
    created_at: '2026-06-03T09:05:00Z',
    updated_at: '2026-06-03T09:05:00Z',
    ...overrides,
  }
}

function buildMockAttachment(overrides: Partial<MockAttachment> = {}): MockAttachment {
  return {
    id: 'attachment-88',
    request: '88',
    uploaded_by: ownerUser,
    attachment_type: 'DPA',
    original_filename: 'dpa.pdf',
    content_type: 'application/pdf',
    size_bytes: 2048,
    description: 'Signed DPA from vendor.',
    file_url: '/media/request_attachments/dpa.pdf',
    created_at: '2026-06-03T09:10:00Z',
    updated_at: '2026-06-03T09:10:00Z',
    ...overrides,
  }
}

function buildMockOverride(overrides: Partial<MockOverride> = {}): MockOverride {
  return {
    id: 'override-88',
    request: '88',
    evaluation_id: 'eval-88',
    original_decision: 'REQUIRES_REVIEW',
    new_decision: 'APPROVED',
    reason: 'Reviewer approval',
    comment: 'Approved after validating business justification.',
    created_by: ownerUser,
    approved_by: ownerUser,
    attachment: null,
    created_at: '2026-06-03T10:30:00Z',
    updated_at: '2026-06-03T10:30:00Z',
    ...overrides,
  }
}

function buildMockAuditEvent(overrides: Partial<MockAuditEvent> = {}): MockAuditEvent {
  return {
    id: 'audit-88',
    action: 'REQUEST_EVALUATED',
    resource_type: 'PolicyEvaluation',
    resource_id: 'eval-88',
    request_id: '88',
    request_title: 'Backend procurement queue item',
    actor: ownerUser,
    metadata: {
      decision: 'REQUIRES_REVIEW',
      request_status: 'IN_REVIEW',
    },
    occurred_at: '2026-06-03T09:01:00Z',
    ...overrides,
  }
}

function buildMockEvaluation(overrides: Partial<MockEvaluation> = {}): MockEvaluation {
  const evaluation = buildMockRequest({}).latest_evaluation
  if (!evaluation) {
    throw new Error('Default mock request must include a latest evaluation.')
  }

  return { ...evaluation, ...overrides }
}

function buildMockDashboardSummary() {
  const totalRequests = requestListItems.length
  const autoApproved = requestListItems.filter(
    (request) => request.status === 'AUTO_APPROVED',
  ).length
  const needsReview = requestListItems.filter(
    (request) => request.status === 'IN_REVIEW',
  ).length
  const highUrgencyReview = requestListItems.filter(
    (request) => request.status === 'IN_REVIEW' && request.urgency === 'HIGH',
  ).length
  const missingInformation = requestListItems.filter(
    (request) => request.status === 'NEEDS_INFORMATION',
  ).length
  const rejected = requestListItems.filter((request) => request.status === 'REJECTED').length
  const automationRate = totalRequests === 0 ? 0 : Math.round((autoApproved / totalRequests) * 100)

  return {
    generated_at: '2026-06-03T10:00:00Z',
    scope: 'visible_requests',
    total_requests: totalRequests,
    created_last_7_days: totalRequests,
    auto_approved: autoApproved,
    automation_rate: automationRate,
    needs_review: needsReview,
    rejected,
    high_urgency_review: highUrgencyReview,
    missing_information: missingInformation,
    average_decision_time_hours: null,
    top_missing_field: null,
    top_missing_fields: [],
    top_fired_rules: [
      {
        rule_name: 'Dashboard rule signal',
        fired_count: 3,
      },
      {
        rule_name: 'DPA evidence required',
        fired_count: 1,
      },
    ],
    total_policies: 4,
    policies_created_last_7_days: 1,
    draft_policy_versions: 2,
    policy_versions_in_review: 1,
    published_policy_versions: 3,
    archived_policy_versions: 1,
    total_rules: ruleItems.length,
    enabled_rules: ruleItems.filter((rule) => rule.enabled).length,
    global_total_policies: 8,
    global_policies_created_last_7_days: 2,
    global_draft_policy_versions: 3,
    global_policy_versions_in_review: 2,
    global_published_policy_versions: 5,
    global_archived_policy_versions: 2,
    global_total_rules: ruleItems.length + 4,
    global_enabled_rules: ruleItems.filter((rule) => rule.enabled).length + 3,
    cards: [
      {
        label: 'Created requests',
        value: String(totalRequests),
        trend: `+${totalRequests} last 7 days`,
        tone: 'blue',
      },
      {
        label: 'Auto approved',
        value: String(autoApproved),
        trend: `${automationRate}% automation`,
        tone: 'green',
      },
      {
        label: 'Needs review',
        value: String(needsReview),
        trend: `${highUrgencyReview} high urgency`,
        tone: 'amber',
      },
      {
        label: 'Missing info',
        value: String(missingInformation),
        trend: 'No missing fields',
        tone: 'red',
      },
      {
        label: 'Rejected',
        value: String(rejected),
        trend: 'manual or deterministic rejects',
        tone: 'red',
      },
      {
        label: 'Avg decision time',
        value: 'n/a',
        trend: 'submission to evaluation',
        tone: 'blue',
      },
    ],
    policy_cards: [
      {
        label: 'Policies',
        value: '4',
        trend: '+1 last 7 days',
        tone: 'blue',
      },
      {
        label: 'Draft versions',
        value: '2',
        trend: 'editable rule scope',
        tone: 'amber',
      },
      {
        label: 'In review',
        value: '1',
        trend: 'waiting for approval',
        tone: 'amber',
      },
      {
        label: 'Published versions',
        value: '3',
        trend: 'active policy logic',
        tone: 'green',
      },
      {
        label: 'Rule definitions',
        value: String(ruleItems.length),
        trend: `${ruleItems.filter((rule) => rule.enabled).length} enabled`,
        tone: 'blue',
      },
      {
        label: 'Archived versions',
        value: '1',
        trend: 'retained history',
        tone: 'red',
      },
    ],
    global_policy_cards: [
      {
        label: 'Policies',
        value: '8',
        trend: '+2 last 7 days',
        tone: 'blue',
      },
      {
        label: 'Draft versions',
        value: '3',
        trend: 'editable rule scope',
        tone: 'amber',
      },
      {
        label: 'In review',
        value: '2',
        trend: 'waiting for approval',
        tone: 'amber',
      },
      {
        label: 'Published versions',
        value: '5',
        trend: 'active policy logic',
        tone: 'green',
      },
      {
        label: 'Rule definitions',
        value: String(ruleItems.length + 4),
        trend: `${ruleItems.filter((rule) => rule.enabled).length + 3} enabled`,
        tone: 'blue',
      },
      {
        label: 'Archived versions',
        value: '2',
        trend: 'retained history',
        tone: 'red',
      },
    ],
  }
}

function buildMockRequest(overrides: Partial<MockRequest> = {}): MockRequest {
  return {
    id: '88',
    title: 'Backend procurement queue item',
    description: 'Annual observability platform renewal.',
    type: 'NEW_SOFTWARE',
    category: 'SAAS',
    annual_cost: '12500.00',
    currency: 'EUR',
    department: 'Engineering',
    vendor_name: 'Northstar Cloud',
    vendor_country: 'US',
    vendor_risk: 'MEDIUM',
    processes_personal_data: false,
    data_categories: [],
    data_classification: 'INTERNAL',
    has_dpa: null,
    personal_data_transfer_outside_eea: null,
    security_questionnaire_required: true,
    urgency: 'HIGH',
    justification: 'Required for production log retention.',
    input_data: { category: 'SAAS', annual_cost: 12500, vendor_country: 'US' },
    status: 'IN_REVIEW',
    decision: 'REQUIRES_REVIEW',
    requester: ownerUser,
    business_owner: ownerUser,
    budget_owner: null,
    created_at: '2026-06-03T08:00:00Z',
    updated_at: '2026-06-03T09:00:00Z',
    submitted_at: '2026-06-03T08:30:00Z',
    last_evaluated_at: '2026-06-03T09:00:00Z',
    missing_submit_fields: [],
    latest_evaluation: {
      id: 'eval-88',
      decision: 'REQUIRES_REVIEW',
      evaluated_at: '2026-06-03T09:00:00Z',
      duration_ms: 21,
      input_snapshot: { category: 'SAAS', annual_cost: 12500, vendor_country: 'US' },
      applied_policy_versions: ['Purchase approval policy v2'],
      result_snapshot: { required_approvers: ['Security', 'Finance'] },
      rule_matches: [
        {
          rule_name: 'SaaS above 5,000 EUR requires Procurement review',
          matched: true,
          reason: 'SaaS purchases above 5,000 EUR require Procurement review.',
          missing_fields: [],
          required_approvers: ['Security', 'Finance'],
          risk_points: 0,
          reason_codes: [],
          priority: 10,
        },
      ],
    },
    ...overrides,
  }
}

function jsonResponse(payload: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(payload), {
      headers: { 'Content-Type': 'application/json' },
      status,
    }),
  )
}
