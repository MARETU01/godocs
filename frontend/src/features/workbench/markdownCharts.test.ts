import {expect,test} from 'vitest'
import {markdownCharts} from './markdownCharts'

test('identifies real Mermaid and GFM tables with their original line numbers',()=>{
  const source=[
    '~~~text','```mermaid','| fake |','| ---- |','~~~','',
    '> ```mermaid','> flowchart LR','> A --> B','> ```','',
    '| **Metric** | `Count` |','| --- | --- |','| Pages | 12 |',
  ].join('\n')
  expect(markdownCharts(source)).toEqual({total:2,charts:[
    {kind:'diagram',line:7,source:'flowchart LR\nA --> B'},
    {kind:'table',line:12,rows:1,columns:2,headers:['Metric','Count']},
  ]})
})
