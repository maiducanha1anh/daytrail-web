import { useEffect, useState } from 'react'
import { hasKeptAnswers } from '../kept'
import { onServerWaking } from './wake'

export function ServerWakingNotice() {
  const [visible, setVisible] = useState(false)
  useEffect(() => onServerWaking(setVisible), [])
  return visible ? <div className="moment-toast server-waking" role="status"><span>{hasKeptAnswers() ? 'Đang xem dữ liệu lần trước. Máy chủ cần khoảng một phút để khởi động rồi sẽ tự cập nhật.' : 'Máy chủ đang khởi động, chờ khoảng một phút nhé…'}</span></div> : null
}
