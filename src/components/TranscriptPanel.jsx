import { useEffect, useRef } from 'react'
import { ChevronUp, ChevronDown, FileText } from 'lucide-react'

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export default function TranscriptPanel({ transcriptLines, isOpen, onToggle }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    if (isOpen) bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcriptLines, isOpen])

  const latest = transcriptLines[transcriptLines.length - 1]

  return (
    <div style={{
      flexShrink: 0,
      height: isOpen ? '240px' : '44px',
      transition: 'height 0.25s cubic-bezier(0.4,0,0.2,1)',
      borderTop: '1px solid var(--border)',
      background: 'var(--bg-1)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* Collapsed bar */}
      <div style={{
        height: '44px', flexShrink: 0,
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '0 16px', cursor: 'pointer',
      }} onClick={onToggle}>
        <FileText size={13} style={{ color: 'var(--text-3)', flexShrink: 0 }} />
        <span style={{
          fontSize: '11px', fontFamily: 'var(--font-mono)',
          fontWeight: 600, letterSpacing: '0.06em',
          color: 'var(--text-3)', textTransform: 'uppercase', flexShrink: 0,
        }}>
          Transcript
        </span>
        {transcriptLines.length > 0 && (
          <span style={{
            fontSize: '10px', fontFamily: 'var(--font-mono)',
            color: 'var(--text-3)',
            background: 'var(--bg-3)',
            padding: '1px 6px', borderRadius: '8px', flexShrink: 0,
          }}>
            {transcriptLines.length}
          </span>
        )}
        <span style={{
          flex: 1, fontSize: '12px', color: 'var(--text-2)',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          fontStyle: latest ? 'normal' : 'italic',
        }}>
          {latest
            ? latest.text.slice(0, 100) + (latest.text.length > 100 ? '…' : '')
            : 'No transcript yet — start recording to capture audio'}
        </span>
        <span style={{ color: 'var(--text-3)', flexShrink: 0, display: 'flex', alignItems: 'center' }}>
          {isOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </span>
      </div>

      {/* Expanded transcript */}
      <div style={{
        flex: 1, overflowY: 'auto',
        padding: '4px 16px 12px',
        borderTop: '1px solid var(--border)',
      }}>
        {transcriptLines.length === 0 ? (
          <div style={{ fontSize: '12px', color: 'var(--text-3)', padding: '12px 0', fontStyle: 'italic' }}>
            Transcript will appear here as you speak.
          </div>
        ) : (
          transcriptLines.map((line) => (
            <div key={line.id} style={{ display: 'flex', gap: '12px', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-3)', flexShrink: 0, paddingTop: '2px' }}>
                {formatTime(line.timestamp)}
              </span>
              <p style={{ fontSize: '12.5px', lineHeight: 1.6, color: 'var(--text-1)', margin: 0 }}>
                {line.text}
              </p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
