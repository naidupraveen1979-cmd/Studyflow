import { useEffect, useRef, useState } from 'react'
import {
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
} from 'firebase/auth'
import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from './firebase'
import { generateStudySet, generateFlashcards, generateQuiz, askAssistant } from './contentEngine'
import { LANGUAGES, pickVoice } from './voiceEngine'

const LOCAL_KEY = 'studyflow_local_data_v3'

const readLocal = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}')
  } catch {
    return {}
  }
}

const writeLocal = (data) => {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data))
  } catch {
    // ignore storage quota errors
  }
}

const when = (t) => {
  if (!t) return 'just now'
  if (t.toDate) return t.toDate().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  return new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function useUserCollection(uid, name) {
  const [items, setItems] = useState([])

  useEffect(() => {
    if (!uid) return
    if (isFirebaseConfigured && db && !uid.startsWith('local:')) {
      const q = query(collection(db, 'users', uid, name), orderBy('ts', 'desc'), limit(100))
      return onSnapshot(q, (snap) => {
        setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
      })
    } else {
      const store = readLocal()
      setItems((store[uid]?.[name]) || [])
      const onStorage = () => {
        const s = readLocal()
        setItems((s[uid]?.[name]) || [])
      }
      window.addEventListener('studyflow-sync', onStorage)
      return () => window.removeEventListener('studyflow-sync', onStorage)
    }
  }, [uid, name])

  const addItem = async (payload) => {
    if (isFirebaseConfigured && db && !uid.startsWith('local:')) {
      await addDoc(collection(db, 'users', uid, name), { ...payload, ts: serverTimestamp() })
    } else {
      const store = readLocal()
      if (!store[uid]) store[uid] = {}
      const list = store[uid][name] || []
      const newItem = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...payload, ts: Date.now() }
      store[uid][name] = [newItem, ...list].slice(0, 100)
      writeLocal(store)
      window.dispatchEvent(new Event('studyflow-sync'))
    }
  }

  const removeItem = async (id) => {
    if (isFirebaseConfigured && db && !uid.startsWith('local:')) {
      await deleteDoc(doc(db, 'users', uid, name, id))
    } else {
      const store = readLocal()
      if (!store[uid]?.[name]) return
      store[uid][name] = store[uid][name].filter((x) => x.id !== id)
      writeLocal(store)
      window.dispatchEvent(new Event('studyflow-sync'))
    }
  }

  return { items, addItem, removeItem }
}

function Login({ onLocalLogin }) {
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')

  const fail = (e) => setErr(e?.code?.replace('auth/', '').replaceAll('-', ' ') || e?.message || 'Sign-in failed')

  const oauthSignIn = async (providerName) => {
    setErr('')
    if (!isFirebaseConfigured || !auth) {
      onLocalLogin({ uid: `local:${providerName}`, email: `${providerName}-user@studyflow.local`, displayName: `${providerName.toUpperCase()} Student` })
      return
    }
    try {
      let provider
      if (providerName === 'google') provider = new GoogleAuthProvider()
      else if (providerName === 'apple') provider = new OAuthProvider('apple.com')
      else provider = new OAuthProvider('microsoft.com')
      await signInWithPopup(auth, provider)
    } catch (e) {
      fail(e)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!isFirebaseConfigured || !auth) {
      onLocalLogin({ uid: `local:${email.toLowerCase()}`, email, displayName: email.split('@')[0] })
      return
    }
    try {
      if (signup) {
        const cred = await createUserWithEmailAndPassword(auth, email, pw)
        await sendEmailVerification(cred.user)
      } else {
        await signInWithEmailAndPassword(auth, email, pw)
      }
    } catch (x) {
      fail(x)
    }
  }

  return (
    <div className="center">
      <form className="card auth" onSubmit={submit}>
        <h1 className="grad" style={{ marginBottom: 4 }}>StudyFlow</h1>
        <p className="mut small mid" style={{ marginTop: 0 }}>
          {isFirebaseConfigured ? 'Cloud Sync Active' : 'Local Mode Ready (add keys in .env for cloud sync)'}
        </p>
        <h2 className="mid">{signup ? 'Create your account' : 'Welcome back'}</h2>

        <div className="oauth-stack">
          <button type="button" className="sec wide" onClick={() => oauthSignIn('google')}>Continue with Google</button>
          <button type="button" className="sec wide" onClick={() => oauthSignIn('apple')}>Continue with Apple</button>
          <button type="button" className="sec wide" onClick={() => oauthSignIn('microsoft')}>Continue with Microsoft</button>
        </div>

        <p className="mut mid small">or use email</p>
        <label htmlFor="em">Email</label>
        <input id="em" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <label htmlFor="pw">Password</label>
        <input id="pw" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'} />
        {err && <p role="alert" className="err">{err}</p>}
        <button className="pri wide">{signup ? 'Create account' : 'Log in'}</button>
        <button type="button" className="lnk" onClick={() => setSignup(!signup)}>
          {signup ? 'Already have an account? Log in' : 'New here? Sign up'}
        </button>
      </form>
    </div>
  )
}

