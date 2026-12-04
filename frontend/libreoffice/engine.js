(() => {
  'use strict'

  if (parent === window) return
  const origin = location.origin
  const output = '/tmp/out/document.pdf'
  const program = new URL('bin/soffice.js', location.href)
  const formats = new Set(['docx', 'xlsx', 'pptx'])
  const maxInput = 32 * 1024 * 1024
  const maxOutput = 64 * 1024 * 1024
  const profile = `<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry">
 <item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item>
</oor:items>`
  let started = false
  let finished = false
  let poll

  const send = (message, transfer = []) => parent.postMessage(message, origin, transfer)
  function finish(error) {
    if (finished) return
    finished = true
    clearInterval(poll)
    if (error) {
      send({ type: 'libreoffice:failed', error })
      return
    }
    let result
    try {
      const { FS } = window
      if (FS.stat(output).size > maxOutput) {
        send({ type: 'libreoffice:failed', error: 'limit' })
        return
      }
      result = FS.readFile(output)
    } catch {
      send({ type: 'libreoffice:failed', error: 'processing' })
      return
    }
    send({ type: 'libreoffice:done', result }, [result.buffer])
  }

  window.addEventListener('message', event => {
    const job = event.data
    if (started || event.source !== parent || event.origin !== origin || job?.type !== 'libreoffice:convert') return
    started = true
    if (!formats.has(job.format) || !(job.input instanceof ArrayBuffer)) return finish('format')
    if (job.input.byteLength > maxInput) return finish('limit')
    const font = job.presentationFont
    if (job.format === 'pptx' && (!(font instanceof ArrayBuffer) || !font.byteLength || font.byteLength > maxInput)) {
      return finish('unavailable')
    }

    const input = '/tmp/in/document.' + job.format
    let converting = false
    function onLine(line) {
      if (/^(?:Error:|coop: thread entry threw:)/.test(line)) finish('processing')
      if (!converting && /^convert .* -> \/tmp\/out\/document\.pdf using filter\b/.test(line)) {
        converting = true
        send({ type: 'libreoffice:converting' })
      }
    }

    window.Module = {
      arguments: ['-env:UserInstallation=file:///tmp/profile', '--headless', '--nologo', '--norestore',
        '--convert-to', 'pdf', '--outdir', '/tmp/out', input],
      locateFile: name => new URL('bin/' + name, location.href).href,
      mainScriptUrlOrBlob: program.href,
      print: onLine,
      printErr: onLine,
      preRun: [() => {
        const { FS } = window
        FS.mkdirTree('/tmp/in')
        FS.mkdirTree('/tmp/out')
        FS.mkdirTree('/tmp/profile/user')
        FS.writeFile('/tmp/profile/user/registrymodifications.xcu', profile)
        if (job.format === 'pptx') {
          // Install the font before Impress measures and lays out slide text.
          FS.mkdirTree('/usr/share/fonts')
          FS.writeFile('/usr/share/fonts/NotoSansCJKsc-Regular.otf', new Uint8Array(font))
        }
        FS.writeFile(input, new Uint8Array(job.input))
      }],
      onExit: code => finish(code ? 'processing' : undefined),
      onAbort: () => finish('processing'),
    }
    // The cooperative runtime stays alive after a successful headless export.
    // Wait until it closes the output before reading from the virtual disk.
    poll = setInterval(() => {
      const { FS } = window
      if (!converting || !FS || FS.streams.some(stream => stream?.path === output)) return
      try {
        if (FS.stat(output).size > 0) finish()
      } catch {
        // The output is not on disk yet.
      }
    }, 100)
    const script = document.createElement('script')
    script.src = program.href
    script.onerror = () => finish('unavailable')
    document.body.appendChild(script)
  })

  window.addEventListener('error', () => started && finish('processing'))
  window.addEventListener('unhandledrejection', () => started && finish('processing'))
  send({ type: 'libreoffice:ready' })
})()
