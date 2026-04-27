const GROQ_BASE = 'https://api.groq.com/openai/v1'

/**
 * Transcribe an audio blob using Groq Whisper.
 * Returns the transcribed text string, or null if the blob is too small.
 */
export async function transcribeAudio(blob, apiKey, model = 'whisper-large-v3') {
  if (blob.size < 3000) return null   // skip near-empty chunks

  // Strip codec suffix (e.g. "audio/webm;codecs=opus" → "audio/webm")
  // Whisper rejects the full codec string on some browsers
  const ext      = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm'
  const mimeType = ext === 'mp4' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : 'audio/webm'
  const cleanBlob = new Blob([blob], { type: mimeType })

  const form = new FormData()
  form.append('file', cleanBlob, `audio.${ext}`)
  form.append('model', model)
  form.append('response_format', 'text')
  form.append('language', 'en')

  const res = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message ?? `Whisper HTTP ${res.status}`)
  }

  return (await res.text()).trim()
}

/**
 * Generate exactly 3 suggestions from the recent transcript using the
 * configured suggestion prompt. Returns an array of suggestion objects.
 */
export async function generateSuggestions(transcriptWords, settings, apiKey) {
  const context = transcriptWords
    .slice(-settings.suggestionContextWords)
    .join(' ')

  if (!context.trim()) throw new Error('No transcript content yet')

  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      messages: [
        { role: 'system', content: settings.suggestionPrompt },
        {
          role: 'user',
          content: `Recent meeting transcript:\n\n${context}`,
        },
      ],
      temperature: 0.65,
      max_tokens: 800,
      response_format: { type: 'json_object' },
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message ?? `Groq HTTP ${res.status}`)
  }

  const data = await res.json()
  const raw = data.choices[0].message.content

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    // Fallback: extract JSON block if model wrapped it
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('Could not parse suggestion JSON')
    parsed = JSON.parse(match[0])
  }

  const suggestions = parsed.suggestions ?? []
  if (!Array.isArray(suggestions) || suggestions.length === 0) {
    throw new Error('Model returned empty suggestions')
  }

  return suggestions.slice(0, 3)
}

/**
 * Start a streaming chat completion. Returns a ReadableStream body.
 * The caller is responsible for reading it via readStream().
 */
export async function streamChat({ messages, systemPrompt, model, apiKey }) {
  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      stream: true,
      temperature: 0.7,
      max_tokens: 1500,
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message ?? `Groq HTTP ${res.status}`)
  }

  return res.body
}
