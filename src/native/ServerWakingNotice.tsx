import { useEffect, useState } from 'react'
import { onServerWaking } from './wake'

export function ServerWakingNotice() {
  const [visible, setVisible] = useState(false)
  useEffect(() => onServerWaking(setVisible), [])
  return visible ? <div className="moment-toast server-waking" role="status"><span>Máy chủ đang khởi động, chờ khoảng một phút nhé…</span></div> : null
}
