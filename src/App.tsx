import { Presentation } from './Presentation'
import { Remote } from './Remote'

/** Пульт открывается по адресу /remote или /?remote=1. */
function isRemoteView(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path.endsWith('/remote') || path.endsWith('/remote.html')) return true
  return new URLSearchParams(window.location.search).get('remote') === '1'
}

export default function App() {
  return isRemoteView() ? <Remote /> : <Presentation />
}
