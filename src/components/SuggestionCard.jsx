import { TYPE_LABELS } from '../utils/defaults'

const TYPE_ICONS = {
  question:      '?',
  answer:        '→',
  talking_point: '◆',
  fact_check:    '⚑',
  clarification: '~',
}

export default function SuggestionCard({ suggestion, onClick, delay = 0, large = false }) {
  const { type, title, preview } = suggestion
  const badgeClass = `badge-${type}`
  const cardClass  = `card-${type}`
  const icon = TYPE_ICONS[type] ?? '·'

  return (
    <button
      onClick={() => onClick(suggestion)}
      className={`animate-slide-in ${cardClass}`}
      style={{
        animationDelay:    `${delay}ms`,
        opacity:           0,
        animationFillMode: 'forwards',
        width:             '100%',
        textAlign:         'left',
        padding:           large ? '16px 18px 16px 20px' : '12px 14px 12px 16px',
        borderRadius:      '8px',
        background:        'var(--bg-2)',
        border:            '1px solid var(--border)',
        cursor:            'pointer',
        transition:        'background 0.15s, transform 0.1s',
        display:           'block',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform  = 'translateY(-2px)'
        e.currentTarget.style.boxShadow  = '0 8px 24px rgba(0,0,0,0.3)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform  = 'translateY(0)'
        e.currentTarget.style.boxShadow  = 'none'
      }}
    >
      {/* Type badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px' }}>
        <span className={badgeClass} style={{
          fontFamily: 'var(--font-mono)', fontSize: '11px',
          fontWeight: 500, padding: '1px 6px',
        }}>
          {icon} {TYPE_LABELS[type] ?? type}
        </span>
      </div>

      {/* Title */}
      <div style={{
        fontSize: '13px', fontWeight: 600,
        color: 'var(--text-1)', marginBottom: '5px', lineHeight: 1.4,
      }}>
        {title}
      </div>

      {/* Preview */}
      <div style={{ fontSize: '12.5px', color: 'var(--text-2)', lineHeight: 1.6 }}>
        {preview}
      </div>
    </button>
  )
}
