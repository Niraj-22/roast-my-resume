import { useState } from 'react'
import { Landing } from './features/landing/Landing'

export default function App() {
  const [notice, setNotice] = useState('')
  // The stage arrives in phase 6. Until then both buttons say so.
  const soon = () => setNotice('The stage is built in the next phase.')
  return <Landing onRoast={soon} onSample={soon} notice={notice} />
}
