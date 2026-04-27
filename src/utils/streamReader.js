/**
 * Async generator that reads an SSE stream from a Groq chat completion
 * and yields text delta strings as they arrive.
 * @param {ReadableStream} body - response.body from a streaming Groq API call
 */
export async function* readStream(body) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      // Keep the last (potentially incomplete) line in the buffer
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const payload = line.slice(6).trim()
        if (payload === '[DONE]') return
        try {
          const parsed = JSON.parse(payload)
          const delta = parsed.choices?.[0]?.delta?.content
          if (delta) yield delta
        } catch {
          // Ignore malformed chunks
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
}
