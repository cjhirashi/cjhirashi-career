import { axiosInstance } from './client'

export interface AgentKey {
  id: string
  label: string
  agent_id: string | null
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

/** Respuesta de la creación: el valor plano (`key`) viaja solo aquí, una vez. */
export interface CreatedAgentKey {
  id: string
  label: string
  key: string
  agent_id: string | null
  created_at: string
}

export const agentKeysApi = {
  list: async (): Promise<AgentKey[]> => (await axiosInstance.get<AgentKey[]>('/auth/agent-keys')).data,

  create: async (label: string, agentId?: string): Promise<CreatedAgentKey> => {
    const body = agentId ? { label, agent_id: agentId } : { label }
    return (await axiosInstance.post<CreatedAgentKey>('/auth/agent-keys', body)).data
  },

  revoke: async (id: string): Promise<void> => {
    await axiosInstance.delete(`/auth/agent-keys/${encodeURIComponent(id)}`)
  },
}
