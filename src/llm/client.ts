import { CreateWebWorkerMLCEngine, type MLCEngineInterface } from '@mlc-ai/web-llm'
import type { GeneratedOption, MessageProfile } from '../types'
import { relationshipMeaning } from '../relationships'

export const DEFAULT_MODEL_ID = 'birthday-wish-qwen3-0.6B-q4f16_1-MLC'
const configuredModelId = import.meta.env.VITE_MODEL_ID || DEFAULT_MODEL_ID
const artifactBaseUrl = (import.meta.env.VITE_MODEL_ARTIFACT_BASE_URL || 'https://kurtzace-public-llms.s3.ap-south-1.amazonaws.com/models').replace(/\/$/, '')

export type ModelProgress = {
  text: string
  progress?: number
}

let worker: Worker | undefined
let enginePromise: Promise<MLCEngineInterface> | undefined

export function isWebGpuAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator
}

export async function initializeModel(onProgress: (progress: ModelProgress) => void): Promise<MLCEngineInterface> {
  if (!isWebGpuAvailable()) {
    throw new Error('WebGPU is unavailable. Use a current Chrome, Edge, or Safari browser with hardware acceleration enabled.')
  }

  if (!enginePromise) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const config = artifactBaseUrl ? {
      appConfig: {
        model_list: [{
          model: `${artifactBaseUrl}/${configuredModelId}`,
          model_id: configuredModelId,
          model_lib: `${artifactBaseUrl}/${configuredModelId}/model.wasm`,
        }],
      },
    } : undefined
    enginePromise = CreateWebWorkerMLCEngine(worker, configuredModelId, {
      ...config,
      initProgressCallback: (report) => onProgress({ text: report.text, progress: report.progress }),
    }).catch((error: unknown) => {
      enginePromise = undefined
      worker?.terminate()
      worker = undefined
      throw error
})
  }
  return enginePromise
}

export function buildPrompt(profile: MessageProfile): string {
  const relationship = profile.addressAs
    ? `${profile.addressAs}${relationshipMeaning(profile.addressAs) ? ` (${relationshipMeaning(profile.addressAs)})` : ''}`
    : 'not provided'
  const optional = [
    ['Hobbies/activity', profile.hobbies],
    ['Creative interest', profile.creativeInterest],
    ['Aspirations', profile.aspirations],
    ['Favourite show', profile.favoriteShow],
    ['Favourite music', profile.favoriteMusic],
    ['Favourite holiday', profile.favoriteHoliday],
    ['Favourite food', profile.favoriteFood],
    ['Gift preference', profile.giftPreference],
    ['Descriptors', profile.descriptors],
    ['Favourite colours', profile.colors.join(', ')],
    ['Taste', profile.taste],
    ['Profession', profile.profession],
    ['Company', profile.company],
    ['Domain', profile.domain],
    ['Country', profile.country],
    ['Gender', profile.gender],
    ['Additional information', profile.additionalInfo],
  ].filter(([, value]) => value).map(([label, value]) => `- ${label}: ${value}`).join('\n')

  const lengthRules = {
    micro: 'under 160 characters',
    short: 'under 400 characters',
    medium: 'under 1,000 characters',
    long: 'under 2,000 characters',
  } as const

  return `Create exactly two original ${profile.occasion} messages for ${profile.recipientNames}.
Tone: ${profile.tone}. Preferred greeting name: ${profile.petName || profile.addressAs || "not provided"}. Relationship/address: ${relationship}. They are a ${profile.seniority} relative to the sender, age range ${profile.ageRange || "not provided"}.
${optional || 'No additional personal details were given.'}

Rules:
- Do not claim facts not included above.
- Professional messages must be polished, warm, and appropriate for a colleague/client.
- Personal messages may be affectionate, but do not imitate any author or quote copyrighted text.
- Write each message as a complete card-ready greeting, ${lengthRules[profile.messageLength]}.
- Return only valid JSON in this exact shape: {"messages":["first message","second message"]}.`
}

export async function generateMessages(
  profile: MessageProfile,
  onDelta: (text: string) => void,
  onProgress: (progress: ModelProgress) => void,
): Promise<GeneratedOption[]> {
  const engine = await initializeModel(onProgress)
  const chunks = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: 'You write kind, original occasion messages and always follow the output format.' },
      { role: 'user', content: buildPrompt(profile) },
    ],
    temperature: 0.8,
    max_tokens: profile.messageLength === 'micro' ? 100 : profile.messageLength === 'short' ? 220 : profile.messageLength === 'medium' ? 600 : 1100,
    stream: true,
  })

  let response = ''
  for await (const chunk of chunks) {
    response += chunk.choices[0]?.delta.content ?? ''
    onDelta(response)
  }
  return parseMessageOptions(response)
}

export function parseMessageOptions(response: string): GeneratedOption[] {
  const json = response.match(/\{[\s\S]*\}/)?.[0]
  if (json) {
    try {
      const parsed = JSON.parse(json) as { messages?: unknown }
      if (Array.isArray(parsed.messages) && parsed.messages.length === 2 && parsed.messages.every((message) => typeof message === 'string')) {
        return parsed.messages.map((text, index) => ({ id: `option-${index + 1}`, text: text.trim() }))
      }
    } catch {
      // Fall through to a conservative numbered-list parser.
    }
  }
  const options = response
    .split(/(?:^|\n)\s*(?:1[.)]|2[.)])\s+/)
    .map((item) => item.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean)
  if (options.length === 2) return options.map((text, index) => ({ id: `option-${index + 1}`, text }))
  throw new Error('The local model did not return two usable messages. Try generating again.')
}

export function disposeModel() {
  worker?.terminate()
  worker = undefined
  enginePromise = undefined
}
