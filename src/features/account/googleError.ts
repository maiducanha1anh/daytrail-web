const MESSAGES: Record<string, string> = {
  cancelled: 'Bạn đã hủy đăng nhập bằng Google.',
  expired: 'Lượt đăng nhập Google đã hết hạn. Vui lòng thử lại.',
  link: 'Email này đã có tài khoản DayTrail. Hãy đăng nhập bằng mật khẩu, vào Góc của mình xác minh email, rồi lần sau dùng Google.',
  unverified: 'Google chưa xác minh email này nên DayTrail chưa thể dùng.',
}

export function googleErrorMessage(reason: string) {
  return MESSAGES[reason] ?? 'Chưa đăng nhập được bằng Google. Vui lòng thử lại.'
}

/** Reads and removes the reason that the server puts in the address after a failed Google sign-in. */
export function takeGoogleError() {
  const reason = /^#google-error=([a-z]+)$/.exec(window.location.hash)?.[1]
  if (!reason) return undefined
  window.history.replaceState(null, '', '#')
  return googleErrorMessage(reason)
}
