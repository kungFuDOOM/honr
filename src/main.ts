import { Session } from './game/session'
import './style.css'

const root = document.querySelector('#app')
if (!root) throw new Error('Missing root element')
const session = new Session(root as HTMLElement)
session.start()
