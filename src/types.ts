export type Occasion = 'birthday' | 'anniversary'
export type Tone = 'personal' | 'professional'
export type Seniority = 'senior' | 'junior' | 'peer'
export type MessageLength = 'micro' | 'short' | 'medium' | 'long'

export interface MessageProfile {
  recipientNames: string
  petName: string
  occasion: Occasion
  tone: Tone
  messageLength: MessageLength
  addressAs: string
  ageRange: string
  seniority: Seniority
  hobbies: string
  creativeInterest: string
  aspirations: string
  favoriteShow: string
  favoriteMusic: string
  favoriteHoliday: string
  favoriteFood: string
  giftPreference: string
  descriptors: string
  colors: string[]
  taste: 'sweet' | 'savory' | ''
  profession: string
  company: string
  domain: string
  country: string
  gender: string
  additionalInfo: string
}

export const initialProfile: MessageProfile = {
  recipientNames: '',
  petName: '',
  occasion: 'birthday',
  tone: 'personal',
  messageLength: 'short',
  addressAs: '',
  ageRange: '',
  seniority: 'peer',
  hobbies: '',
  creativeInterest: '',
  aspirations: '',
  favoriteShow: '',
  favoriteMusic: '',
  favoriteHoliday: '',
  favoriteFood: '',
  giftPreference: '',
  descriptors: '',
  colors: [],
  taste: '',
  profession: '',
  company: '',
  domain: '',
  country: '',
  gender: '',
  additionalInfo: '',
}

export interface GeneratedOption {
  id: string
  text: string
}
