# TwinMind Live Suggestions

An always-on AI meeting copilot that listens to your mic, transcribes in real time, and surfaces 3 contextual suggestions every ~30 seconds. Click any suggestion for a detailed answer; type freely in the chat panel.

---

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), click the **⚙ Settings** icon, and paste your [Groq API key](https://console.groq.com). That's the only required step — no backend, no environment variables.

---

## Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | React 18 + Vite | Fast dev cycle, no boilerplate |
| Styling | CSS custom properties | Design token system without a framework |
| Transcription | Groq Whisper Large V3 | Fastest Whisper inference available |
| LLM | `llama-3.3-70b-versatile` (Groq) | Sub-second first token for suggestions + streaming chat |
| Audio capture | Web MediaRecorder API | Native chunked recording, zero dependencies |

The app calls Groq directly from the browser using the user's own API key. No server required.

---

## Layout

```
┌─────────────────────────────────────────────────────┐
│  Header: recording controls + settings + export      │
├──────────────────────────────┬──────────────────────┤
│  Suggestions (2-col grid)    │  Chat panel          │
│  · First card spans 2 cols   │  · Streaming answers │
│  · Auto-refreshes every 30s  │  · Full history      │
│  · Pause triggers refresh    │                      │
├──────────────────────────────┴──────────────────────┤
│  Transcript strip (collapsible, 44px ↔ 240px)       │
└─────────────────────────────────────────────────────┘
```

---

## Architecture

```
src/
├── api/
│   └── groq.js               # Whisper transcription, suggestion generation, streaming chat
├── hooks/
│   └── useAudioRecorder.js   # MediaRecorder → chunked audio → Whisper
├── components/
│   ├── SuggestionsPanel.jsx  # Main area: 2-column suggestion grid + auto-refresh countdown
│   ├── SuggestionCard.jsx    # Individual card (type badge, title, preview, hover lift)
│   ├── TranscriptPanel.jsx   # Collapsible bottom strip with chunk count badge
│   ├── ChatPanel.jsx         # 50% right panel, streaming SSE chat
│   └── SettingsModal.jsx     # API key + all configurable parameters
└── utils/
    ├── defaults.js           # Default prompts and model settings
    ├── errors.js             # Error classifier: maps raw API/mic errors to user messages
    ├── streamReader.js       # SSE async generator for streaming completions
    └── exportSession.js      # .txt export: transcript + suggestion batches + chat history
```

---

## Prompt Strategy

### Suggestion context window: last 500 words of transcript

The most actionable suggestions come from what's being said *right now*, not 20 minutes ago. Using the full transcript produces generic, meandering output. 500 words (~3–4 minutes of speech) captures the live pulse. The prompt also explicitly anchors to the **last 60 seconds** for suggestion relevance.

### Chat / detail context window: 3000 words

When a user asks for detail or chats freely, they want the AI to reason over the full available picture. 3000 words covers most realistic meetings while staying well inside token limits.

### Suggestion type mix

| Type | When it fires |
|------|--------------|
| `talking_point` | Relevant fact or data the speaker may not have at hand |
| `question` | A question was raised but not answered |
| `answer` | A direct question is active in the last 60s |
| `fact_check` | Something verifiable and potentially inaccurate was stated |
| `clarification` | A key term or claim is ambiguous |

`fact_check` and `answer` have strict guards in the prompt — they only fire when clearly warranted, not as defaults.

### JSON mode (`response_format: { type: 'json_object' }`)

Native JSON mode on Groq eliminates markdown-wrapped output and hallucinated keys. Simpler parsing, more reliable at high frequency.

### Streaming for chat

First token arrives in ~300ms on Groq. The chat panel renders incrementally via SSE so the user sees a response start immediately — critical during a live conversation.

---

## Recording: Pause / Resume

Pausing recording automatically triggers a suggestion refresh using whatever transcript has accumulated. This is intentional: the most natural moment to consult suggestions is the moment you stop talking.

The MediaRecorder flow:
1. `recorder.start(1000)` — accumulates 1-second data slices
2. Every N seconds, slices are flushed as a Blob → Whisper
3. On pause: `requestData()` drains the buffer, then the Blob is transcribed before the recorder pauses
4. On stop: same drain, then the mic stream is released

A 10KB minimum blob guard prevents Whisper errors on near-silence clips.

---

## Configuration (editable in Settings)

| Parameter | Default | Description |
|-----------|---------|-------------|
| Groq model | `llama-3.3-70b-versatile` | Model for suggestions + chat |
| Whisper model | `whisper-large-v3` | Transcription model |
| Chunk interval | 30s | How often audio is flushed and transcribed |
| Suggestion context | 500 words | Recent transcript sent for suggestion generation |
| Answer context | 3000 words | Transcript sent for click-through + chat answers |
| Suggestion prompt | See `defaults.js` | Full system prompt for suggestion generation |
| Detail prompt | See `defaults.js` | System prompt for on-click expansion |
| Chat prompt | See `defaults.js` | System prompt for free-form chat |

---

## Export Format

Clicking **Export** downloads a timestamped `.txt` file containing three sections:

```
TWINMIND SESSION EXPORT
Exported: 4/26/2026, 10:00:00 AM

═══════════════════════════════
TRANSCRIPT
═══════════════════════════════

[4/26/2026, 10:00:05 AM] So today we want to go over the Q2 roadmap...
[4/26/2026, 10:00:35 AM] The main concern is timeline for the auth rewrite...

═══════════════════════════════
SUGGESTIONS
═══════════════════════════════

Batch 1 · 4/26/2026, 10:01:00 AM
───────────────────────────────
1. [TALKING POINT] Auth rewrite timeline risk
   The auth rewrite touches 3 services — a 2-week estimate may be optimistic...

═══════════════════════════════
CHAT
═══════════════════════════════

[You] 4/26/2026, 10:02:00 AM
What's a realistic timeline for the auth rewrite?

[TwinMind] 4/26/2026, 10:02:01 AM
Based on the transcript, the auth rewrite spans three services...
```

---

## Tradeoffs

**Client-side only vs. backend**
No infrastructure, instant deploy, users own their API key. Tradeoff: no server-side rate limiting, and the API key lives in `localStorage`. Acceptable for a personal-use / demo tool.

**MediaRecorder chunk accumulation**
`recorder.start(1000)` fires `ondataavailable` every second. We accumulate slices and flush on an interval. The chunk boundary is approximate (±1s) — fine for a meeting copilot.

**Lightweight markdown renderer**
Instead of importing `react-markdown` (~60KB gzipped), a small regex function handles the patterns Groq actually produces: headers, bold, italics, bullet lists, inline code. Covers 95% of real output with zero bundle cost.

**Error suppression for silence**
Whisper returns a vague "could not process file" error on near-silence audio. These are silently swallowed — the user didn't do anything wrong and there's no actionable fix. All other errors (auth, rate limit, network, mic permissions) surface with specific messages.

**No auth or persistence**
The assignment scope doesn't require it. Session data lives in React state; only the API key is persisted via `localStorage`.
