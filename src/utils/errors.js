/**
 * Maps raw API/browser error messages to user-friendly strings.
 * Returns null for errors that should be silently ignored.
 */
export function classifyError(message = '', context = '') {
  const m = message.toLowerCase()

  // Silently ignore bad-audio Whisper errors — not actionable for the user
  if (m.includes('could not process') || m.includes('is it an audio') || m.includes('audio file')) {
    return null
  }

  // Auth
  if (m.includes('401') || m.includes('invalid_api_key') || m.includes('invalid api key') || m.includes('no api key')) {
    return 'Invalid API key — check your Groq key in Settings.'
  }

  // Rate limit
  if (m.includes('429') || m.includes('rate limit') || m.includes('rate_limit')) {
    return 'Rate limit reached — wait a moment and try again.'
  }

  // Model not found
  if (m.includes('does not exist') || m.includes('model not found') || m.includes('no such model')) {
    return 'Model not found — update the model name in Settings.'
  }

  // Network
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('networkerror')) {
    return 'Network error — check your internet connection.'
  }

  // Mic access
  if (m.includes('notallowederror') || m.includes('permission denied') || m.includes('access denied')) {
    return 'Microphone access denied — allow mic access in your browser settings.'
  }

  if (m.includes('notfounderror') || m.includes('no device') || m.includes('devicenotfound')) {
    return 'No microphone found — please connect a microphone.'
  }

  if (m.includes('notreadableerror') || m.includes('in use')) {
    return 'Microphone is in use by another app.'
  }

  // Groq server error
  if (m.includes('500') || m.includes('503') || m.includes('service unavailable')) {
    return 'Groq service error — please try again in a moment.'
  }

  // Context-specific fallbacks
  if (context === 'whisper') return null  // suppress unknown Whisper errors silently
  return message  // surface unknown errors as-is
}