function Verify({ user }) {
  const [msg, setMsg] = useState('')
  return (
    <div className="center">
      <div className="card auth">
        <h2>Check your email</h2>
        <p>We sent a verification link to <b>{user.email}</b>. Open it, then come back here.</p>
        {msg && <p className="mut">{msg}</p>}
        <button className="pri wide" onClick={async () => { await user.reload(); auth.currentUser.emailVerified ? location.reload() : setMsg('Not verified yet.') }}>
          I have verified
        </button>
        <button className="lnk" onClick={() => sendEmailVerification(user).then(() => setMsg('Sent again.'))}>Resend email</button>
        <button className="lnk" onClick={() => signOut(auth)}>Log out</button>
      </div>
    </div>
  )
}

function StudySet({ uid }) {
  const { addItem } = useUserCollection(uid, 'lessons')
  const [topic, setTopic] = useState('')
  const [mode, setMode] = useState('explain')
  const [language, setLanguage] = useState('te')
  const [voiceGender, setVoiceGender] = useState('female')
  const [loading, setLoading] = useState(false)
  const [activeSet, setActiveSet] = useState(null)

  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [stepIdx, setStepIdx] = useState(0)
  const timerRef = useRef(null)

  const clearPlayback = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setPlaying(false)
    setPaused(false)
  }

  useEffect(() => () => clearPlayback(), [])

  const speakStep = (setObj, idx) => {
    if (!setObj || idx >= setObj.sections.length) {
      clearPlayback()
      return
    }
    setStepIdx(idx)
    setPlaying(true)
    setPaused(false)

    const sec = setObj.sections[idx]
    const text = mode === 'explain' ? `${sec.heading}. ${sec.notes} ${sec.explanation}` : `${sec.heading}. ${sec.notes}`

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      const langMeta = LANGUAGES.find((l) => l.code === (setObj.language || language)) || LANGUAGES[0]
      const { voice, pitch } = pickVoice(setObj.language || language, voiceGender)
      utter.lang = voice?.lang || langMeta.bcp47
      if (voice) utter.voice = voice
      utter.pitch = pitch
      utter.rate = 0.96
      utter.onend = () => {
        if (idx + 1 < setObj.sections.length) speakStep(setObj, idx + 1)
        else clearPlayback()
      }
      utter.onerror = () => clearPlayback()
      window.speechSynthesis.speak(utter)
    } else {
      timerRef.current = setTimeout(() => speakStep(setObj, idx + 1), 4500)
    }
  }

  const handlePause = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause()
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setPaused(true)
    setPlaying(false)
  }

  const handleResume = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume()
      setPaused(false)
      setPlaying(true)
    } else if (activeSet) {
      speakStep(activeSet, stepIdx)
    }
  }

  const create = async () => {
    if (!topic.trim()) return
    clearPlayback()
    setLoading(true)
    try {
      const generated = await generateStudySet(topic, mode, language)
      setActiveSet(generated)
      setStepIdx(0)
      await addItem({
        title: generated.title,
        tool: 'study',
        mode,
        language,
        summary: generated.summary,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <h1>Your <span className="grad">AI Study Companion</span></h1>
      <div className="card">
        <label htmlFor="study-topic"><b>What topic do you want to learn?</b></label>
        <textarea
          id="study-topic"
          placeholder="Type any topic (e.g., Photosynthesis, Newton's Laws, Python Dictionaries, Semiconductors)..."
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />

        <div className="voice-controls">
          <div>
            <label htmlFor="lang-sel" className="small mut"><b>Explanation Language</b></label>
            <select id="lang-sel" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>
          <div>
            <span className="small mut"><b>Teacher Voice</b></span>
            <div className="opts" style={{ margin: '4px 0 0' }}>
              <button type="button" className={'opt ' + (voiceGender === 'female' ? 'on' : '')} onClick={() => setVoiceGender('female')}>
                Female
              </button>
              <button type="button" className={'opt ' + (voiceGender === 'male' ? 'on' : '')} onClick={() => setVoiceGender('male')}>
                Male
              </button>
            </div>
          </div>
        </div>
        <p className="small mut" style={{ margin: 0 }}>
          In Telugu or Hindi mode, explanations stay in your chosen language while scientific terms & formulas stay in English.
        </p>

        <div className="opts">
          <button type="button" className={'opt ' + (mode === 'notes' ? 'on' : '')} onClick={() => setMode('notes')}>
            Only notes
          </button>
          <button type="button" className={'opt ' + (mode === 'explain' ? 'on' : '')} onClick={() => setMode('explain')}>
            Notes with explanation
          </button>
        </div>

        <button className="pri wide" onClick={create} disabled={!topic.trim() || loading}>
          {loading ? 'Generating study set…' : 'Generate Study Set'}
        </button>
      </div>

      {activeSet && (
        <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="player-bar">
            <div>
              <b>{activeSet.title}</b>{' '}
              {activeSet.isLiveAI && <span className="pill live">Live AI</span>}
              <div className="small mut">
                {activeSet.mode === 'explain' ? 'Notes with explanation' : 'Only notes'} · Voice: {voiceGender === 'female' ? 'Female' : 'Male'} ({(activeSet.language || language).toUpperCase()}) · Step {stepIdx + 1} of {activeSet.sections.length}
                {paused ? ' (Paused)' : playing ? ' (Playing)' : ''}
              </div>
            </div>
            <div className="row" style={{ margin: 0 }}>
              {!playing && !paused && (
                <button type="button" className="pri" onClick={() => speakStep(activeSet, stepIdx)}>Play</button>
              )}
              {playing && (
                <button type="button" className="sec" onClick={handlePause}>Pause</button>
              )}
              {paused && (
                <button type="button" className="pri" onClick={handleResume}>Resume</button>
              )}
              {(playing || paused) && (
                <button type="button" className="sec danger" onClick={clearPlayback}>Stop</button>
              )}
            </div>
          </div>

          <div className="card">
            <h3>Multi-Source References</h3>
            <p className="small mut" style={{ margin: 0 }}>{activeSet.summary}</p>
            <div className="sources-row">
              {activeSet.sources.map((s) => (
                <a key={s.name} className="src-link" href={s.url} target="_blank" rel="noreferrer">
                  <b>{s.icon}</b> {s.name}
                </a>
              ))}
            </div>
          </div>

          {activeSet.sections.map((sec, i) => (
            <div key={sec.heading} className={'card section-card ' + (i === stepIdx ? 'active' : '')} onClick={() => setStepIdx(i)}>
              <h3>{sec.heading}</h3>
              <p style={{ margin: 0 }}>{sec.notes}</p>
              {activeSet.mode === 'explain' && (
                <p className="mut" style={{ margin: 0 }}><b>Explanation:</b> {sec.explanation}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function Flashcards({ uid }) {
  const { addItem } = useUserCollection(uid, 'flashcards')
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState('easy')
  const [language, setLanguage] = useState('en')
  const [loading, setLoading] = useState(false)
  const [cards, setCards] = useState([])
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [mastered, setMastered] = useState(0)
  const [done, setDone] = useState(false)

  const start = async () => {
    if (!topic.trim()) return
    setLoading(true)
    try {
      const generated = await generateFlashcards(topic, difficulty, language)
      setCards(generated)
      setIdx(0)
      setFlipped(false)
      setMastered(0)
      setDone(false)
    } finally {
      setLoading(false)
    }
  }

  const mark = async (gotIt) => {
    const newMastered = mastered + (gotIt ? 1 : 0)
    setMastered(newMastered)
    if (idx + 1 < cards.length) {
      setIdx(idx + 1)
      setFlipped(false)
    } else {
      setDone(true)
      await addItem({
        topic: topic.trim(),
        difficulty,
        mastered: newMastered,
        total: cards.length,
        percent: Math.round((newMastered / cards.length) * 100),
      })
    }
  }

  return (
    <>
      <h1 className="grad">Flashcards</h1>
      <div className="card">
        <label htmlFor="fc-topic"><b>Type your topic for flashcards</b></label>
        <input
          id="fc-topic"
          placeholder="e.g., Data Structures, Photosynthesis, Ohm's Law..."
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <label htmlFor="fc-lang" className="small mut"><b>Language</b></label>
        <select id="fc-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
        <span className="small mut"><b>Select mood / difficulty (Easy → Medium → Hard):</b></span>
        <div className="opts-3">
          {['easy', 'medium', 'hard'].map((d) => (
            <button key={d} type="button" className={'opt ' + (difficulty === d ? 'on' : '')} onClick={() => setDifficulty(d)}>
              {d.charAt(0).toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>
        <button className="pri wide" onClick={start} disabled={!topic.trim() || loading}>
          {loading ? 'Generating flashcards…' : 'Start Flashcards'}
        </button>
      </div>

      {cards.length > 0 && !done && (
        <div style={{ marginTop: 16 }}>
          <div className="row between">
            <span className={'pill ' + difficulty}>{difficulty}</span>
            <span className="small mut">Card {idx + 1} of {cards.length} · Mastered: {mastered}</span>
          </div>
          <div className="card flashcard" onClick={() => setFlipped(!flipped)}>
            <span className="small mut">{flipped ? 'ANSWER (tap to flip back)' : 'QUESTION (tap to reveal answer)'}</span>
            <h2 style={{ marginTop: 10 }}>{flipped ? cards[idx].a : cards[idx].q}</h2>
          </div>
          <div className="opts" style={{ marginTop: 12 }}>
            <button type="button" className="sec" onClick={() => mark(false)}>Review Again</button>
            <button type="button" className="pri" onClick={() => mark(true)}>Got It!</button>
          </div>
        </div>
      )}

      {done && (
        <div className="card mid" style={{ marginTop: 16 }}>
          <h2>Deck Complete!</h2>
          <p className="mut">
            Topic: <b>{topic}</b> · Difficulty: <span className={'pill ' + difficulty}>{difficulty}</span>
          </p>
          <p className="stat-num ok">{mastered} / {cards.length} Mastered</p>
          <p className="small mut">Saved to My Progress tab.</p>
          <button className="pri" onClick={start}>Practice Again</button>
        </div>
      )}
    </>
  )
}

function Quizzes({ uid }) {
  const { addItem } = useUserCollection(uid, 'quizzes')
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState('easy')
  const [language, setLanguage] = useState('en')
  const [loading, setLoading] = useState(false)
  const [questions, setQuestions] = useState([])
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState(null)
  const [score, setScore] = useState(0)
  const [done, setDone] = useState(false)

  const start = async () => {
    if (!topic.trim()) return
    setLoading(true)
    try {
      const generated = await generateQuiz(topic, difficulty, language)
      setQuestions(generated)
      setIdx(0)
      setSelected(null)
      setScore(0)
      setDone(false)
    } finally {
      setLoading(false)
    }
  }

  const pick = (optIdx) => {
    if (selected !== null) return
    setSelected(optIdx)
    if (optIdx === questions[idx].answer) setScore((s) => s + 1)
  }

  const next = async () => {
    if (idx + 1 < questions.length) {
      setIdx(idx + 1)
      setSelected(null)
    } else {
      setDone(true)
      await addItem({
        topic: topic.trim(),
        difficulty,
        score,
        total: questions.length,
        percent: Math.round((score / questions.length) * 100),
      })
    }
  }

  return (
    <>
      <h1 className="grad">Quizzes</h1>
      <div className="card">
        <label htmlFor="qz-topic"><b>Type your topic for the quiz</b></label>
        <input
          id="qz-topic"
          placeholder="e.g., Semiconductors, Python Loops, Indian History..."
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <label htmlFor="qz-lang" className="small mut"><b>Language</b></label>
        <select id="qz-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
        <span className="small mut"><b>Select mood / difficulty (Easy → Medium → Hard):</b></span>
        <div className="opts-3">
          {['easy', 'medium', 'hard'].map((d) => (
            <button key={d} type="button" className={'opt ' + (difficulty === d ? 'on' : '')} onClick={() => setDifficulty(d)}>
              {d.charAt(0).toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>
        <button className="pri wide" onClick={start} disabled={!topic.trim() || loading}>
          {loading ? 'Generating quiz…' : 'Start Quiz'}
        </button>
      </div>

      {questions.length > 0 && !done && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="row between" style={{ margin: 0 }}>
            <span className={'pill ' + difficulty}>{difficulty}</span>
            <span className="small mut">Question {idx + 1} of {questions.length} · Score: {score}</span>
          </div>
          <h2>{questions[idx].q}</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {questions[idx].options.map((opt, i) => {
              let cls = 'quiz-opt'
              if (selected !== null) {
                if (i === questions[idx].answer) cls += ' right'
                else if (i === selected) cls += ' wrong'
              }
              return (
                <button key={opt} type="button" className={cls} onClick={() => pick(i)}>
                  {opt}
                </button>
              )
            })}
          </div>
          {selected !== null && (
            <>
              <p className="mut small" style={{ margin: '4px 0 0' }}><b>Explanation:</b> {questions[idx].explain}</p>
              <button className="pri" onClick={next}>
                {idx + 1 < questions.length ? 'Next Question' : 'Finish Quiz'}
              </button>
            </>
          )}
        </div>
      )}

      {done && (
        <div className="card mid" style={{ marginTop: 16 }}>
          <h2>Quiz Complete!</h2>
          <p className="mut">
            Topic: <b>{topic}</b> · Difficulty: <span className={'pill ' + difficulty}>{difficulty}</span>
          </p>
          <p className="stat-num ok">{score} / {questions.length} ({Math.round((score / questions.length) * 100)}%)</p>
          <p className="small mut">Saved to My Progress tab.</p>
          <button className="pri" onClick={start}>Retake Quiz</button>
        </div>
      )}
    </>
  )
}

function Assistant({ uid }) {
  const { items, addItem, removeItem } = useUserCollection(uid, 'assistant')
  const [q, setQ] = useState('')
  const [language, setLanguage] = useState('en')
  const [loading, setLoading] = useState(false)

  const ask = async (e) => {
    e.preventDefault()
    if (!q.trim()) return
    setLoading(true)
    try {
      const { a, sources } = await askAssistant(q.trim(), language)
      await addItem({ q: q.trim(), a, sources })
      setQ('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <h1 className="grad">AI Assistant</h1>
      <form className="card" onSubmit={ask}>
        <div className="row" style={{ margin: 0 }}>
          <input aria-label="Ask a question" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask any topic or doubt..." style={{ flex: 1, minWidth: 200 }} />
          <select value={language} onChange={(e) => setLanguage(e.target.value)} style={{ width: 170 }}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          <button className="pri" disabled={loading}>{loading ? 'Thinking…' : 'Ask'}</button>
        </div>
      </form>
      <div className="grid" style={{ marginTop: 14 }}>
        {items.map((x) => (
          <div className="card" key={x.id}>
            <span className="mut small">{when(x.ts)}</span>
            <b>{x.q}</b>
            <span className="mut">{x.a}</span>
            {x.sources && (
              <div className="sources-row">
                {x.sources.slice(0, 5).map((s) => (
                  <a key={s.name} className="src-link" href={s.url} target="_blank" rel="noreferrer">{s.name}</a>
                ))}
              </div>
            )}
            <button className="sec danger" onClick={() => removeItem(x.id)}>Delete</button>
          </div>
        ))}
        {!items.length && <p className="mut">No questions yet. Ask any topic and it will be saved here.</p>}
      </div>
    </>
  )
}

function MyProgress({ uid }) {
  const lessons = useUserCollection(uid, 'lessons')
  const flashcards = useUserCollection(uid, 'flashcards')
  const quizzes = useUserCollection(uid, 'quizzes')

  const avgQuiz = quizzes.items.length
    ? Math.round(quizzes.items.reduce((acc, q) => acc + (q.percent || 0), 0) / quizzes.items.length)
    : 0

  return (
    <>
      <h1 className="grad">My Progress</h1>
      <div className="stats-grid">
        <div className="card stat"><div className="stat-num grad">{lessons.items.length}</div><div className="small mut">Study Sets</div></div>
        <div className="card stat"><div className="stat-num grad">{flashcards.items.length}</div><div className="small mut">Flashcard Decks</div></div>
        <div className="card stat"><div className="stat-num grad">{quizzes.items.length}</div><div className="small mut">Quizzes Taken</div></div>
        <div className="card stat"><div className="stat-num ok">{avgQuiz}%</div><div className="small mut">Avg Quiz Score</div></div>
      </div>

      <h2>Flashcard Progress</h2>
      <div className="grid" style={{ marginBottom: 18 }}>
        {flashcards.items.map((x) => (
          <div className="card" key={x.id}>
            <div className="row between" style={{ margin: 0 }}>
              <b>{x.topic}</b>
              <span className={'pill ' + (x.difficulty || 'easy')}>{x.difficulty || 'easy'}</span>
            </div>
            <span className="ok">{x.mastered} / {x.total} Mastered ({x.percent}%)</span>
            <span className="small mut">{when(x.ts)}</span>
            <button className="sec danger" onClick={() => flashcards.removeItem(x.id)}>Delete</button>
          </div>
        ))}
        {!flashcards.items.length && <p className="mut">No flashcard sessions saved yet.</p>}
      </div>

      <h2>Quiz Progress</h2>
      <div className="grid" style={{ marginBottom: 18 }}>
        {quizzes.items.map((x) => (
          <div className="card" key={x.id}>
            <div className="row between" style={{ margin: 0 }}>
              <b>{x.topic}</b>
              <span className={'pill ' + (x.difficulty || 'easy')}>{x.difficulty || 'easy'}</span>
            </div>
            <span className="ok">{x.score} / {x.total} ({x.percent}%)</span>
            <span className="small mut">{when(x.ts)}</span>
            <button className="sec danger" onClick={() => quizzes.removeItem(x.id)}>Delete</button>
          </div>
        ))}
        {!quizzes.items.length && <p className="mut">No quiz sessions saved yet.</p>}
      </div>

      <h2>Saved Study Sets</h2>
      <div className="grid">
        {lessons.items.map((x) => (
          <div className="card" key={x.id}>
            <b>{x.title}</b>
            <span className="small mut">{x.mode === 'explain' ? 'With explanation' : 'Only notes'} · {(x.language || 'en').toUpperCase()} · {when(x.ts)}</span>
            <button className="sec danger" onClick={() => lessons.removeItem(x.id)}>Delete</button>
          </div>
        ))}
        {!lessons.items.length && <p className="mut">No study sets saved yet.</p>}
      </div>
    </>
  )
}

export default function App() {
  const [user, setUser] = useState(undefined)
  const [view, setView] = useState('study')

  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      return onAuthStateChanged(auth, setUser)
    }
    const savedLocal = localStorage.getItem('studyflow_local_user')
    setUser(savedLocal ? JSON.parse(savedLocal) : null)
  }, [])

  const handleLocalLogin = (u) => {
    localStorage.setItem('studyflow_local_user', JSON.stringify(u))
    setUser(u)
  }

  const handleLogout = () => {
    if (isFirebaseConfigured && auth) {
      signOut(auth)
    } else {
      localStorage.removeItem('studyflow_local_user')
      setUser(null)
    }
  }

  if (user === undefined) return <div className="center"><p>Loading…</p></div>
  if (!user) return <Login onLocalLogin={handleLocalLogin} />

  const needsVerify = isFirebaseConfigured && user.providerData?.some((p) => p.providerId === 'password') && !user.emailVerified
  if (needsVerify) return <Verify user={user} />

  const nav = [
    ['study', 'Study Set'],
    ['flash', 'Flashcards'],
    ['quiz', 'Quizzes'],
    ['ai', 'AI Assistant'],
    ['prog', 'My Progress'],
  ]

  return (
    <div className="shell">
      <nav aria-label="Main">
        <b className="grad brand">StudyFlow</b>
        {nav.map(([k, t]) => (
          <button key={k} className={'nav ' + (view === k ? 'on' : '')} onClick={() => setView(k)}>
            {t}
          </button>
        ))}
        <div className="nav-foot">
          <span className="mut small" style={{ wordBreak: 'break-all' }}>{user.email}</span>
          <button className="nav" onClick={handleLogout}>Log out</button>
        </div>
      </nav>
      <main>
        {view === 'study' && <StudySet uid={user.uid} />}
        {view === 'flash' && <Flashcards uid={user.uid} />}
        {view === 'quiz' && <Quizzes uid={user.uid} />}
        {view === 'ai' && <Assistant uid={user.uid} />}
        {view === 'prog' && <MyProgress uid={user.uid} />}
      </main>
    </div>
  )
}
