/** Presentation only: never use these helpers to change persisted values or API parameters. */
export function landText(value: string): string {
  // Call only on user-facing text; never on routes, codes, or persisted data.
  return value.replace(/\blands?\b/g, word => word[0].toUpperCase() + word.slice(1))
}

const small = new Set(['a','an','and','as','at','by','for','from','in','of','on','or','the','to','with','vs','per','is'])
export function titleText(value: string): string {
  let i = 0
  return landText(value).replace(/\b[A-Za-z]+(?:['’][A-Za-z]+)?\b/g, word => {
    const first = i++ === 0
    if (word === 'IFAMES' || word !== word.toLowerCase()) return word
    return !first && small.has(word) ? word : word[0].toUpperCase() + word.slice(1)
  })
}
