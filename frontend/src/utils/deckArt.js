import ygoproArchetypes from "./ygoproArchetypes.json"

export const MOKEY_MOKEY_ID = 27288416 // Mokey Mokey para decks desconhecidos / sem arquétipo identificado

// Overrides explícitos e prioritários da Liga FCS (solicitados pelo usuário)
const FCS_OVERRIDES = [
  { pattern: /toon.*tri-?brigade|tri-?brigade.*toon/i, id: 7293697, name: "Perfect Toon World" },
  { pattern: /witchcrafter/i, id: 9603252, name: "Witchcrafter Vice-Madame" },
  { pattern: /elfnote/i, id: 59581480, name: "Elfnote Tinia" },
  { pattern: /mitsurugi/i, id: 13332685, name: "Ame no Habakiri no Mitsurugi" },
  { pattern: /dracotail/i, id: 1498449, name: "Dracotail Faimena" },
  { pattern: /yummy/i, id: 30581601, name: "Yummy☆Snatchy" },
  { pattern: /clown\s*(crew|clan)?/i, id: 82159583, name: "Clown Crew Biancaviso" },
  { pattern: /sacred\s*beast/i, id: 69890967, name: "Raviel, Lord of Phantasms" },
  { pattern: /cubic/i, id: 77387463, name: "Crimson Nova the Dark Cubic Lord" },
  { pattern: /deskbot/i, id: 51102998, name: "Deskbot 003" },
  { pattern: /felgrand/i, id: 6075801, name: "Divine Dragon Lord Felgrand" }
]

// Lista de chaves do YGOPRODeck ordenadas por tamanho decrescente (ex: "clown crew" antes de "clown")
const SORTED_YGOPRO_KEYS = Object.keys(ygoproArchetypes).sort((a, b) => b.length - a.length)

/**
 * Encontra a carta e ID do arquétipo com base nos dados do YGOPRODeck Top Archetypes + Overrides.
 */
export function matchDeckArchetype(deckName) {
  if (!deckName) {
    return { name: "Mokey Mokey", id: MOKEY_MOKEY_ID, isFallback: true }
  }

  const norm = deckName.toLowerCase().trim()

  // 1. Overrides específicos da Liga FCS
  for (const item of FCS_OVERRIDES) {
    if (item.pattern.test(norm)) {
      return { name: item.name, id: item.id, isFallback: false }
    }
  }

  // 2. Correspondência exata na base do YGOPRODeck
  if (ygoproArchetypes[norm]) {
    return {
      name: ygoproArchetypes[norm].name,
      id: ygoproArchetypes[norm].id,
      isFallback: false
    }
  }

  // 3. Correspondência por substring/palavra-chave (do maior para o menor arquétipo)
  for (const key of SORTED_YGOPRO_KEYS) {
    // Evita falsos positivos como "ra" dando match em "felgrand"
    if (key.length <= 2) continue

    if (norm.includes(key)) {
      return {
        name: ygoproArchetypes[key].name,
        id: ygoproArchetypes[key].id,
        isFallback: false
      }
    }
  }

  // 4. Fallback: Mokey Mokey
  return { name: "Mokey Mokey", id: MOKEY_MOKEY_ID, isFallback: true }
}

/**
 * Retorna a URL da arte oficial cortada do deck via CDN da YGOPRODeck.
 */
export function getDeckArt(deckName) {
  const matched = matchDeckArchetype(deckName)
  return `https://images.ygoprodeck.com/images/cards_cropped/${matched.id}.jpg`
}

/**
 * Informa se o deck caiu no fallback do Mokey Mokey.
 */
export function isMokeyMokey(deckName) {
  const matched = matchDeckArchetype(deckName)
  return matched.isFallback
}
