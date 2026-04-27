import { useState, useRef, useEffect } from 'react'
import { Send, MessageSquare } from 'lucide-react'

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/** Very lightweight markdown → HTML for chat display. */
function renderMarkdown(text) {
  return text
    // Headers
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // Bold & italic
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // Unordered lists
    .replace(/^[•\-\*] (.+)$/gm, '<li>$1</li>')
    // Numbered lists
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    // Paragraphs (double newline)
    .replace(/\n\n/g, '</p><p>')
    // Single newlines
    .replace(/\n/g, '<br/>')
    // Wrap consecutive li tags in ul
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    // Wrap in p tags if not wrapped
    .replace(/^(?!<[hpu])(.+)$/gm, '<p>$1</p>')
}

function ChatMessage({ message, isStreaming }) {
  const isUser      = message.role === 'user'
  const isSuggestion = message.isSuggestion

  return (
    <div
      style={{
        display:       'flex',
        flexDirection: 'column',
        alignItems:    isUser ? 'flex-end' : 'flex-start',
        marginBottom:  '16px',
        animation:     'slide-in 0.2s ease-out',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
        <span style={{
          fontSize:   '10px',
          fontFamily: 'var(--font-mono)',
          color:      'var(--text-3)',
        }}>
          {isUser ? (isSuggestion ? 'Suggestion' : 'You') : 'TwinMind'} · {formatTime(message.timestamp)}
        </span>
      </div>

      <div
        style={{
          maxWidth:     '92%',
          padding:      '10px 14px',
          borderRadius: isUser ? '12px 12px 4px 12px' : '4px 12px 12px 12px',
          background:   isUser
            ? (isSuggestion ? 'var(--bg-4)' : 'var(--accent-dim)')
            : 'var(--bg-2)',
          border:       isUser
            ? `1px solid ${isSuggestion ? 'var(--border)' : 'rgba(16,185,129,0.25)'}`
            : '1px solid var(--border)',
          fontSize:     '13px',
          lineHeight:   1.65,
          color:        'var(--text-1)',
        }}
      >
        {isUser ? (
          <div style={{ whiteSpace: 'pre-wrap' }}
            dangerouslySetInnerHTML={{
              __html: renderMarkdown(message.content),
            }}
          />
        ) : (
          <div
            className="prose-chat"
            dangerouslySetInnerHTML={{
              __html: renderMarkdown(message.content) +
                (isStreaming ? '<span class="cursor-blink"></span>' : ''),
            }}
          />
        )}
      </div>
    </div>
  )
}

export default function ChatPanel({ messages, isLoading, onSend, hasApiKey }) {
  const [input, setInput] = useState('')
  const bottomRef = useRef(null)
  const inputRef  = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const submit = () => {
    const text = input.trim()
    if (!text || !hasApiKey || isLoading) return
    setInput('')
    onSend(text)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  // Last message is streaming if it's assistant and content is short / still loading
  const lastMsg = messages[messages.length - 1]
  const isStreamingLast = isLoading && lastMsg?.role === 'assistant'

  return (
    <div
      style={{
        width:         '50%',
        flexShrink:    0,
        display:       'flex',
        flexDirection: 'column',
        background:    'var(--bg-1)',
        overflow:      'hidden',
      }}
    >
      {/* Header */}
      <div style={{
        padding: '14px 18px 12px',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
        background: 'linear-gradient(180deg, rgba(16,185,129,0.03) 0%, transparent 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{
          fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: 'var(--text-3)', fontFamily: 'var(--font-mono)',
        }}>
          Chat
        </span>
        {messages.length > 0 && (
          <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-3)' }}>
            {messages.filter(m => m.role === 'user').length} message{messages.filter(m => m.role === 'user').length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Messages */}
      <div
        style={{
          flex:      1,
          overflowY: 'auto',
          padding:   '16px 16px',
        }}
      >
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 16px' }}>
            <MessageSquare size={28} style={{ color: 'var(--text-3)', margin: '0 auto 12px' }} />
            <div style={{ fontSize: '13px', color: 'var(--text-2)', marginBottom: '6px', fontWeight: 600 }}>
              Ask anything about your meeting
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-3)', lineHeight: 1.6 }}>
              Click a suggestion for details,<br />
              or type a question below.
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              isStreaming={isStreamingLast && i === messages.length - 1}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div
        style={{
          padding:    '12px 14px',
          borderTop:  '1px solid var(--border)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display:      'flex',
            gap:          '8px',
            alignItems:   'flex-end',
            background:   'var(--bg-2)',
            border:       '1px solid var(--border)',
            borderRadius: '10px',
            padding:      '8px 8px 8px 14px',
            transition:   'border-color 0.15s',
          }}
          onFocusCapture={(e) => (e.currentTarget.style.borderColor = 'rgba(16,185,129,0.4)')}
          onBlurCapture={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
            }}
            onKeyDown={handleKeyDown}
            placeholder={hasApiKey ? 'Ask about your meeting…' : 'Add API key in settings'}
            disabled={!hasApiKey}
            rows={1}
            style={{
              flex:       1,
              background: 'transparent',
              border:     'none',
              outline:    'none',
              color:      'var(--text-1)',
              fontSize:   '13px',
              fontFamily: 'var(--font-ui)',
              lineHeight: 1.5,
              resize:     'none',
              minHeight:  '20px',
              maxHeight:  '120px',
              overflowY:  'auto',
            }}
          />
          <button
            onClick={submit}
            disabled={!input.trim() || !hasApiKey || isLoading}
            style={{
              flexShrink:     0,
              width:          '30px',
              height:         '30px',
              borderRadius:   '6px',
              background:     input.trim() && hasApiKey && !isLoading
                ? 'var(--accent)'
                : 'var(--bg-4)',
              border:         'none',
              color:          input.trim() && hasApiKey && !isLoading
                ? '#fff'
                : 'var(--text-3)',
              cursor:         input.trim() && hasApiKey && !isLoading ? 'pointer' : 'not-allowed',
              display:        'flex',
              alignItems:     'center',
              justifyContent: 'center',
              transition:     'background 0.15s',
            }}
          >
            <Send size={13} />
          </button>
        </div>
        <div style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-3)', marginTop: '5px', paddingLeft: '2px' }}>
          Enter to send · Shift+Enter for new line
        </div>
      </div>
    </div>
  )
}
