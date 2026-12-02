import { cp, rm } from 'node:fs/promises'

const source = new URL('../frontend/dist/', import.meta.url)
const target = new URL('../internal/webassets/dist/', import.meta.url)
await rm(target, { recursive: true, force: true })
await cp(source, target, { recursive: true })
