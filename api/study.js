// Vercel Serverless Function: Securely calls Gemini API using GEMINI_API_KEY
// Supports English, Telugu (with English scientific terms), and Hindi (with English scientific terms).

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY not configured on server. Falling back to local mode.',
    })
  }

  try {
    const { type = 'study', topic = '', mode = 'explain', difficulty = 'easy', language = 'en' } = req.body || {}
    if (!topic.trim()) {
      return res.status(400).json({ error: 'Topic is required' })
    }

    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash'

    const langRule =
      language === 'te'
        ? 'Explain strictly in natural, easy-to-understand Telugu script (తెలుగు), BUT keep ALL scientific terms, technical keywords, formulas, SI units, chemical names, and theorem names in English (e.g., "Photosynthesis", "Electron Density", "Newton\'s Second Law").'
        : language === 'hi'
        ? 'Explain strictly in natural, easy-to-understand Hindi script (हिन्दी), BUT keep ALL scientific terms, technical keywords, formulas, SI units, chemical names, and theorem names in English (e.g., "Photosynthesis", "Electron Density", "Newton\'s Second Law").'
        : 'Explain clearly in simple, student-friendly English.'

    let prompt = ''
    if (type === 'study') {
      prompt = `You are a warm, expert tutor creating a study set for a student.
Topic: "${topic}"
Mode: ${mode === 'explain' ? 'Notes with detailed explanation' : 'Concise exam-ready notes'}
Language instruction: ${langRule}

Return ONLY valid JSON matching this exact structure (no markdown fences):
{
  "title": "${topic}",
  "summary": "1-2 sentence overview",
  "sections": [
    {
      "heading": "1. ...",
      "notes": "Key bullet/short paragraph notes",
      "explanation": "Warm, step-by-step teacher-style spoken explanation"
    }
  ]
}
Include 4 clear, accurate sections tailored specifically to "${topic}".`
    } else if (type === 'flashcards') {
      prompt = `Generate 5 ${difficulty}-difficulty flashcards for the topic "${topic}".
Language instruction: ${langRule}
Return ONLY valid JSON array (no markdown fences):
[
  { "q": "Question text", "a": "Clear concise answer" }
]`
    } else if (type === 'quiz') {
      prompt = `Generate 4 ${difficulty}-difficulty multiple-choice quiz questions for the topic "${topic}".
Language instruction: ${langRule}
Return ONLY valid JSON array (no markdown fences):
[
  {
    "q": "Question text",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": 0,
    "explain": "Why the correct option is right"
  }
]`
    } else {
      prompt = `Answer the student's question clearly and encouragingly: "${topic}".
Language instruction: ${langRule}
Keep it focused, accurate, and easy to revise from.`
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
    const apiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4 },
      }),
    })

    if (!apiRes.ok) {
      const errText = await apiRes.text()
      return res.status(502).json({ error: 'Gemini API error', details: errText })
    }

    const data = await apiRes.json()
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''

    if (type === 'assistant') {
      return res.status(200).json({ ok: true, data: { answer: raw.trim() } })
    }

    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
    const parsed = JSON.parse(cleaned)
    return res.status(200).json({ ok: true, data: parsed })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal error' })
  }
}
