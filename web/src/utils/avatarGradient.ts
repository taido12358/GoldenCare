/** 8 gradient pair used for member card avatars — matches Figma colour set. */
const GRADIENTS = [
  ['from-orange-400', 'to-orange-600'],
  ['from-blue-400', 'to-blue-600'],
  ['from-pink-400', 'to-rose-500'],
  ['from-yellow-400', 'to-orange-400'],
  ['from-teal-400', 'to-teal-600'],
  ['from-purple-400', 'to-purple-600'],
  ['from-green-400', 'to-emerald-600'],
  ['from-red-400', 'to-rose-600'],
] as const

export function getAvatarGradient(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  const [from, to] = GRADIENTS[Math.abs(hash) % GRADIENTS.length]
  return `bg-gradient-to-br ${from} ${to}`
}

export function getNameInitials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}
