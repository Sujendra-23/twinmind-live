export function exportSession({ transcriptLines = [], suggestionBatches, chatMessages }) {
  const fmt = (d) => new Date(d).toLocaleString()

  const lines = []

  lines.push('TWINMIND SESSION EXPORT')
  lines.push(`Exported: ${fmt(new Date())}`)
  lines.push('')

  // ── Transcript ───────────────────────────────────────────────────────────
  lines.push('═══════════════════════════════')
  lines.push('TRANSCRIPT')
  lines.push('═══════════════════════════════')

  if (transcriptLines.length === 0) {
    lines.push('No transcript recorded.')
  } else {
    lines.push('')
    transcriptLines.forEach((entry) => {
      if (typeof entry === 'string') {
        lines.push(entry)
      } else {
        lines.push(`[${fmt(entry.timestamp)}] ${entry.text}`)
      }
    })
  }

  lines.push('')

  // ── Suggestions ──────────────────────────────────────────────────────────
  lines.push('═══════════════════════════════')
  lines.push('SUGGESTIONS')
  lines.push('═══════════════════════════════')

  if (suggestionBatches.length === 0) {
    lines.push('No suggestions generated.')
  } else {
    suggestionBatches.forEach((batch, i) => {
      lines.push('')
      lines.push(`Batch ${suggestionBatches.length - i} · ${fmt(batch.timestamp)}`)
      lines.push('───────────────────────────────')
      batch.suggestions.forEach((s, j) => {
        lines.push(`${j + 1}. [${s.type.toUpperCase().replace('_', ' ')}] ${s.title}`)
        lines.push(`   ${s.preview}`)
        lines.push('')
      })
    })
  }

  // ── Chat ─────────────────────────────────────────────────────────────────
  lines.push('═══════════════════════════════')
  lines.push('CHAT')
  lines.push('═══════════════════════════════')

  if (chatMessages.length === 0) {
    lines.push('No chat messages.')
  } else {
    lines.push('')
    chatMessages.forEach((m) => {
      const label = m.role === 'user'
        ? (m.isSuggestion ? 'Suggestion Click' : 'You')
        : 'TwinMind'
      lines.push(`[${label}] ${fmt(m.timestamp)}`)
      lines.push(m.content)
      lines.push('')
    })
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = `twinmind-${Date.now()}.txt`
  a.click()
  URL.revokeObjectURL(url)
}
