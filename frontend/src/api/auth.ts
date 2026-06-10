import { apiRequest } from './http'
import { type UserOption } from './users'

export type LoginPayload = {
  username: string
  password: string
}

export type LoginResponse = {
  user: UserOption
}

export function getCurrentUser() {
  return apiRequest<UserOption>('/auth/me/')
}

export function login(payload: LoginPayload) {
  return apiRequest<LoginResponse>('/auth/login/', {
    body: JSON.stringify(payload),
    method: 'POST',
  })
}

export function logout() {
  return apiRequest<null>('/auth/logout/', { method: 'POST' })
}
