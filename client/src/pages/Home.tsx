import { useEffect } from 'react'
import { useAuth } from '../auth'
import { go, href } from '../router'
import { primary, secondary } from '../ui'
import { Brand } from '../brand'

export default function Home() {
  const { member, farmer } = useAuth()
  // Someone who is already signed in goes straight to their own home screen.
  useEffect(() => { if (member) go('/dashboard'); else if (farmer) go('/farmer') }, [member, farmer])

  return <section className="m-auto w-full max-w-[420px] text-center">
    <Brand size={96}/>
    <div className="mt-12 grid gap-3.5">
      <a href={href('/login')} className={`${primary} !min-h-14 text-base`}>Login</a>
      <a href={href('/register')} className={`${secondary} !min-h-14 text-base`}>Register</a>
    </div>
  </section>
}