import {describe, expect, it} from 'vitest'
import {activeTab, closePane, closeTabs, dockTab, emptyLayout, openTab, panes, positions, resolveTab, resizeSplit, restoreLayout, splitPane} from './layout'

const docA = 'a'.repeat(32), docB = 'b'.repeat(32), docC = 'c'.repeat(32)
const documentTab = (id:string) => resolveTab('/editor/'+id)!
const twoDocs = () => openTab(openTab(emptyLayout(),documentTab(docA)),documentTab(docB))

describe('workspace layout',()=>{
  it('uses the same document identity for preview and edit in any group',()=>{
    const layout = splitPane(twoDocs(),'main','horizontal','second',docB)
    const result = openTab({...layout,focused:'main'},resolveTab('/office-editor/'+docB)!)
    expect(result.tabs.map(tab=>tab.id)).toEqual([docA,docB])
    expect(result.focused).toBe(layout.focused)
    expect(activeTab(result)?.href).toBe('/office-editor/'+docB)
  })

  it('docks, reorders and chooses a neighbour when an active tab closes',()=>{
    const layout = splitPane(twoDocs(),'main','vertical','first',docB)
    const reordered = dockTab(dockTab(openTab(layout,documentTab(docC)),docB,'main',docA),docC,'main',docA)
    expect(panes(reordered.root).find(pane=>pane.id==='main')?.tabs).toEqual([docB,docC,docA])
    const closed = closePane(closeTabs(reordered,[docC]),layout.focused)
    expect(panes(closed.root)).toEqual([{id:'main',tabs:[docB,docA],active:docA}])
    expect(closeTabs(closed,[docA,docB])).toEqual(emptyLayout())
  })

  it('restores a mixed split layout, proportions, active tabs and pins',()=>{
    const layout = splitPane(splitPane(twoDocs(),'main','horizontal','second',docB),'main','vertical','second')
    const next = openTab(resizeSplit(layout,'split1',.7),documentTab(docC))
    const saved = {...next,tabs:next.tabs.map(tab=>({...tab,pinned:tab.id===docB})),version:1}
    const restored = restoreLayout(JSON.stringify(saved))
    expect(restored).toEqual({root:saved.root,focused:saved.focused,tabs:saved.tabs})
    expect(positions(restored.root).panels.map(pane=>pane.rect)).toEqual([
      {x:0,y:0,width:70,height:50},{x:0,y:50,width:70,height:50},{x:70,y:0,width:30,height:100},
    ])
  })

  it('focuses a surviving tab after closing all tabs in the focused pane',()=>{
    const layout = splitPane(twoDocs(),'main','horizontal','second',docB)
    expect(activeTab(closeTabs(layout,[docB]))?.id).toBe(docA)
  })

  it('ignores unsafe URLs, duplicate placements and malformed trees',()=>{
    const layout = twoDocs()
    expect(resolveTab('/convert?op=docx-pdf&password=private')?.href).toBe('/convert?op=docx-pdf')
    expect(resolveTab('https://example.test/editor/'+docA)).toBeUndefined()
    expect(restoreLayout('{broken')).toEqual(emptyLayout())
    const repaired = restoreLayout(JSON.stringify({...layout,version:1,root:{id:'main',tabs:[docA,docA,'unknown'],active:docB}}))
    expect(repaired.tabs.map(tab=>tab.id)).toEqual([docA])
    expect(activeTab(repaired)?.id).toBe(docA)
  })
})
