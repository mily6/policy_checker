import { apiRequest } from './http'
import type { UserSummary } from './requests'

export type AttachmentType =
  | 'DPA'
  | 'CONTRACT'
  | 'OFFER'
  | 'APPROVAL_MAIL'
  | 'SECURITY_QUESTIONNAIRE'
  | 'VENDOR_ASSESSMENT'
  | 'OTHER'

export type RequestAttachment = {
  id: string
  request: string
  uploaded_by: UserSummary
  attachment_type: AttachmentType
  original_filename: string
  content_type: string
  size_bytes: number
  description: string
  file_url: string | null
  created_at: string
  updated_at: string
}

export type RequestAttachmentPayload = {
  attachment_type: AttachmentType
  description: string
  file: File
}

export function listRequestAttachments(requestId: string) {
  return apiRequest<RequestAttachment[]>(`/requests/${requestId}/attachments/`)
}

export function createRequestAttachment(
  requestId: string,
  payload: RequestAttachmentPayload,
) {
  const formData = new FormData()
  formData.append('attachment_type', payload.attachment_type)
  formData.append('description', payload.description)
  formData.append('file', payload.file)

  return apiRequest<RequestAttachment>(`/requests/${requestId}/attachments/`, {
    body: formData,
    method: 'POST',
  })
}
