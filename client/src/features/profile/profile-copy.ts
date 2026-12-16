// The words of the profile page, in one place so the page and its tests cannot drift apart.

export const PROFILE_TITLE = 'Profile'
export const PROFILE_DESCRIPTION = 'Your JobVault account.'

export const MEMBER_SINCE = 'Member since'

// docs/KNOWN_ISSUES.md section 3 "No profile refresh": name, email and picture are stored at the first sign-in and
// never updated, so the page says that instead of implying they follow the Google account.
export const SOURCE_NOTE =
  'Your name, email and picture come from your Google account as it was when you first signed in. JobVault doesn’t change or refresh them.'
