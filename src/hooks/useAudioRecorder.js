import { useRef, useState, useCallback, useEffect } from 'react'
import { transcribeAudio } from '../api/groq'
import { classifyError } from '../utils/errors'

export function useAudioRecorder({ apiKey, whisperModel, chunkIntervalSec, onChunk, onError }) {
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused,    setIsPaused]    = useState(false)

  const recorderRef  = useRef(null)
  const streamRef    = useRef(null)
  const chunksRef    = useRef([])
  const timerRef     = useRef(null)
  const mimeTypeRef  = useRef('audio/webm')

  const onChunkRef = useRef(onChunk)
  const onErrorRef = useRef(onError)
  const apiKeyRef  = useRef(apiKey)
  const modelRef   = useRef(whisperModel)

  useEffect(() => { onChunkRef.current = onChunk },      [onChunk])
  useEffect(() => { onErrorRef.current = onError },      [onError])
  useEffect(() => { apiKeyRef.current  = apiKey },       [apiKey])
  useEffect(() => { modelRef.current   = whisperModel }, [whisperModel])

  const flush = useCallback(async () => {
    if (!chunksRef.current.length) return
    const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current })
    chunksRef.current = []
    try {
      const text = await transcribeAudio(blob, apiKeyRef.current, modelRef.current)
      if (text) onChunkRef.current(text)
    } catch (err) {
      const msg = classifyError(err.message, 'whisper')
      if (msg) onErrorRef.current(msg)
    }
  }, [])

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const mime = ['audio/mp4', 'audio/webm', 'audio/ogg'].find(
        (m) => MediaRecorder.isTypeSupported(m)
      ) ?? 'audio/webm'
      mimeTypeRef.current = mime

      const recorder = new MediaRecorder(stream, { mimeType: mime })
      recorderRef.current = recorder
      chunksRef.current   = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.start(1000)
      setIsRecording(true)
      setIsPaused(false)

      timerRef.current = setInterval(flush, chunkIntervalSec * 1000)
    } catch (err) {
      onErrorRef.current(classifyError(err.name + ' ' + err.message) ?? err.message)
    }
  }, [flush, chunkIntervalSec])

  const pause = useCallback(async () => {
    if (!recorderRef.current || recorderRef.current.state !== 'recording') return

    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    // Request any buffered data, then pause
    recorderRef.current.requestData()
    await new Promise((r) => setTimeout(r, 80))
    recorderRef.current.pause()

    const totalSize = chunksRef.current.reduce((s, c) => s + c.size, 0)
    if (totalSize > 10000) await flush()
    setIsPaused(true)
  }, [flush])

  const resume = useCallback(() => {
    if (!recorderRef.current || recorderRef.current.state !== 'paused') return

    recorderRef.current.resume()
    setIsPaused(false)

    timerRef.current = setInterval(flush, chunkIntervalSec * 1000)
  }, [flush, chunkIntervalSec])

  const stop = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    if (recorderRef.current) {
      const state = recorderRef.current.state
      if (state === 'paused') recorderRef.current.resume()
      await new Promise((resolve) => {
        recorderRef.current.onstop = resolve
        recorderRef.current.stop()
      })
      recorderRef.current = null
    }

    // Only flush if there's enough audio to avoid Whisper errors on tiny clips
    const totalSize = chunksRef.current.reduce((s, c) => s + c.size, 0)
    if (totalSize > 10000) await flush()

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }

    setIsRecording(false)
    setIsPaused(false)
  }, [flush])

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
  }, [])

  return { isRecording, isPaused, start, pause, resume, stop }
}
