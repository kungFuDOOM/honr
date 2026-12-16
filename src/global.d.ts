import type { DebugApi } from './debug'

declare global {
  interface Window {
    __honr?: DebugApi
  }
}

export {}
