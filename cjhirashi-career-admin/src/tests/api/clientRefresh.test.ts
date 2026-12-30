import { describe, it, expect, beforeEach } from 'vitest'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { axiosInstance } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'

describe('API Client: refresh rechazado', () => {
  const calls: string[] = []

  beforeEach(() => {
    calls.length = 0
    useAuthStore.setState({ accessToken: 'old', refreshToken: 'expired', user: null })
    axiosInstance.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      calls.push(config.url ?? '')
      // Tope: sin la exclusión, el interceptor se reintenta a sí mismo sin fin.
      const status = calls.length > 5 ? 418 : 401
      throw new AxiosError('rejected', String(status), config, null, {
        status,
        statusText: '',
        headers: {},
        config,
        data: {},
      })
    }
  })

  it('no vuelve a refrescar cuando es /auth/refresh el que responde 401', async () => {
    await expect(axiosInstance.get('/career/projects')).rejects.toBeDefined()

    expect(calls).toEqual(['/career/projects', '/auth/refresh'])
    expect(useAuthStore.getState().accessToken).toBeNull()
  })
})
