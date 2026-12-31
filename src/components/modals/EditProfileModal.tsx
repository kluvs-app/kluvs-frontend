import { useState, useEffect, useRef } from 'react'
import { supabase, invokeFunction, getAvatarUrl } from '../../supabase'
import { useAuth } from '../../contexts/AuthContext'
import type { Member, MemberUpdateResponse } from '../../types'
import KluvsSpinner from '../KluvsSpinner'
import BaseModal from './BaseModal'
import Button from '../ui/Button'
import Icon from '../ui/Icon'

interface EditProfileModalProps {
  isOpen: boolean
  onClose: () => void
  onProfileUpdated: () => void
  onError: (error: string) => void
  currentMember: Member | null
}

function nameInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export default function EditProfileModal({
  isOpen,
  onClose,
  onProfileUpdated,
  onError,
  currentMember,
}: EditProfileModalProps) {
  const { member } = useAuth()
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState('')
  const [handle, setHandle] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [inlineError, setInlineError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen && currentMember) {
      setName(currentMember.name)
      setHandle(currentMember.handle)
      setAvatarFile(null)
      setAvatarPreview(null)
    }
  }, [isOpen, currentMember])

  useEffect(() => {
    return () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview) }
  }, [avatarPreview])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (avatarPreview) URL.revokeObjectURL(avatarPreview)
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async () => {
    if (!name.trim() || !handle.trim() || !member) return
    try {
      setLoading(true)
      onError('')
      setInlineError(null)

      let newAvatarPath = member.avatar_path
      const previousAvatar = member.avatar_path ? getAvatarUrl(member.avatar_path) : null

      if (avatarFile) {
        const ext = avatarFile.name.split('.').pop() ?? 'jpg'
        // The backend only accepts paths under the member's own ID. A new name per
        // upload also keeps browsers from showing the cached previous picture.
        const path = `${member.id}/${Date.now()}.${ext}`
        const { error: uploadError } = await supabase.storage
          .from('member-avatars')
          .upload(path, avatarFile, { upsert: true, contentType: avatarFile.type })
        if (uploadError) throw uploadError
        newAvatarPath = path
      }

      const body: Record<string, unknown> = {
        id: member.id,
        name: name.trim(),
        books_read: member.books_read,
        handle: handle.trim(),
      }
      if (newAvatarPath !== member.avatar_path) body.avatar_path = newAvatarPath

      const { error } = await invokeFunction<MemberUpdateResponse>('member', { method: 'PUT', body })
      if (error) throw error

      // Best effort: the profile is already saved, so a failed cleanup isn't an error.
      if (avatarFile && previousAvatar) {
        await supabase.storage.from('member-avatars').remove([previousAvatar]).catch(() => {})
      }

      onClose()
      onProfileUpdated()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update profile'
      setInlineError(message)
      onError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (loading) return
    setName(currentMember?.name ?? '')
    setHandle(currentMember?.handle ?? '')
    setAvatarFile(null)
    setAvatarPreview(null)
    onError('')
    setInlineError(null)
    onClose()
  }

  if (!member) return null

  const initials = member.name ? nameInitials(member.name) : '?'
  const currentAvatarUrl = avatarPreview ?? (currentMember?.avatar_path ? getAvatarUrl(currentMember.avatar_path) : null)
  const hasChanges = name.trim() !== member.name || handle.trim() !== member.handle || avatarFile !== null

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Edit Profile"
      loading={loading}
      labelId="modal-title-edit-profile"
      footer={
        <>
          <Button
            variant="text"
            onClick={handleClose}
            disabled={loading}
          >Cancel</Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={loading || !name.trim() || !handle.trim() || !hasChanges}
          >
            {loading && <KluvsSpinner size={14} color="var(--color-on-primary)" />}
            {loading ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">

        {/* Avatar */}
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="relative group"
            aria-label="Change avatar"
          >
            <div
              className="rounded-full flex items-center justify-center text-white font-serif font-medium overflow-hidden relative"
              style={{ width: 72, height: 72, fontSize: 72 * 0.40, letterSpacing: '-0.015em', backgroundColor: 'var(--color-primary)' }}
            >
              {initials}
              {currentAvatarUrl && (
                <img
                  src={currentAvatarUrl}
                  alt="Member avatar"
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={e => { e.currentTarget.style.display = 'none' }}
                />
              )}
            </div>
            <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-[120ms]">
              <Icon name="ic_camera" className="text-white" />
            </div>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <span className="t-fine-print text-[var(--color-text-secondary)]">
            {avatarFile ? avatarFile.name : 'Click to change'}
          </span>
        </div>

        {/* Name */}
        <div>
          <label
            className="t-eyebrow" style={{
              display: 'block',
              color: 'var(--color-text-secondary)',
              marginBottom: 8,
            }}
          >Display Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Your name"
            disabled={loading}
            maxLength={100}
            autoFocus
            className="t-body-m w-full bg-[var(--color-input-bg)] border border-[var(--color-input-border)] rounded-input px-4 py-[13px] text-[var(--color-text-primary)] placeholder-[var(--color-text-secondary)] focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors"
          />
        </div>

        {/* Handle */}
        <div>
          <label
            className="t-eyebrow" style={{
              display: 'block',
              color: 'var(--color-text-secondary)',
              marginBottom: 8,
            }}
          >Handle</label>
          <div className="flex items-center bg-[var(--color-input-bg)] border border-[var(--color-input-border)] rounded-input focus-within:ring-2 focus-within:ring-primary focus-within:border-transparent transition-colors">
            <span className="t-body-m pl-4 pr-1 text-[var(--color-text-secondary)] select-none shrink-0">@</span>
            <input
              type="text"
              value={handle}
              onChange={e => setHandle(e.target.value)}
              placeholder="bookworm42"
              disabled={loading}
              maxLength={50}
              className="t-body-m flex-1 bg-transparent py-[13px] pr-4 text-[var(--color-text-primary)] placeholder-[var(--color-text-secondary)] focus:outline-none"
            />
          </div>
          {inlineError && (
            <p className="t-body-m mt-2 text-danger">{inlineError}</p>
          )}
        </div>

        {/* Discord status */}
        {currentMember?.discord_id ? (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-input"
            style={{ background: 'var(--color-bg-elevated)', border: '1px solid var(--color-divider)' }}
          >
            <Icon name="brand_discord" size={16} className="text-discord" />
            <div className="min-w-0 flex-1">
              <p className="t-eyebrow text-[var(--color-text-secondary)]">Discord</p>
              <p className="t-mono text-[var(--color-text-primary)] truncate mt-0.5">{currentMember.discord_id}</p>
            </div>
            <span className="t-fine-print text-secondary shrink-0">Connected</span>
          </div>
        ) : (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-input"
            style={{ background: 'var(--color-bg-elevated)', border: '1px solid var(--color-divider)' }}
          >
            <Icon name="brand_discord" size={16} className="text-discord opacity-40" />
            <p className="t-body-m text-[var(--color-text-secondary)] flex-1">Discord not connected</p>
          </div>
        )}
      </div>
    </BaseModal>
  )
}
