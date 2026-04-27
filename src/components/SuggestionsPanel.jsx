import { RefreshCw, Sparkles, AlertCircle, Trash2 } from 'lucide-react'
import SuggestionCard from './SuggestionCard'

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function SuggestionsPanel({
  batches,
  isLoading,
  error,
  onRefresh,
  onClear,
  onSuggestionClick,
  hasTranscript,
  autoRefreshIn,
}) {
  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      borderRight: '1px solid var(--border)',
      background: 'var(--bg-0)',
      overflow: 'hidden',
      minWidth: 0,
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 20px',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'var(--bg-1)',
      }}>
        {/* Left: label only */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{
            fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--text-3)', fontFamily: 'var(--font-mono)',
          }}>
            Suggestions
          </span>
          {batches.length > 0 && (
            <span style={{
              fontSize: '10px', fontFamily: 'var(--font-mono)',
              color: 'var(--accent)', background: 'var(--accent-dim)',
              padding: '1px 7px', borderRadius: '10px',
            }}>
              {batches.length} batch{batches.length !== 1 ? 'es' : ''}
            </span>
          )}
        </div>

        {/* Right: all buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {autoRefreshIn != null && (
            <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-3)', marginRight: '4px' }}>
              auto in {autoRefreshIn}s
            </span>
          )}
          <button
            onClick={onRefresh}
            disabled={!hasTranscript || isLoading}
            style={{
              display: 'flex', alignItems: 'center', gap: '5px',
              padding: '5px 12px', borderRadius: '20px',
              background: 'transparent', border: '1px solid var(--border)',
              color: hasTranscript ? 'var(--text-2)' : 'var(--text-3)',
              fontSize: '11px', fontFamily: 'var(--font-mono)',
              cursor: hasTranscript && !isLoading ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s', opacity: isLoading ? 0.6 : 1,
            }}
            onMouseEnter={(e) => {
              if (!hasTranscript || isLoading) return
              e.currentTarget.style.borderColor = 'var(--border-hover)'
              e.currentTarget.style.color = 'var(--accent)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)'
              e.currentTarget.style.color = hasTranscript ? 'var(--text-2)' : 'var(--text-3)'
            }}
          >
            <RefreshCw size={11} style={{ animation: isLoading ? 'spin 0.8s linear infinite' : 'none' }} />
            Refresh
          </button>

          {batches.length > 0 && (
            <button
              onClick={onClear}
              style={{
                display: 'flex', alignItems: 'center', gap: '5px',
                padding: '5px 12px', borderRadius: '20px',
                background: 'transparent', border: '1px solid var(--border)',
                color: 'var(--text-3)', fontSize: '11px', fontFamily: 'var(--font-mono)',
                cursor: 'pointer', transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(239,68,68,0.4)'; e.currentTarget.style.color = '#ef4444' }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-3)' }}
            >
              <Trash2 size={11} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>

        {/* Loading skeleton */}
        {isLoading && batches.length === 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{
                gridColumn: i === 0 ? 'span 2' : 'span 1',
                height: i === 0 ? '120px' : '100px',
                borderRadius: '10px', background: 'var(--bg-2)',
                border: '1px solid var(--border)',
                opacity: 0.4 + i * 0.15,
              }} />
            ))}
          </div>
        )}

        {/* Loading indicator on existing batches */}
        {isLoading && batches.length > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            padding: '10px 14px', borderRadius: '8px',
            background: 'var(--accent-dim)',
            border: '1px solid rgba(16,185,129,0.2)',
            marginBottom: '16px',
            fontSize: '12px', color: 'var(--accent)', fontFamily: 'var(--font-mono)',
          }}>
            <RefreshCw size={11} style={{ animation: 'spin 0.8s linear infinite' }} />
            Generating new suggestions…
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            display: 'flex', gap: '8px', alignItems: 'flex-start',
            padding: '10px 12px', borderRadius: '8px',
            background: 'rgba(239,68,68,0.07)',
            border: '1px solid rgba(239,68,68,0.2)',
            marginBottom: '16px',
          }}>
            <AlertCircle size={13} style={{ color: '#ef4444', flexShrink: 0, marginTop: '1px' }} />
            <span style={{ fontSize: '12px', color: '#fca5a5', lineHeight: 1.5 }}>{error}</span>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && batches.length === 0 && (
          <div style={{ textAlign: 'center', padding: '80px 24px' }}>
            <Sparkles size={32} style={{ color: 'var(--text-3)', margin: '0 auto 14px' }} />
            <div style={{ fontSize: '14px', color: 'var(--text-2)', marginBottom: '8px', fontWeight: 600 }}>
              Suggestions will appear here
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-3)', lineHeight: 1.7 }}>
              Hit <strong style={{ color: 'var(--accent)' }}>Start Recording</strong> above to begin capturing audio.<br />
              Every ~30s, 3 fresh suggestions appear based on what's being said.
            </div>
          </div>
        )}

        {/* Batches */}
        {batches.map((batch, batchIdx) => (
          <div key={batch.id} style={{ marginBottom: '28px' }}>
            {/* Batch label */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <span style={{
                fontSize: '10px', fontFamily: 'var(--font-mono)',
                color: batchIdx === 0 ? 'var(--accent)' : 'var(--text-3)',
                fontWeight: batchIdx === 0 ? 600 : 400,
              }}>
                {batchIdx === 0 ? '▶ Latest' : formatTime(batch.timestamp)}
              </span>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            </div>

            {/* 2-column grid: first card spans full width */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {batch.suggestions.map((s, i) => (
                <div key={i} style={{ gridColumn: i === 0 ? 'span 2' : 'span 1' }}>
                  <SuggestionCard
                    suggestion={s}
                    onClick={onSuggestionClick}
                    delay={batchIdx === 0 ? i * 60 : 0}
                    large={i === 0}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}
