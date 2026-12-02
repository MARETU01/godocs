import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { Alert, Loading, useOperationLabel } from '../components/common'
import i18n, { i18nReady } from './index'
import en from './locales/en.json'
import zh from './locales/zh-CN.json'

afterEach(cleanup)

test('keeps locale keys aligned', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort())
})
test('renders errors, loading and operation labels in both languages', async () => {
  await i18nReady
  function Example() {
    const name = useOperationLabel()
    return <><h1>{name('docx-pdf')}</h1><Alert code="conflict"/><Loading/></>
  }
  for (const [language, messages] of [['en',en],['zh-CN',zh]] as const) {
    await i18n.changeLanguage(language)
    render(<Example/>)
    expect(screen.getByRole('heading').textContent).toBe(messages['operation.docx-pdf'])
    expect(screen.getByRole('alert').textContent).toBe(messages['error.conflict'])
    expect(screen.getByRole('status').textContent).toBe(messages.loading)
    cleanup()
  }
})
