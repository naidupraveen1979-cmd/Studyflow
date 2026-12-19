// Voice Selection Helper for Telugu (te-IN), Hindi (hi-IN), and English (en-IN / en-US)
// Supports Female and Male voice preference with smart pitch adjustment fallback.

export const LANGUAGES = [
  { code: 'en', label: 'English', bcp47: 'en-IN', alt: 'en-US' },
  { code: 'te', label: 'తెలుగు (Telugu)', bcp47: 'te-IN', alt: 'te' },
  { code: 'hi', label: 'हिन्दी (Hindi)', bcp47: 'hi-IN', alt: 'hi' },
]

const FEMALE_HINTS = ['female', 'woman', 'shruti', 'swara', 'neerja', 'heera', 'kalpana', 'aditi', 'priya', 'ananya', 'samantha', 'zira', 'karen', 'moira', 'google हिन्दी']
const MALE_HINTS = ['male', 'man', 'mohan', 'madhur', 'prabhat', 'ravi', 'hemant', 'daniel', 'david', 'mark', 'alex', 'rishi']

export function pickVoice(langCode = 'en', gender = 'female') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return { voice: null, pitch: 1.0 }
  const voices = window.speechSynthesis.getVoices() || []
  const meta = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0]

  const langMatches = voices.filter((v) => {
    const vl = (v.lang || '').toLowerCase()
    return vl === meta.bcp47.toLowerCase() || vl.startsWith(meta.code) || vl === meta.alt.toLowerCase()
  })

  const pool = langMatches.length ? langMatches : voices
  const hints = gender === 'male' ? MALE_HINTS : FEMALE_HINTS
  const matched = pool.find((v) => hints.some((h) => (v.name || '').toLowerCase().includes(h)))

  if (matched) {
    return { voice: matched, pitch: gender === 'male' ? 0.94 : 1.04 }
  }

  return {
    voice: langMatches[0] || null,
    pitch: gender === 'male' ? 0.85 : 1.15,
  }
}
