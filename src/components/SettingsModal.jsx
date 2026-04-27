import { useState } from 'react'
import { X, ChevronDown, ChevronUp } from 'lucide-react'
import { DEFAULT_SETTINGS } from '../utils/defaults'

const OVERLAY = {
  position:        'fixed',
  inset:           0,
  background:      'rgba(0,0,0,0.75)',
  backdropFilter:  'blur(4px)',
  display:         'flex',
  alignItems:      'center',
  justifyContent:  'center',
  zIndex:          100,
}

const MODAL = {
  background:    'var(--bg-1)',
  border:        '1px solid var(--border)',
  borderTop:     '2px solid var(--accent)',
  borderRadius:  '12px',
  width:         '580px',
  maxWidth:      'calc(100vw - 32px)',
  maxHeight:     '90vh',
  display:       'flex',
  flexDirection: 'column',
  overflow:      'hidden',
}

function Label({ children }) {
  return (
    <label style={{
      display:    'block',
      fontSize:   '11px',
      fontWeight: 600,
      color:      'var(--text-3)',
      fontFamily: 'var(--font-mono)',
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      marginBottom: '6px',
    }}>
      {children}
    </label>
  )
}

function Input({ value, onChange, placeholder, type = 'text', monospace = false }) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        width:        '100%',
        background:   'var(--bg-3)',
        border:       '1px solid var(--border)',
        borderRadius: '6px',
        padding:      '8px 12px',
        fontSize:     '13px',
        fontFamily:   monospace ? 'var(--font-mono)' : 'var(--font-ui)',
        color:        'var(--text-1)',
        outline:      'none',
        transition:   'border-color 0.15s',
      }}
      onFocus={(e) => (e.target.style.borderColor = 'rgba(16,185,129,0.5)')}
      onBlur={(e)  => (e.target.style.borderColor = 'var(--border)')}
    />
  )
}

function Textarea({ value, onChange, placeholder, rows = 5 }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      style={{
        width:        '100%',
        background:   'var(--bg-3)',
        border:       '1px solid var(--border)',
        borderRadius: '6px',
        padding:      '10px 12px',
        fontSize:     '12px',
        fontFamily:   'var(--font-mono)',
        color:        'var(--text-1)',
        outline:      'none',
        resize:       'vertical',
        lineHeight:   1.6,
        transition:   'border-color 0.15s',
      }}
      onFocus={(e) => (e.target.style.borderColor = 'rgba(16,185,129,0.5)')}
      onBlur={(e)  => (e.target.style.borderColor = 'var(--border)')}
    />
  )
}

function Section({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ borderBottom: '1px solid var(--border)' }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          width:          '100%',
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'space-between',
          padding:        '12px 0',
          background:     'none',
          border:         'none',
          color:          'var(--text-2)',
          fontSize:       '13px',
          fontWeight:     600,
          fontFamily:     'var(--font-ui)',
          cursor:         'pointer',
        }}
      >
        {title}
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div style={{ paddingBottom: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {children}
        </div>
      )}
    </div>
  )
}

