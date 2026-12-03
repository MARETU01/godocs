import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BrowserJobs } from './jobs'
import { RUN_TIMEOUT } from './limits'
import type { BrowserRun } from './run'

const run = vi.hoisted(() => vi.fn())
vi.mock('./run', () => ({runBrowser:run}))

const request: BrowserRun = {
  request:{operation:'txt-docx',providerId:'text-docx',documents:['document']},
  inputs:[{document:'document',version:'original',name:'sample.txt',format:'txt',size:6,sha256:'hash'}],
  output:'docx',
}

beforeEach(()=>{
  sessionStorage.clear()
  localStorage.clear()
  run.mockReset().mockImplementation((_request:BrowserRun,signal:AbortSignal)=>new Promise((_resolve,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
  }))
})
afterEach(()=>vi.useRealTimers())

describe('device queue',()=>{
  it('cancels active work and retries the captured revision',async()=>{
    const jobs = new BrowserJobs()
    const id = jobs.add(request)
    await vi.waitFor(()=>expect(run).toHaveBeenCalledTimes(1))
    jobs.cancel(id)
    await vi.waitFor(()=>expect(jobs.snapshot()[0]?.status).toBe('cancelled'))
    jobs.retry(id)
    await vi.waitFor(()=>expect(run).toHaveBeenCalledTimes(2))
    expect(run.mock.calls[1]?.[0].inputs[0].version).toBe('original')
    jobs.leave()
  })

  it('records interruption on reload and times out work',async()=>{
    vi.useFakeTimers()
    const jobs = new BrowserJobs()
    jobs.add(request)
    await vi.waitFor(()=>expect(run).toHaveBeenCalledTimes(1))
    expect(new BrowserJobs().snapshot()[0]?.status).toBe('interrupted')
    await vi.advanceTimersByTimeAsync(RUN_TIMEOUT)
    expect(jobs.snapshot()[0]?.status).toBe('failed')
    expect(jobs.snapshot()[0]?.error).toBe('localTimeout')
  })

  it('leaves a record without document data when a tab closes',async()=>{
    const jobs = new BrowserJobs()
    jobs.add(request)
    await vi.waitFor(()=>expect(run).toHaveBeenCalledTimes(1))
    jobs.leave()
    sessionStorage.clear()
    expect(new BrowserJobs().snapshot()[0]).toMatchObject({status:'interrupted',inputs:[]})
  })

  it('restores interruption when navigation rejects the active download before pagehide',async()=>{
    let reject!: (error: Error)=>void
    run.mockImplementationOnce(()=>new Promise((_resolve,fail)=>{reject=fail}))
    const jobs = new BrowserJobs()
    jobs.add(request)
    await vi.waitFor(()=>expect(run).toHaveBeenCalledTimes(1))
    jobs.checkpoint()
    expect(jobs.snapshot()[0]?.status).toBe('running')
    reject(new Error('revisionUnavailable'))
    await vi.waitFor(()=>expect(jobs.snapshot()[0]?.status).toBe('failed'))
    expect(new BrowserJobs().snapshot()[0]).toMatchObject({status:'interrupted',error:undefined})
    jobs.leave()
    sessionStorage.clear()
    expect(new BrowserJobs().snapshot()[0]).toMatchObject({status:'interrupted',inputs:[]})
  })

  it('rejects oversized inputs before calling the download or engine',()=>{
    const jobs = new BrowserJobs()
    const input = {...request.inputs[0]!,size:33*1024*1024}
    expect(()=>jobs.add({...request,inputs:[input]})).toThrow('limit')
    expect(run).not.toHaveBeenCalled()
  })
})
