(() => {
  'use strict'

  if (window.parent === window) return
  const origin = location.origin
  const canvas = document.querySelector('#qtcanvas')
  const formats = new Set(['docx', 'xlsx', 'pptx'])
  const limit = 64 * 1024 * 1024
  const send = (data, transfer = []) => parent.postMessage(data, origin, transfer)
  let port
  let opened = false
  let format

  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== origin || !port) return
    const message = event.data
    if (!opened && message?.type === 'office:open' && formats.has(message.format) &&
        message.bytes instanceof ArrayBuffer && message.bytes.byteLength > 0 && message.bytes.byteLength <= limit) {
      opened = true
      format = message.format
      try {
        FS.writeFile('/tmp/godocs-input.' + format, new Uint8Array(message.bytes))
        port.postMessage({ type: 'open', format })
      } catch { send({ type: 'office:error' }) }
    } else if (opened && message?.type === 'office:save' && Number.isSafeInteger(message.request)) {
      port.postMessage({ type: 'save', request: message.request })
    }
  })

  window.Module = {
    canvas,
    arguments: ['-env:UserInstallation=file:///tmp/godocs-profile', '--nologo', '--norestore', '--nodefault'],
    locateFile: name => new URL(name, location.href).href,
    mainScriptUrlOrBlob: new URL('soffice.js', location.href).href,
    uno_scripts: ['./zeta.js', './office-thread.js'],
    print: () => {},
    printErr: () => {},
    onAbort: () => send({ type: 'office:error' }),
    preRun: [() => {
      const font = 'NotoSansCJKsc-Regular.otf'
      Module.addRunDependency(font)
      fetch(font).then(response => {
        if (!response.ok) throw new Error('font')
        return response.arrayBuffer()
      }).then(bytes => {
        FS.mkdirTree('/usr/share/fonts')
        FS.writeFile('/usr/share/fonts/' + font, new Uint8Array(bytes))
        Module.removeRunDependency(font)
      }).catch(() => send({ type: 'office:error' }))
    }],
  }
  window.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 's') {
      event.preventDefault()
      event.stopImmediatePropagation()
      send({ type: 'office:request-save' })
    }
  }, true)
  canvas.addEventListener('wheel', event => event.preventDefault(), { passive: false })
  canvas.addEventListener('contextmenu', event => event.preventDefault())
  const glue = document.createElement('script')
  glue.src = 'soffice.js'
  glue.onerror = () => send({ type: 'office:error' })
  glue.onload = async () => {
    try {
      port = await window.Module.uno_main
      port.onmessage = ({data}) => {
        switch (data.type) {
        case 'ready': send({ type: 'office:ready' }); break
        case 'opened':
          window.dispatchEvent(new Event('resize'))
          send({ type: 'office:opened' })
          break
        case 'modified': send({ type: 'office:modified', generation: data.generation }); break
        case 'request-save': send({ type: 'office:request-save' }); break
        case 'saved': {
          const file = '/tmp/godocs-output.' + format
          try {
            if (FS.stat(file).size > limit) throw new Error('limit')
            const bytes = FS.readFile(file).buffer
            send({ type: 'office:saved', request: data.request, generation: data.generation, bytes }, [bytes])
          } catch {
            send({ type: 'office:error', request: data.request })
          } finally {
            try { FS.unlink(file) } catch { /* Output is transient. */ }
          }
          break
        }
        case 'error': send({ type: 'office:error', request: data.request }); break
        }
      }
    } catch { send({ type: 'office:error' }) }
  }
  document.head.append(glue)
})()
