import { describe, expect, it } from 'vitest'
import { buildPrompt, parseMessageOptions } from './client'
import { initialProfile } from '../types'

describe('message output handling', () => {
  it('accepts exactly two JSON messages', () => {
    expect(parseMessageOptions('{"messages":["One","Two"]}').map((item) => item.text)).toEqual(['One', 'Two'])
  })
  it('includes mandatory tone in the prompt', () => {
    const prompt = buildPrompt({ ...initialProfile, recipientNames: 'Riya', addressAs: 'friend', ageRange: '26–35', tone: 'professional' })
    expect(prompt).toContain('Tone: professional')
  })
})
