'use strict'

Module.zetajs.then(api => {
  const css = api.uno.com.sun.star
  const desktop = css.frame.Desktop.create(api.getUnoComponentContext())
  const port = api.mainPort
  const property = (Name, Value) => new css.beans.PropertyValue({Name, Value})
  const filters = {docx:'Office Open XML Text', xlsx:'Calc MS Excel 2007 XML', pptx:'Impress MS PowerPoint 2007 XML'}
  let document
  let format
  let exporting = false
  let generation = 0

  // Route the native Save button to the workspace instead of the virtual file picker.
  function connectSaveCommand(frame) {
    const command = '.uno:Save'
    const save = api.unoObject([css.frame.XDispatch], {
      dispatch: () => port.postMessage({type:'request-save'}),
      addStatusListener: (listener, url) => listener.statusChanged(new css.frame.FeatureStateEvent({
        Source: save, FeatureURL: url, IsEnabled: true, Requery: false,
      })),
      removeStatusListener: () => {},
    })
    let master = null
    let slave = null
    const queryDispatch = (url, target, flags) => url.Complete === command ? save :
      slave?.queryDispatch(url, target, flags) ?? null
    frame.registerDispatchProviderInterceptor(api.unoObject([css.frame.XDispatchProviderInterceptor, css.frame.XInterceptorInfo], {
      getInterceptedURLs: () => [command],
      getMasterDispatchProvider: () => master,
      setMasterDispatchProvider: provider => { master = provider },
      getSlaveDispatchProvider: () => slave,
      setSlaveDispatchProvider: provider => { slave = provider },
      queryDispatch,
      queryDispatches: requests => requests.map(request =>
        queryDispatch(request.FeatureURL, request.FrameName, request.SearchFlags)),
    }))
  }

  port.onmessage = ({data}) => {
    try {
      if (data.type === 'open' && !document && Object.hasOwn(filters, data.format)) {
        format = data.format
        document = desktop.loadComponentFromURL('file:///tmp/godocs-input.' + format, '_default', 0, [
          property('MacroExecutionMode', new api.Any(api.type.short, Number(css.document.MacroExecMode.NEVER_EXECUTE))),
          property('UpdateDocMode', new api.Any(api.type.short, Number(css.document.UpdateDocMode.NO_UPDATE))),
        ])
        if (!document) throw new Error('open')
        const frame = document.getCurrentController().getFrame()
        connectSaveCommand(frame)
        frame.getContainerWindow().FullScreen = true
        document.addModifyListener(api.unoObject([css.util.XModifyListener], {
          modified: () => {
            if (!exporting) port.postMessage({type:'modified', generation:++generation})
          },
          disposing: () => {},
        }))
        port.postMessage({type:'opened'})
      } else if (data.type === 'save' && document) {
        exporting = true
        try {
          document.storeToURL('file:///tmp/godocs-output.' + format, [property('FilterName', filters[format]), property('Overwrite', true)])
        } finally {
          exporting = false
        }
        port.postMessage({type:'saved', request:data.request, generation})
      }
    } catch {
      port.postMessage({type:'error', request:data.request})
    }
  }
  port.postMessage({type:'ready'})
}).catch(() => Module.uno_mainPort?.postMessage({type:'error'}))
