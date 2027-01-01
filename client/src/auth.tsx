import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken, type Member } from './api'

export type FarmerSession = { farmerId: string; fullName: string; mobile: string; village: string; district: string; state: string; primaryCrop: string; photoUrl: string | null }
type SessionResponse = { role: 'member'; member: Member } | { role: 'farmer'; farmer: FarmerSession }

type Auth = {
  member: Member | null
  farmer: FarmerSession | null
  ready: boolean
  login: (email: string, password: string) => Promise<void>
  register: (fullName: string, email: string, password: string) => Promise<boolean>
  farmerLogin: (farmerId: string, mobile: string) => Promise<void>
  logout: () => void
  setFarmerPhoto: (url: string | null) => void
}
const Ctx = createContext<Auth>(null as unknown as Auth)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<Member | null>(null)
  const [farmer, setFarmer] = useState<FarmerSession | null>(null)
  const [ready, setReady] = useState(!getToken())

  useEffect(() => {
    if (getToken()) {
      api.get<SessionResponse>('/session')
        .then(s => { if (s.role === 'member') setMember(s.member); else setFarmer(s.farmer) })
        .catch(() => setToken(null))
        .finally(() => setReady(true))
    }
    const onLogout = () => { setMember(null); setFarmer(null) }
    window.addEventListener('harvest-logout', onLogout)
    return () => window.removeEventListener('harvest-logout', onLogout)
  }, [])

  const acceptMember = (r: { token: string; member: Member }) => { setToken(r.token); setFarmer(null); setMember(r.member) }
  const value: Auth = {
    member, farmer, ready,
    login: async (email, password) => acceptMember(await api.post('/admins/login', { email, password })),
    register: async (fullName, email, password) => { const r=await api.post<{token?:string;member?:Member;pending?:boolean;message?:string}>('/admins/register',{fullName,email,password}); if(r.pending)return false;if(!r.token||!r.member)throw new Error('Registration failed.');acceptMember({token:r.token,member:r.member});return true },
    farmerLogin: async (farmerId, mobile) => {
      const r = await api.post<{ token: string; farmer: FarmerSession }>('/farmer-auth/login', { farmerId, mobile })
      setToken(r.token); setMember(null); setFarmer(r.farmer)
    },
    logout: () => { setToken(null); setMember(null); setFarmer(null) },
    setFarmerPhoto: url => setFarmer(f => (f ? { ...f, photoUrl: url } : f)),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}