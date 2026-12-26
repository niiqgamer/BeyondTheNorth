import catalog from './localization.json'

export function translator(th: boolean) {
  function t(key: keyof typeof catalog): string
  function t(english: string, thai: string): string
  function t(key: string, thai?: string) {
    if (thai !== undefined) return th ? thai : key
    return catalog[key as keyof typeof catalog][+th]
  }
  return t
}
