import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { CompetitionAttribution } from './CompetitionAttribution'

afterEach(cleanup)

test('displays the complete official attribution in both languages', () => {
  render(<CompetitionAttribution/>)
  expect(screen.getByText('2026 AI Vibe Coding 大赛').closest('[lang]')?.getAttribute('lang')).toBe('zh-CN')
  expect(screen.getByText('主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部')).toBeTruthy()
  expect(screen.getByText('2026 AI Vibe Coding Competition').closest('[lang]')?.getAttribute('lang')).toBe('en')
  expect(screen.getByText(/Presented by the Division of Intercultural Communication/).textContent).toContain('School of Humanities and Social Science')
  expect(screen.getByText(/Presented by the Division of Intercultural Communication/).textContent).toContain('The Chinese University of Hong Kong, Shenzhen')
})
