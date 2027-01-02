import { later } from './later'

// In the order in which they are most likely needed.
export const MomentsPage = later(async () => (await import('./features/moments/MomentsPage')).MomentsPage)
export const CameraScreen = later(async () => (await import('./features/moments/CameraScreen')).CameraScreen)
export const MomentComposer = later(async () => (await import('./features/moments/MomentComposer')).MomentComposer)
export const JourneyPage = later(async () => (await import('./features/journey/JourneyPage')).JourneyPage)
export const SearchDialog = later(async () => (await import('./features/search/SearchDialog')).SearchDialog)
export const ProfilePage = later(async () => (await import('./features/profile/ProfilePage')).ProfilePage)
