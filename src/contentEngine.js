// Dynamic Multi-Source Content Engine for StudyFlow v3
// Connects to live Gemini backend (/api/study) when deployed with GEMINI_API_KEY,
// and gracefully falls back to rich local bilingual templates (English / Telugu / Hindi with English scientific terms).

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

export function getMultiSources(topic) {
  const q = encodeURIComponent(topic.trim())
  return [
    { name: 'Google', icon: 'G', url: `https://www.google.com/search?q=${q}+explained+notes` },
    { name: 'YouTube', icon: 'YT', url: `https://www.youtube.com/results?search_query=${q}+tutorial+lecture` },
    { name: 'Brainly', icon: 'Br', url: `https://brainly.in/app/ask?q=${q}` },
    { name: 'Wikipedia', icon: 'W', url: `https://en.wikipedia.org/wiki/Special:Search?search=${q}` },
    { name: 'Scholar', icon: 'GS', url: `https://scholar.google.com/scholar?q=${q}` },
    { name: 'Gemini', icon: 'Gm', url: `https://gemini.google.com/app` },
    { name: 'Claude', icon: 'Cl', url: `https://claude.ai/new` },
  ]
}

async function callBackendAI(payload) {
  try {
    const res = await fetch('/api/study', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null
    const json = await res.json()
    return json?.ok ? json.data : null
  } catch {
    return null
  }
}

export async function generateStudySet(topic, mode = 'explain', language = 'en') {
  const t = topic.trim() || 'Core Concept'
  const sources = getMultiSources(t)

  const live = await callBackendAI({ type: 'study', topic: t, mode, language })
  if (live && Array.isArray(live.sections) && live.sections.length) {
    return {
      title: live.title || t,
      mode,
      language,
      isLiveAI: true,
      sources,
      sections: live.sections,
      summary: live.summary || `Live AI study set for "${t}".`,
    }
  }

  let sections
  if (language === 'te') {
    sections = [
      {
        heading: `1. ${t} — Core Overview (ప్రధాన అవగాహన)`,
        notes: `${t} అనేది ముఖ్యమైన concept. దీని basic definition, key terminology, మరియు main rules ను ముందుగా స్పష్టంగా అర్థం చేసుకోండి.`,
        explanation: `${t} ను ఒక simple system లా ఆలోచించండి. Scientific terms ను English లోనే గుర్తుపెట్టుకొని, అర్థం మాత్రం తెలుగులో నేర్చుకుంటే exams లో రాయడం చాలా సులభం అవుతుంది.`,
      },
      {
        heading: `2. Fundamental Principles & Mechanisms`,
        notes: `${t} లోని ముఖ్య భాగాలు: (a) basic definitions & notation, (b) main formula లేదా relationship, (c) boundary conditions & assumptions.`,
        explanation: `ఇక్కడ ప్రతి condition మారినప్పుడు final output ఎలా మారుతుందో step by step గమనించండి. కేవలం బట్టీ పట్టడం కంటే logic అర్థం చేసుకోవడం ముఖ్యం.`,
      },
      {
        heading: `3. Worked Example & Practical Application`,
        notes: `1) ముందుగా given parameters రాయండి. 2) సరైన rule లేదా model ఎంచుకోండి. 3) correct SI units తో solve చేయండి. 4) answer correct ఆ కాదా verify చేయండి.`,
        explanation: `ఒక standard example తీసుకొని notes చూడకుండా solve చేయడానికి try చేయండి. ఎక్కడ ఆగిపోతారో అదే part మళ్ళీ revise చేస్తే చాలు.`,
      },
      {
        heading: `4. Common Mistakes & Exam Tips`,
        notes: `Assumptions, sign conventions, మరియు SI units ను skip చేయకండి. ప్రతి step clear గా రాయండి.`,
        explanation: `Revision చేస్తున్నప్పుడు ${t} ను దానికి దగ్గరగా ఉండే మరో concept తో compare చేసి చదవండి. Examiners అలాంటి questions నే ఎక్కువగా అడుగుతారు.`,
      },
    ]
  } else if (language === 'hi') {
    sections = [
      {
        heading: `1. ${t} — Core Overview (मुख्य परिचय)`,
        notes: `${t} एक important concept है। शुरुआत में इसकी basic definition, key terminology और main rules को अच्छे से समझें।`,
        explanation: `${t} को एक simple system की तरह समझिए। Scientific terms को English में ही याद रखें और पूरा explanation हिन्दी में समझें—इससे exams में लिखना बहुत आसान हो जाता है।`,
      },
      {
        heading: `2. Fundamental Principles & Mechanisms`,
        notes: `${t} के मुख्य हिस्से: (a) basic definitions & notation, (b) main formula या relationship, (c) boundary conditions और assumptions।`,
        explanation: `जब भी कोई condition बदलती है, तो उसका असर final output पर कैसे पड़ता है, इसे step by step देखें। रटने से बेहतर है logic समझना।`,
      },
      {
        heading: `3. Worked Example & Practical Application`,
        notes: `1) पहले given parameters लिखें। 2) सही rule या model चुनें। 3) सही SI units के साथ solve करें। 4) अंत में answer verify करें।`,
        explanation: `एक classic example लेकर बिना notes देखे solve करने की practice करें। जहाँ आप रुकते हैं, वही हिस्सा दोबारा revise करना सबसे ज़रूरी है।`,
      },
      {
        heading: `4. Common Mistakes & Exam Tips`,
        notes: `Assumptions, sign conventions और SI units कभी skip न करें। हर step साफ-साफ लिखें।`,
        explanation: `Quick revision करते समय ${t} की तुलना किसी मिलते-जुलते concept से करें। Exams में अक्सर इसी तरह के questions पूछे जाते हैं।`,
      },
    ]
  } else {
    sections = [
      {
        heading: `1. Core Overview of ${t}`,
        notes: `${cap(t)} is a foundational concept studied through definitions, core principles, and real-world applications. Start by identifying what problem ${t} solves and its key terminology.`,
        explanation: `Think of ${t} as a structured system. Breaking it into inputs, rules, and outputs makes it much easier to recall during exams and apply to new problems.`,
      },
      {
        heading: `2. Fundamental Principles & Mechanisms`,
        notes: `Key components include: (a) foundational definitions and notation, (b) governing relationships or formulas, (c) boundary conditions and assumptions, and (d) step-by-step workflow.`,
        explanation: `Most exam questions on ${t} test whether you understand how the components interact—not just memorizing words. Whenever a condition changes, trace its effect step by step.`,
      },
      {
        heading: `3. Worked Example & Practical Application`,
        notes: `Apply ${t} by: 1) listing given parameters, 2) selecting the matching rule or model, 3) solving systematically with consistent SI units/logic, and 4) verifying the result.`,
        explanation: `Take one classic example of ${t} and solve it without looking at the solution. Checking where you hesitate highlights the exact principle worth reviewing next.`,
      },
      {
        heading: `4. Common Mistakes & Exam Tips`,
        notes: `Avoid skipping assumptions, mixing up notation, or jumping straight to the answer. Write out intermediate steps clearly and summarize the key takeaway in one sentence.`,
        explanation: `When revising quickly before a test, focus on contrasting ${t} with closely related concepts. Examiners often ask why one rule applies instead of another.`,
      },
    ]
  }

  return {
    title: t,
    mode,
    language,
    isLiveAI: false,
    sources,
    sections,
    summary: `Study set for "${t}" (${language.toUpperCase()} mode) with ${sources.length} multi-source links (Google, YouTube, Brainly, Wikipedia, Scholar, Gemini, Claude). Connect GEMINI_API_KEY on Vercel for live AI answers.`,
  }
}

export async function generateFlashcards(topic, difficulty = 'easy', language = 'en') {
  const t = topic.trim() || 'Core Concept'
  const live = await callBackendAI({ type: 'flashcards', topic: t, difficulty, language })
  if (Array.isArray(live) && live.length) {
    return live.map((card, i) => ({ id: `${difficulty}-${i}`, ...card, difficulty }))
  }

  const banks = {
    easy: [
      { q: `What is the primary definition of ${t}?`, a: `${cap(t)} is the core concept describing its main structure, purpose, and governing rules.` },
      { q: `Why is ${t} important to study?`, a: `It forms the foundation for solving practical problems and understanding advanced related topics.` },
      { q: `Name two key components to identify first when learning ${t}.`, a: `Its fundamental terminology/notation and the primary rule or relationship it follows.` },
      { q: `What is the best first step when answering a question on ${t}?`, a: `List the given facts/parameters clearly before choosing the rule or method to apply.` },
      { q: `How can you verify your understanding of ${t}?`, a: `Explain it aloud in one simple sentence without looking at your notes.` },
    ],
    medium: [
      { q: `How do the core components of ${t} interact under standard conditions?`, a: `Each component acts as an input or constraint that shifts the overall behavior according to the governing principle.` },
      { q: `What assumptions are usually required when applying ${t}?`, a: `Idealized or baseline boundary conditions that keep the relationship valid and predictable.` },
      { q: `Contrast ${t} with a closely related alternative concept.`, a: `Focus on the difference in underlying mechanism, valid operating range, and typical use case.` },
      { q: `What common mistake happens during calculations or analysis of ${t}?`, a: `Ignoring units, sign conventions, or boundary assumptions before applying the formula/rule.` },
      { q: `How would you outline a structured 3-step solution using ${t}?`, a: `1) State assumptions & givens, 2) Apply the core relationship step by step, 3) Sanity-check the result.` },
    ],
    hard: [
      { q: `What happens to ${t} when one of its primary assumptions breaks down?`, a: `The simplified model loses accuracy; you must introduce correction factors, higher-order terms, or edge-case analysis.` },
      { q: `Derive or justify the logic connecting inputs to outputs in ${t}.`, a: `Start from first principles, preserve conservation or consistency rules, and explicitly track each transformation.` },
      { q: `Design an edge-case test to prove whether a solution for ${t} is truly valid.`, a: `Substitute extreme values (zero, very large, or reversed inputs) and verify the result remains physically or logically sound.` },
      { q: `How would you explain a subtle misconception in ${t} to a classmate?`, a: `Show a counterexample where the flawed shortcut fails, then contrast it with the correct first-principles step.` },
      { q: `Where does ${t} connect to real-world engineering, science, or system design?`, a: `It guides trade-offs between accuracy, efficiency, reliability, and cost in practical implementations.` },
    ],
  }
  return (banks[difficulty] || banks.easy).map((card, i) => ({
    id: `${difficulty}-${i}`,
    ...card,
    difficulty,
  }))
}

export async function generateQuiz(topic, difficulty = 'easy', language = 'en') {
  const t = topic.trim() || 'Core Concept'
  const live = await callBackendAI({ type: 'quiz', topic: t, difficulty, language })
  if (Array.isArray(live) && live.length) {
    return live
  }

  const banks = {
    easy: [
      {
        q: `When starting to study "${t}", what should you clarify first?`,
        options: ['Core definition and purpose', 'Unrelated trivia', 'Skipping all examples', 'Only memorizing page numbers'],
        answer: 0,
        explain: `Understanding the core definition and purpose of ${t} makes every later step easier to follow.`,
      },
      {
        q: `Which study strategy helps retain "${t}" best?`,
        options: ['Passive skimming once', 'Active recall and short summaries', 'Avoiding practice questions', 'Only reading headings'],
        answer: 1,
        explain: 'Active recall strengthens memory far more than passive rereading.',
      },
      {
        q: `Which source combination gives the broadest view of "${t}"?`,
        options: ['Only a single guess', 'Text notes + YouTube lectures + Brainly/practice problems', 'No sources at all', 'Random guesses'],
        answer: 1,
        explain: 'Combining notes, visual lectures (YouTube), and practice reinforces both intuition and accuracy.',
      },
      {
        q: `Before applying a rule from "${t}", what is the smartest habit?`,
        options: ['List what is given clearly', 'Guess the final answer', 'Skip checking conditions', 'Ignore notation'],
        answer: 0,
        explain: 'Writing down the given details prevents silly errors.',
      },
    ],
    medium: [
      {
        q: `If a problem on "${t}" changes a boundary condition, what should you do?`,
        options: ['Re-check whether the standard rule still holds', 'Use the old answer unchanged', 'Ignore the condition', 'Skip the middle steps'],
        answer: 0,
        explain: `Conditions determine whether the model for ${t} applies directly or needs adjustment.`,
      },
      {
        q: `What most commonly causes wrong answers on "${t}" in exams?`,
        options: ['Checking units twice', 'Overlooking assumptions or sign/logic steps', 'Writing clear steps', 'Sanity-checking results'],
        answer: 1,
        explain: 'Small overlooked assumptions or sign errors cause the majority of preventable mistakes.',
      },
      {
        q: `How do you distinguish "${t}" from a similar concept?`,
        options: ['Compare their underlying mechanism and valid range', 'Assume they are always identical', 'Only compare their word length', 'Skip definitions'],
        answer: 0,
        explain: 'Comparing mechanisms and valid ranges prevents confusion between related topics.',
      },
      {
        q: `Which step completes a reliable worked solution for "${t}"?`,
        options: ['Verifying the result is logically consistent', 'Stopping halfway', 'Deleting all working', 'Changing the question'],
        answer: 0,
        explain: 'A quick sanity check catches calculation and reasoning slips immediately.',
      },
    ],
    hard: [
      {
        q: `When standard assumptions in "${t}" break down, what is the rigorous approach?`,
        options: ['Return to first principles and account for edge effects', 'Force the simplified formula anyway', 'Drop the problem', 'Average two guesses'],
        answer: 0,
        explain: 'First-principles analysis tells you exactly what correction or alternative model is required.',
      },
      {
        q: `How can you stress-test a formula or rule derived from "${t}"?`,
        options: ['Evaluate extreme/limiting cases', 'Only test one trivial case', 'Never check units', 'Memorize without testing'],
        answer: 0,
        explain: 'Limiting cases quickly expose hidden errors in logic or algebra.',
      },
      {
        q: `Why does mastering "${t}" at a deep level improve problem-solving speed?`,
        options: ['You recognize structural patterns instead of memorizing cases', 'You guess faster', 'You avoid all math and logic', 'You skip reading questions'],
        answer: 0,
        explain: 'Pattern recognition from deep understanding transfers cleanly to unfamiliar exam questions.',
      },
      {
        q: `Which criterion best validates an explanation of "${t}"?`,
        options: ['It predicts outcomes accurately and explains why exceptions occur', 'It uses the most buzzwords', 'It avoids all examples', 'It ignores constraints'],
        answer: 0,
        explain: 'A strong explanation both predicts correctly and accounts for limitations.',
      },
    ],
  }
  return banks[difficulty] || banks.easy
}

export async function askAssistant(question, language = 'en') {
  const q = question.trim()
  const sources = getMultiSources(q)
  const live = await callBackendAI({ type: 'assistant', topic: q, language })
  if (live && live.answer) {
    return { a: live.answer, sources, isLiveAI: true }
  }
  return {
    a: `To master "${q}", start with the core definition, review a worked example, and test yourself with Medium flashcards. Explore the linked sources below across Google, YouTube, Brainly, Wikipedia, Scholar, Gemini, and Claude.`,
    sources,
    isLiveAI: false,
  }
}
