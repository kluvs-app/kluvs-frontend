import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import DiscussionNotesField from '../../components/DiscussionNotesField'
import type { DiscussionNote } from '../../types'

vi.mock('../../supabase', () => {
  const mockClient = { functions: { invoke: vi.fn() } }
  return {
    supabase: mockClient,
    invokeFunction: (...args: any[]) => mockClient.functions.invoke(...args),
  }
})

const existingNote: DiscussionNote = {
  id: 'note-1',
  discussion_id: 'discussion-1',
  member_id: 1,
  content: 'First thought',
  visibility: 'private',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

let invoke: ReturnType<typeof vi.fn>

beforeEach(async () => {
  vi.useFakeTimers()
  const mod = await import('../../supabase')
  invoke = (mod.supabase as any).functions.invoke
  invoke.mockImplementation((_endpoint: string, options: { method: string; body?: { content?: string } }) =>
    Promise.resolve({
      data: options.method === 'DELETE' ? null : { ...existingNote, content: options.body?.content ?? '' },
      error: null,
    })
  )
})

afterEach(() => {
  vi.useRealTimers()
})

const field = () => screen.getByRole('textbox', { name: /my notes/i })
const type = (value: string) => fireEvent.change(field(), { target: { value } })
const flush = () => act(() => vi.advanceTimersByTimeAsync(0))
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

describe('DiscussionNotesField', () => {
  it('seeds the field from the existing note and shows no status before an edit', () => {
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    expect(field()).toHaveValue('First thought')
    expect(screen.getByRole('status')).toHaveTextContent('')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('creates a note 1000 ms after the last keystroke, then updates it', async () => {
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={null} />)

    type('A')
    await wait(500)
    type('An idea')
    await wait(999)
    expect(invoke).not.toHaveBeenCalled()

    await wait(1)
    expect(invoke).toHaveBeenCalledTimes(1)
    expect(invoke).toHaveBeenCalledWith('discussion-note', {
      method: 'POST',
      body: { discussion_id: 'discussion-1', content: 'An idea' },
    })
    expect(screen.getByRole('status')).toHaveTextContent('Saved · just now')

    type('An idea, refined')
    await wait(1000)
    expect(invoke).toHaveBeenLastCalledWith('discussion-note', {
      method: 'PUT',
      body: { id: 'note-1', content: 'An idea, refined' },
    })
  })

  it('shows "Saving…" while a save is in flight', async () => {
    let resolve: (v: unknown) => void = () => {}
    invoke.mockImplementationOnce(() => new Promise(r => { resolve = r }))
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    type('Changed')
    await wait(1000)
    expect(screen.getByRole('status')).toHaveTextContent('Saving…')

    resolve({ data: { ...existingNote, content: 'Changed' }, error: null })
    await flush()
    expect(screen.getByRole('status')).toHaveTextContent('Saved · just now')
  })

  it('saves on blur without waiting for the delay', async () => {
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    type('Blurred')
    fireEvent.blur(field())
    await flush()

    expect(invoke).toHaveBeenCalledWith('discussion-note', {
      method: 'PUT',
      body: { id: 'note-1', content: 'Blurred' },
    })
  })

  it('does nothing on blur when the text has not changed', async () => {
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    fireEvent.blur(field())
    await flush()

    expect(invoke).not.toHaveBeenCalled()
  })

  it('deletes an existing note when the text is emptied', async () => {
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    type('   ')
    await wait(1000)

    expect(invoke).toHaveBeenCalledWith('discussion-note?id=note-1', { method: 'DELETE' })
  })

  it('never creates a note from blank text', async () => {
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={null} />)

    type('  ')
    await wait(1000)
    fireEvent.blur(field())
    await flush()

    expect(invoke).not.toHaveBeenCalled()
  })

  it('runs one save at a time and sends the latest text after the first finishes', async () => {
    let resolveFirst: (v: unknown) => void = () => {}
    invoke.mockImplementationOnce(() => new Promise(r => { resolveFirst = r }))
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={null} />)

    type('One')
    await wait(1000)
    type('One two')
    await wait(1000)
    expect(invoke).toHaveBeenCalledTimes(1)

    resolveFirst({ data: { ...existingNote, content: 'One' }, error: null })
    await flush()

    expect(invoke).toHaveBeenCalledTimes(2)
    expect(invoke).toHaveBeenLastCalledWith('discussion-note', {
      method: 'PUT',
      body: { id: 'note-1', content: 'One two' },
    })
  })

  it('keeps the text, shows the failure and retries on its own', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: new Error('Network down') })
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    type('Unsaved thought')
    await wait(1000)

    expect(screen.getByRole('status')).toHaveTextContent('Couldn’t save. Trying again…')
    expect(field()).toHaveValue('Unsaved thought')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await wait(1000)
    expect(invoke).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('status')).toHaveTextContent('Saved · just now')
  })

  it('saves unsaved text when the field unmounts (route leave)', async () => {
    const { unmount } = render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    type('Leaving now')
    unmount()
    await flush()

    expect(invoke).toHaveBeenCalledWith('discussion-note', {
      method: 'PUT',
      body: { id: 'note-1', content: 'Leaving now' },
    })
  })

  it('ages the saved time', async () => {
    render(<DiscussionNotesField discussionId="discussion-1" initialNote={existingNote} />)

    type('Aging')
    await wait(1000)
    expect(screen.getByRole('status')).toHaveTextContent('Saved · just now')

    await wait(5 * 60_000)
    expect(screen.getByRole('status')).toHaveTextContent('Saved · 5m')
  })
})
