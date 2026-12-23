import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

// Sign in with the household account, then pick whose dashboard to show.
// Skips the picker when there's only one kid.
export default function AuthFlow({ onReady }) {
  const [screen, setScreen] = useState('check') // check | login | kids | error
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [kids, setKids] = useState([])
  const [pendingContext, setPendingContext] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) loadKids(session)
      else setScreen('login')
    })
  }, [])

  async function loadKids(session) {
    setLoading(true)
    const { data: member } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('user_id', session.user.id)
      .single()

    const { data: kidsData } = member
      ? await supabase.from('kids').select('*').eq('family_id', member.family_id).order('created_at')
      : { data: null }
    setLoading(false)

    if (!member || !kidsData?.length) {
      setError(member ? 'No kids are set up for this account yet.' : 'This account isn\'t linked to the family.')
      setScreen('error')
      return
    }
    if (kidsData.length === 1) {
      onReady({ session, kid: kidsData[0], familyId: member.family_id })
      return
    }
    setKids(kidsData)
    setPendingContext({ session, familyId: member.family_id })
    setScreen('kids')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase.auth.signInWithPassword({ email, password })
    if (err) { setError(err.message); setLoading(false); return }
    await loadKids(data.session)
  }

  async function signOut() {
    await supabase.auth.signOut()
    setError('')
    setScreen('login')
  }

  if (screen === 'check') {
    return (
      <div className="login-screen">
        <div className="stars-bg" />
        <div className="loading-text">🚀 Loading...</div>
      </div>
    )
  }

  if (screen === 'login') {
    return (
      <div className="login-screen">
        <div className="stars-bg" />
        <div className="login-card">
          <div className="login-rocket">🚀</div>
          <h1 className="login-title">Family Dashboard</h1>
          <p className="login-subtitle">Sign in to continue</p>
          <form onSubmit={handleLogin} className="login-form">
            <input className="pw-input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} autoFocus autoComplete="email" />
            <input className="pw-input" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
            {error && <p className="pw-error">{error}</p>}
            <button type="submit" className="pw-submit-btn" disabled={loading || !email || !password}>
              {loading ? '...' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (screen === 'error') {
    return (
      <div className="login-screen">
        <div className="stars-bg" />
        <div className="login-card">
          <div className="login-rocket">🤔</div>
          <p className="pw-error">{error}</p>
          <button className="pw-submit-btn" onClick={signOut}>Sign in with another account</button>
        </div>
      </div>
    )
  }

  return (
    <div className="login-screen">
      <div className="stars-bg" />
      <div className="login-card" style={{ maxWidth: 420 }}>
        <h1 className="login-title">Whose dashboard?</h1>
        <div className="kid-picker">
          {kids.map(kid => (
            <button key={kid.id} className="kid-picker-btn" onClick={() => onReady({ ...pendingContext, kid })}>
              <span className="kid-picker-emoji">{kid.emoji}</span>
              {kid.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