export default function SettingsModal({ apiKey: initialKey, settings: initialSettings, onSave, onClose }) {
  const [key,  setKey]  = useState(initialKey)
  const [cfg,  setCfg]  = useState(initialSettings)

  const set = (field) => (val) => setCfg((prev) => ({ ...prev, [field]: val }))

  const handleSave = () => {
    if (!key.trim()) return
    onSave(key.trim(), cfg)
  }

  const handleReset = () => setCfg(DEFAULT_SETTINGS)

  return (
    <div style={OVERLAY} onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div style={MODAL}>
        {/* Modal header */}
        <div style={{
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'space-between',
          padding:        '18px 20px 14px',
          borderBottom:   '1px solid var(--border)',
          flexShrink:     0,
        }}>
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700 }}>Settings</div>
            <div style={{ fontSize: '12px', color: 'var(--text-3)', marginTop: '2px', fontFamily: 'var(--font-mono)' }}>
              API key, prompts, and parameters
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              style={{
                background: 'none', border: 'none',
                color: 'var(--text-2)', cursor: 'pointer',
                display: 'flex', alignItems: 'center',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {/* API Key — always visible */}
          <div style={{ marginBottom: '20px' }}>
            <Label>Groq API Key *</Label>
            <Input
              type="password"
              value={key}
              onChange={setKey}
              placeholder="gsk_…"
              monospace
            />
            <div style={{ fontSize: '11px', color: 'var(--text-3)', fontFamily: 'var(--font-mono)', marginTop: '5px' }}>
              Get yours at console.groq.com — stored only in localStorage
            </div>
          </div>

          <Section title="Model & Timing" defaultOpen>
            <div>
              <Label>Chat / Suggestions Model</Label>
              <Input value={cfg.model} onChange={set('model')} placeholder="llama-3.3-70b-versatile" monospace />
              <div style={{ fontSize: '11px', color: 'var(--text-3)', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>
                Groq model ID — e.g. llama-3.3-70b-versatile, meta-llama/llama-4-maverick-17b-128e-instruct
              </div>
            </div>
            <div>
              <Label>Whisper Model</Label>
              <Input value={cfg.whisperModel} onChange={set('whisperModel')} placeholder="whisper-large-v3" monospace />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
              <div>
                <Label>Chunk interval (s)</Label>
                <Input
                  type="number"
                  value={cfg.chunkIntervalSec}
                  onChange={(v) => set('chunkIntervalSec')(Number(v))}
                  monospace
                />
              </div>
              <div>
                <Label>Suggestion context (words)</Label>
                <Input
                  type="number"
                  value={cfg.suggestionContextWords}
                  onChange={(v) => set('suggestionContextWords')(Number(v))}
                  monospace
                />
              </div>
              <div>
                <Label>Answer context (words)</Label>
                <Input
                  type="number"
                  value={cfg.answerContextWords}
                  onChange={(v) => set('answerContextWords')(Number(v))}
                  monospace
                />
              </div>
            </div>
          </Section>

          <Section title="Live Suggestion Prompt">
            <div>
              <Textarea
                value={cfg.suggestionPrompt}
                onChange={set('suggestionPrompt')}
                rows={10}
              />
              <div style={{ fontSize: '11px', color: 'var(--text-3)', fontFamily: 'var(--font-mono)', marginTop: '5px' }}>
                Must request JSON with {"suggestions: [{type, title, preview}]"}
              </div>
            </div>
          </Section>

          <Section title="Detailed Answer Prompt (on-click)">
            <Textarea value={cfg.detailPrompt} onChange={set('detailPrompt')} rows={6} />
          </Section>

          <Section title="Chat System Prompt">
            <Textarea value={cfg.chatPrompt} onChange={set('chatPrompt')} rows={5} />
          </Section>
        </div>

        {/* Footer */}
        <div style={{
          padding:        '14px 20px',
          borderTop:      '1px solid var(--border)',
          display:        'flex',
          justifyContent: 'space-between',
          alignItems:     'center',
          flexShrink:     0,
        }}>
          <button
            onClick={handleReset}
            style={{
              background: 'none',
              border:     '1px solid var(--border)',
              borderRadius: '6px',
              color:      'var(--text-3)',
              fontSize:   '12px',
              fontFamily: 'var(--font-mono)',
              padding:    '7px 14px',
              cursor:     'pointer',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-1)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-3)')}
          >
            Reset to defaults
          </button>

          <button
            onClick={handleSave}
            disabled={!key.trim()}
            style={{
              background:   key.trim() ? 'var(--accent)' : 'var(--bg-4)',
              border:       'none',
              borderRadius: '6px',
              color:        key.trim() ? '#fff' : 'var(--text-3)',
              fontSize:     '13px',
              fontWeight:   600,
              fontFamily:   'var(--font-ui)',
              padding:      '8px 20px',
              cursor:       key.trim() ? 'pointer' : 'not-allowed',
              transition:   'background 0.15s',
            }}
          >
            Save & Continue
          </button>
        </div>
      </div>
    </div>
  )
}
