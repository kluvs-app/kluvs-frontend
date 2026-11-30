import { useState, useEffect, useRef, useCallback } from 'react'
import { invokeFunction } from '../supabase'
import type { DiscussionNote } from '../types'
import { formatRelativeTime } from '../utils/dates'

interface DiscussionNotesFieldProps {
  discussionId: string
  initialNote: DiscussionNote | null
}

type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  | { kind: 'failed' }

/** Pause in typing before a save (`component.input-field.autosave-delay`). */
const AUTOSAVE_DELAY_MS = 1000
/** Retries after a failed save back off from the autosave delay up to this cap. */
const MAX_RETRY_DELAY_MS = 30_000
/** How often "Saved · …" re-ages. */
const AGE_TICK_MS = 60_000

/** True when the trimmed text differs from what the server holds (no note counts as ''). */
const hasUnsavedText = (text: string, note: DiscussionNote | null) => text.trim() !== (note?.content ?? '')

export default function DiscussionNotesField({ discussionId, initialNote }: DiscussionNotesFieldProps) {
  const [text, setText] = useState(initialNote?.content ?? '')
  const [status, setStatus] = useState<SaveStatus>({ kind: 'idle' })
  const [, setAgeTick] = useState(0)

  // The save loop reads these instead of state so a save started by one render
  // (or after unmount, on route leave) always sees the latest text and note.
  const textRef = useRef(text)
  const noteRef = useRef(initialNote)
  const inFlightRef = useRef<Promise<void> | null>(null)
  const pendingRef = useRef(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const failuresRef = useRef(0)
  const mountedRef = useRef(true)

  const clearTimers = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (retryRef.current) clearTimeout(retryRef.current)
    debounceRef.current = null
    retryRef.current = null
  }, [])

  // One save at a time. A save requested while one is in flight runs right after it,
  // with whatever the text is by then.
  const save = useCallback((): Promise<void> => {
    if (inFlightRef.current) {
      pendingRef.current = true
      return inFlightRef.current
    }

    const run = async () => {
      do {
        pendingRef.current = false
        if (!hasUnsavedText(textRef.current, noteRef.current)) continue

        const content = textRef.current.trim()
        const note = noteRef.current
        setStatus({ kind: 'saving' })
        try {
          if (!note) {
            const { data, error } = await invokeFunction<DiscussionNote>('discussion-note', {
              method: 'POST',
              body: { discussion_id: discussionId, content },
            })
            if (error) throw error
            noteRef.current = data
          } else if (!content) {
            const { error } = await invokeFunction<null>(
              `discussion-note?id=${encodeURIComponent(note.id)}`,
              { method: 'DELETE' }
            )
            if (error) throw error
            noteRef.current = null
          } else {
            const { data, error } = await invokeFunction<DiscussionNote>('discussion-note', {
              method: 'PUT',
              body: { id: note.id, content },
            })
            if (error) throw error
            noteRef.current = data
          }
          failuresRef.current = 0
          setStatus({ kind: 'saved', at: new Date() })
        } catch {
          // The text stays in the field; retry on our own, backing off. After a route
          // leave there's no field left to retry for, so the leave-time save tries once.
          setStatus({ kind: 'failed' })
          if (!mountedRef.current) return
          const delay = Math.min(AUTOSAVE_DELAY_MS * 2 ** failuresRef.current, MAX_RETRY_DELAY_MS)
          failuresRef.current += 1
          retryRef.current = setTimeout(() => { save() }, delay)
          return
        }
      } while (pendingRef.current)
    }

    const promise = run().finally(() => { inFlightRef.current = null })
    inFlightRef.current = promise
    return promise
  }, [discussionId])

  // Route leave: save whatever is unsaved. The request isn't tied to this component,
  // so it completes after unmount.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearTimers()
      if (hasUnsavedText(textRef.current, noteRef.current)) save()
    }
  }, [save, clearTimers])

  // Re-age "Saved · just now" while it shows.
  useEffect(() => {
    if (status.kind !== 'saved') return
    const id = setInterval(() => setAgeTick(t => t + 1), AGE_TICK_MS)
    return () => clearInterval(id)
  }, [status.kind])

  const handleChange = (value: string) => {
    setText(value)
    textRef.current = value
    clearTimers()
    debounceRef.current = setTimeout(() => { save() }, AUTOSAVE_DELAY_MS)
  }

  const handleBlur = () => {
    clearTimers()
    save()
  }

  return (
    <div>
      <textarea
        value={text}
        onChange={e => handleChange(e.target.value)}
        onBlur={handleBlur}
        aria-label="My notes"
        placeholder="Jot down a thought, question, or reflection to bring to the discussion."
        rows={8}
        className="t-body-l w-full bg-[var(--color-input-bg)] border border-[var(--color-input-border)] rounded-input px-4 py-3 text-[var(--color-text-primary)] placeholder-[var(--color-text-placeholder)] focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors duration-[120ms] resize-y"
      />
      <p
        role="status"
        aria-live="polite"
        className={[
          't-fine-print text-right mt-1 min-h-4',
          status.kind === 'failed' ? 'text-danger' : 'text-[var(--color-text-placeholder)]',
        ].join(' ')}
      >
        {status.kind === 'saving' && 'Saving…'}
        {status.kind === 'saved' && `Saved · ${formatRelativeTime(status.at)}`}
        {status.kind === 'failed' && 'Couldn’t save. Trying again…'}
      </p>
    </div>
  )
}
