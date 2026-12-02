import { spawn } from 'node:child_process'

export function supervise() {
  const children = new Set()
  const active = []
  let stopping = false
  let status = 0
  let force
  function stop() {
    if (stopping) return
    stopping = true
    for (const child of children) child.kill()
    force = setTimeout(() => {
      for (const child of children) child.kill('SIGKILL')
    }, 15000).unref()
  }
  const signal = () => stop()
  process.once('SIGINT',signal)
  process.once('SIGTERM',signal)

  function start(command, args, options) {
    if (stopping) return
    const child = spawn(command,args,{stdio:'inherit', ...options})
    children.add(child)
    active.push(new Promise(resolve => {
      child.once('error',error => {
        console.error(error.message)
        status = 1
        stop()
      })
      child.once('close',(code) => {
        children.delete(child)
        if (!stopping) status ||= code ?? 1
        stop()
        resolve()
      })
    }))
    return child
  }
  async function wait() {
    try {
      await Promise.all(active)
      return status
    } finally {
      clearTimeout(force)
      process.removeListener('SIGINT',signal)
      process.removeListener('SIGTERM',signal)
    }
  }
  return {start,stop,wait}
}
