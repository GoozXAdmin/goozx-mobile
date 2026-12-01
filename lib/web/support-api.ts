import { resolveGatewayApiBaseUrl } from "./api-base"

const BASE = resolveGatewayApiBaseUrl()

function getAuthHeaders(): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") : null
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: getAuthHeaders(),
    credentials: "include",
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.message ?? `POST ${path} failed with ${res.status}`)
  }
  return res.json()
}

export type SupportTicketCategory =
  | "technical"
  | "transaction"
  | "account"
  | "billing"
  | "other"

export type SupportTicketPriority = "low" | "medium" | "high" | "urgent"

export interface SupportTicketDetail {
  id: string
  subject: string
  category: SupportTicketCategory
  priority: SupportTicketPriority
  status: string
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
  customer_id: string | null
  created_at: string
  updated_at: string
  messages: Array<{
    id: string
    ticket_id: string
    sender_type: "customer" | "admin" | "system"
    sender_id: string | null
    body: string
    created_at: string
  }>
}

export const supportApi = {
  createContactTicket(body: {
    customer_id?: string
    contact_name?: string
    contact_email?: string
    contact_phone?: string
    subject: string
    category?: SupportTicketCategory
    priority?: SupportTicketPriority
    message: string
    channel?: string
    metadata?: any
  }): Promise<SupportTicketDetail> {
    return apiPost(`/support/contact`, body)
  },
}
