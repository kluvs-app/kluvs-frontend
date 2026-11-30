import { useOutletContext } from 'react-router-dom'
import type { Dispatch, SetStateAction } from 'react'
import type { Club } from '../types'

/** What `ClubLayout` hands the club's child routes (the club page and the Discussion page). */
export interface ClubOutletContext {
  club: Club
  setClub: Dispatch<SetStateAction<Club | null>>
  /** Reloads the club in place, e.g. after a discussion is edited or deleted. */
  refreshClub: () => Promise<void>
  clubLoading: boolean
  /** Shows an action error in the layout's toast; '' or null clears it. */
  setError: (message: string | null) => void
}

export function useClubOutlet() {
  return useOutletContext<ClubOutletContext>()
}
