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
  let composing = false
  let applyingText = false
  let writerTextTimer
  const writerActions = []

  // Input can reach Qt before its modify listener reports a new generation.
  for (const type of ['pointerdown', 'keydown', 'paste', 'compositionstart', 'input', 'drop']) {
    window.addEventListener(type, event => {
      if (opened && event.isTrusted) send({type:'office:activity'})
    }, true)
  }

  function afterWriterText(action) {
    if (applyingText) writerActions.push(action)
    else action()
  }

  function insertWriterText(text) {
    if (!text) return
    afterWriterText(() => {
      applyingText = true
      port.postMessage({type:'insert-text', text})
    })
  }

  function sendWriterTextKey() {
    // Hand off to Writer in the Qt keyboard queue, after earlier caret and selection changes.
    const key = {key:'j', code:'KeyJ', ctrlKey:true, altKey:true, shiftKey:true, metaKey:true, bubbles:true, cancelable:true}
    for (const type of ['keydown','keyup']) canvas.dispatchEvent(new KeyboardEvent(type,key))
    writerTextTimer = window.setTimeout(() => port.postMessage({type:'cancel-writer-text'}),3000)
  }

  // Chromium cannot compose text into the replaced canvas element. Keep the
  // browser's input focus on a text control and forward ordinary keys to Qt.
  function enableWriterInput() {
    const input = document.querySelector('#writer-input')
    input.hidden = false
    canvas.tabIndex = 0
    canvas.addEventListener('focus', () => input.focus({preventScroll:true}))
    canvas.addEventListener('click', event => {
      input.style.left = Math.max(0, Math.min(event.clientX, innerWidth - 2)) + 'px'
      input.style.top = Math.max(0, Math.min(event.clientY, innerHeight - 20)) + 'px'
      input.focus({preventScroll:true})
    })

    for (const type of ['keydown', 'keyup']) {
      input.addEventListener(type, event => {
        event.stopPropagation()
        if (composing || event.isComposing || event.key === 'Process' || event.key === 'Dead' || event.keyCode === 229) return
        const forwarded = new KeyboardEvent(type, event)
        const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
        if (applyingText) {
          event.preventDefault()
          afterWriterText(() => canvas.dispatchEvent(forwarded))
          return
        }
        if (!canvas.dispatchEvent(forwarded) || type === 'keydown' && printable) event.preventDefault()
      })
    }
    input.addEventListener('compositionstart', () => { composing = true })
    input.addEventListener('compositionend', event => {
      composing = false
      insertWriterText(event.data)
      input.value = ''
    })
    input.addEventListener('input', event => {
      if (composing || event.isComposing) return
      if (event.inputType === 'insertText') insertWriterText(event.data)
      input.value = ''
    })
  }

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
      afterWriterText(() => port.postMessage({ type: 'save', request: message.request }))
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
    if (!composing && !event.isComposing && (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 's') {
      event.preventDefault()
      event.stopImmediatePropagation()
      afterWriterText(() => send({ type: 'office:request-save' }))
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
          if (format === 'docx') enableWriterInput()
          window.dispatchEvent(new Event('resize'))
          send({ type: 'office:opened' })
          break
        case 'modified': send({ type: 'office:modified', generation: data.generation }); break
        case 'writer-text-ready': sendWriterTextKey(); break
        case 'text-applied':
          window.clearTimeout(writerTextTimer)
          applyingText = false
          while (!applyingText && writerActions.length) writerActions.shift()()
          if (!data.ok) send({type:'office:input-error'})
          break
        case 'request-save': afterWriterText(() => send({ type: 'office:request-save' })); break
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
