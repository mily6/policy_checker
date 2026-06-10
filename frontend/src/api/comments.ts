import { apiRequest } from './http'
import type { UserSummary } from './requests'

export type RequestComment = {
  id: string
  request: string
  author: UserSummary
  visibility: 'PUBLIC' | 'INTERNAL'
  body: string
  created_at: string
  updated_at: string
}

export type RequestCommentPayload = {
  body: string
  visibility: 'PUBLIC' | 'INTERNAL'
}

export function listRequestComments(requestId: string) {
  return apiRequest<RequestComment[]>(`/requests/${requestId}/comments/`)
}

export function createRequestComment(requestId: string, payload: RequestCommentPayload) {
  return apiRequest<RequestComment>(`/requests/${requestId}/comments/`, {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}
