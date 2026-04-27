import { useState, useCallback, useRef, useEffect } from 'react'
import { Settings, Download, Mic, MicOff, Pause, Play, Square } from 'lucide-react'

import { useAudioRecorder } from './hooks/useAudioRecorder'
import { generateSuggestions, streamChat } from './api/groq'
import { readStream } from './utils/streamReader'
import { exportSession } from './utils/exportSession'
import { DEFAULT_SETTINGS } from './utils/defaults'
import { classifyError } from './utils/errors'

import TranscriptPanel from './components/TranscriptPanel'
import SuggestionsPanel from './components/SuggestionsPanel'
import ChatPanel from './components/ChatPanel'
import SettingsModal from './components/SettingsModal'

export default function App() {
  // ─── Persisted API key ───────────────────────────────────────────────────
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem('tm_api_key') ?? ''
  )
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [showSettings, setShowSettings] = useState(
    () => !localStorage.getItem('tm_api_key')
  )

  // ─── Core session state ──────────────────────────────────────────────────
  const [transcriptLines, setTranscriptLines] = useState([])
  const [suggestionBatches, setSuggestionBatches] = useState([])
  const [chatMessages, setChatMessages] = useState([])

  // ─── Loading / error flags ───────────────────────────────────────────────
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)
  const [suggestionsError, setSuggestionsError] = useState(null)
  const [chatLoading, setChatLoading] = useState(false)
  const [micError, setMicError] = useState(null)
  const [transcriptOpen, setTranscriptOpen] = useState(false)

  // ─── Auto-refresh countdown ──────────────────────────────────────────────
  const [autoRefreshIn, setAutoRefreshIn] = useState(null)
  const countdownRef = useRef(null)

  // ─── Refs for latest values in async callbacks ───────────────────────────
  const transcriptRef    = useRef([])
  const settingsRef      = useRef(settings)
  const apiKeyRef        = useRef(apiKey)
  const chatMessagesRef  = useRef(chatMessages)

  useEffect(() => { transcriptRef.current   = transcriptLines }, [transcriptLines])
  useEffect(() => { settingsRef.current     = settings },        [settings])
  useEffect(() => { apiKeyRef.current       = apiKey },          [apiKey])
  useEffect(() => { chatMessagesRef.current = chatMessages },    [chatMessages])


  // ─── Countdown helpers ────────────────────────────────────────────────────

  const stopCountdown = useCallback(() => {
    if (countdownRef.current) clearInterval(countdownRef.current)
    countdownRef.current = null
    setAutoRefreshIn(null)
  }, [])

  const startCountdown = useCallback(() => {
    if (countdownRef.current) clearInterval(countdownRef.current)
    let secs = settingsRef.current.chunkIntervalSec
    setAutoRefreshIn(secs)
    countdownRef.current = setInterval(() => {
      secs -= 1
      if (secs <= 0) {
        if (countdownRef.current) clearInterval(countdownRef.current)
        countdownRef.current = null
        setAutoRefreshIn(null)
      } else {
        setAutoRefreshIn(secs)
      }
    }, 1000)
  }, [])

  // ─── Helpers ─────────────────────────────────────────────────────────────

  /** Pull the last N words from the current transcript as a flat string. */
  const getContext = useCallback((wordLimit) => {
    const words = transcriptRef.current
      .map((l) => l.text)
      .join(' ')
      .split(/\s+/)
      .filter(Boolean)
    return words.slice(-wordLimit).join(' ')
  }, [])

  /** Fetch fresh suggestions and prepend a new batch. */
  const refreshSuggestions = useCallback(async () => {
    const cfg = settingsRef.current
    const key = apiKeyRef.current
    if (!key || !transcriptRef.current.length) return

    setSuggestionsLoading(true)
    setSuggestionsError(null)

    try {
      const words = transcriptRef.current
        .map((l) => l.text)
        .join(' ')
        .split(/\s+/)
        .filter(Boolean)

      const suggestions = await generateSuggestions(words, cfg, key)

      setSuggestionBatches((prev) => [
        { id: Date.now(), timestamp: new Date(), suggestions },
        ...prev,
      ])
    } catch (err) {
      setSuggestionsError(classifyError(err.message) ?? err.message)
    } finally {
      setSuggestionsLoading(false)
    }
  }, [])

  // ─── Audio recording ─────────────────────────────────────────────────────

  const handleChunk = useCallback((text) => {
    const line = { id: Date.now(), text, timestamp: new Date() }
    // Update ref synchronously so refreshSuggestions sees the new chunk immediately
    transcriptRef.current = [...transcriptRef.current, line]
    setTranscriptLines(transcriptRef.current)
    setMicError(null)
    startCountdown()
  }, [startCountdown])

  const { isRecording, isPaused, start: _start, pause: _pause, resume: _resume, stop: _stop } = useAudioRecorder({
    apiKey,
    whisperModel:     settings.whisperModel,
    chunkIntervalSec: settings.chunkIntervalSec,
    onChunk:          handleChunk,
    onError:          setMicError,
  })

  const start = useCallback(async () => {
    await _start()
    startCountdown()
  }, [_start, startCountdown])

  const pause = useCallback(async () => {
    stopCountdown()
    await _pause()
    refreshSuggestions()
  }, [_pause, stopCountdown, refreshSuggestions])

  const resume = useCallback(() => {
    _resume()
    startCountdown()
  }, [_resume, startCountdown])

  const stop = useCallback(async () => {
    stopCountdown()
    await _stop()
  }, [_stop, stopCountdown])

  // ─── Streaming chat helper ────────────────────────────────────────────────

  const streamResponse = useCallback(async (apiMessages, systemPrompt) => {
    const id = Date.now()
    setChatMessages((prev) => [
      ...prev,
      { id, role: 'assistant', content: '', timestamp: new Date() },
    ])
    setChatLoading(true)

    try {
      const body = await streamChat({
        messages:     apiMessages,
        systemPrompt,
        model:        settingsRef.current.model,
        apiKey:       apiKeyRef.current,
      })

      for await (const delta of readStream(body)) {
        setChatMessages((prev) =>
          prev.map((m) => (m.id === id ? { ...m, content: m.content + delta } : m))
        )
      }
    } catch (err) {
      const msg = classifyError(err.message) ?? err.message
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, content: `⚠️ ${msg}` } : m
        )
      )
    } finally {
      setChatLoading(false)
    }
  }, [])

  // ─── Suggestion click → detailed answer ──────────────────────────────────

  const handleSuggestionClick = useCallback((suggestion) => {
    const cfg = settingsRef.current
    const userMsg = {
      id:          Date.now(),
      role:        'user',
      content:     `**${suggestion.title}**\n\n${suggestion.preview}`,
      timestamp:   new Date(),
      isSuggestion: true,
    }
    setChatMessages((prev) => [...prev, userMsg])

    const context = getContext(cfg.answerContextWords)
    const systemPrompt =
      `${cfg.detailPrompt}\n\nMeeting transcript context:\n${context || '(No transcript yet)'}`

    const apiMessages = [
      {
        role: 'user',
        content:
          `I clicked on this suggestion during my meeting:\n\n` +
          `Title: "${suggestion.title}"\n` +
          `Preview: "${suggestion.preview}"\n\n` +
          `Please give me a thorough, structured answer.`,
      },
    ]

    streamResponse(apiMessages, systemPrompt)
  }, [getContext, streamResponse])

  // ─── User chat message ────────────────────────────────────────────────────

  const handleChatSend = useCallback((text) => {
    const cfg = settingsRef.current
    const userMsg = { id: Date.now(), role: 'user', content: text, timestamp: new Date() }

    setChatMessages((prev) => [...prev, userMsg])

    const context = getContext(cfg.answerContextWords)
    const systemPrompt =
      `${cfg.chatPrompt}\n\nMeeting transcript:\n${context || '(No transcript yet)'}`

    const apiMessages = [
      ...chatMessagesRef.current.filter((m) => m.content),
      { role: 'user', content: text },
    ].map((m) => ({ role: m.role, content: m.content }))

    streamResponse(apiMessages, systemPrompt)
  }, [getContext, streamResponse])

  // ─── Settings save ────────────────────────────────────────────────────────

  const handleSaveSettings = useCallback((newKey, newSettings) => {
    setApiKey(newKey)
    setSettings(newSettings)
    localStorage.setItem('tm_api_key', newKey)
    setShowSettings(false)
    setMicError(null)
  }, [])

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div
      style={{
        display:        'flex',
        flexDirection:  'column',
        height:         '100vh',
        background:     'var(--bg-0)',
        color:          'var(--text-1)',
        fontFamily:     'var(--font-ui)',
        overflow:       'hidden',
      }}
    >
      {/* ── Header ── */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 20px', height: '54px', flexShrink: 0,
        borderBottom: '1px solid var(--border)',
        background: 'linear-gradient(180deg, rgba(16,185,129,0.04) 0%, transparent 100%)',
      }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '180px' }}>
          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 8px rgba(16,185,129,0.7)', display: 'inline-block', flexShrink: 0 }} />
          <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.02em' }}>TwinMind</span>
          <span style={{ width: '1px', height: '13px', background: 'var(--border)', display: 'inline-block' }} />
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-3)', letterSpacing: '0.06em' }}>
            live copilot
          </span>
        </div>

        {/* Center: recording controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isRecording && !isPaused && autoRefreshIn != null && (
            <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-3)' }}>
              auto in {autoRefreshIn}s
            </span>
          )}
          {isRecording && !isPaused && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444', display: 'inline-block', animation: 'pulse-ring 1.4s infinite' }} />
              <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: '#ef4444' }}>REC</span>
            </div>
          )}
          {isPaused && (
            <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: '#f59e0b' }}>PAUSED</span>
          )}
          {micError && (
            <span style={{
              fontSize: '11px', color: '#fca5a5', fontFamily: 'var(--font-mono)',
              maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
              padding: '3px 10px', borderRadius: '20px',
            }}>
              ⚠ {micError}
            </span>
          )}

          {/* Idle → Start */}
          {!isRecording && (
            <button onClick={start} disabled={!apiKey} style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '8px 20px', borderRadius: '24px',
              background: apiKey ? 'var(--accent)' : 'var(--bg-3)',
              border: 'none',
              color: apiKey ? '#fff' : 'var(--text-3)',
              fontSize: '13px', fontWeight: 600,
              cursor: apiKey ? 'pointer' : 'not-allowed',
              boxShadow: apiKey ? '0 0 16px rgba(16,185,129,0.3)' : 'none',
              transition: 'all 0.2s',
            }}>
              <Mic size={13} />
              {apiKey ? 'Start Recording' : 'Add API key first'}
            </button>
          )}

          {/* Recording → Pause + Stop */}
          {isRecording && !isPaused && (
            <>
              <button onClick={pause} style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '8px 18px', borderRadius: '24px',
                background: 'rgba(245,158,11,0.12)',
                border: '1px solid rgba(245,158,11,0.35)',
                color: '#f59e0b', fontSize: '13px', fontWeight: 600,
                cursor: 'pointer', transition: 'all 0.2s',
              }}>
                <Pause size={12} fill="currentColor" /> Pause
              </button>
              <button onClick={stop} style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '8px 18px', borderRadius: '24px',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                color: '#ef4444', fontSize: '13px', fontWeight: 600,
                cursor: 'pointer', transition: 'all 0.2s',
              }}>
                <Square size={11} fill="currentColor" /> Stop
              </button>
            </>
          )}

          {/* Paused → Resume + Stop */}
          {isPaused && (
            <>
              <button onClick={resume} style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '8px 18px', borderRadius: '24px',
                background: 'var(--accent)',
                border: 'none',
                color: '#fff', fontSize: '13px', fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 0 14px rgba(16,185,129,0.3)',
                transition: 'all 0.2s',
              }}>
                <Play size={12} fill="currentColor" /> Resume
              </button>
              <button onClick={stop} style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '8px 18px', borderRadius: '24px',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                color: '#ef4444', fontSize: '13px', fontWeight: 600,
                cursor: 'pointer', transition: 'all 0.2s',
              }}>
                <Square size={11} fill="currentColor" /> Stop
              </button>
            </>
          )}

        </div>

        {/* Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: '180px', justifyContent: 'flex-end' }}>
          <button
            onClick={() => exportSession({ transcriptLines, suggestionBatches, chatMessages })}
            title="Export session"
            style={{
              display: 'flex', alignItems: 'center', gap: '5px',
              padding: '5px 12px', borderRadius: '20px',
              background: 'transparent', border: '1px solid var(--border)',
              color: 'var(--text-2)', fontSize: '11px', fontFamily: 'var(--font-mono)',
              cursor: 'pointer', transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-hover)'; e.currentTarget.style.color = 'var(--accent)' }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-2)' }}
          >
            <Download size={11} /> Export
          </button>
          <button
            onClick={() => setShowSettings(true)} title="Settings"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: '32px', height: '32px', borderRadius: '50%',
              background: 'transparent', border: '1px solid var(--border)',
              color: 'var(--text-2)', cursor: 'pointer', transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-hover)'; e.currentTarget.style.color = 'var(--accent)' }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-2)' }}
          >
            <Settings size={13} />
          </button>
        </div>
      </header>

      {/* ── Main content: suggestions + chat ── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <SuggestionsPanel
          batches={suggestionBatches}
          isLoading={suggestionsLoading}
          error={suggestionsError}
          onRefresh={refreshSuggestions}
          onClear={() => setSuggestionBatches([])}
          onSuggestionClick={handleSuggestionClick}
          hasTranscript={transcriptLines.length > 0}
          autoRefreshIn={autoRefreshIn}
        />
        <ChatPanel
          messages={chatMessages}
          isLoading={chatLoading}
          onSend={handleChatSend}
          hasApiKey={!!apiKey}
        />
      </div>

      {/* ── Transcript strip (bottom, collapsible) ── */}
      <TranscriptPanel
        transcriptLines={transcriptLines}
        isOpen={transcriptOpen}
        onToggle={() => setTranscriptOpen((p) => !p)}
      />

      {/* ── Settings modal ── */}
      {showSettings && (
        <SettingsModal
          apiKey={apiKey}
          settings={settings}
          onSave={handleSaveSettings}
          onClose={apiKey ? () => setShowSettings(false) : null}
        />
      )}
    </div>
  )
}
