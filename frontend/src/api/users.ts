import { apiRequest } from './http'

export type UserOption = {
  id: string
  username: string
  email: string
  first_name: string
  last_name: string
  role_codes: string[]
}

export function listUserOptions() {
  return apiRequest<UserOption[]>('/users/')
}
