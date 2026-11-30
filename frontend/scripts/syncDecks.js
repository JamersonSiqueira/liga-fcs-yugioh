import fs from "fs"

console.log("🔄 Sincronizando arquétipos de torneio com o YGOPRODeck...")

fetch("https://ygoprodeck.com/api/tournament/getTopArchetypes.php", {
  method: "POST",
  headers: {
    "Content-Type": "application/x-www-form-urlencoded",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
  },
  body: "format=TCG&placement=all&tier=all&dateStart=all-time"
})
  .then(res => res.json())
  .then(data => {
    if (!data.archetypes) {
      console.error("❌ Resposta inválida da YGOPRODeck:", data)
      process.exit(1)
    }

    const map = {}
    for (const a of data.archetypes) {
      if (a.arch_1 && a.arch_1_img) {
        map[a.arch_1.toLowerCase()] = {
          name: a.arch_1,
          id: a.arch_1_img
        }
      }
    }

    fs.writeFileSync("./src/utils/ygoproArchetypes.json", JSON.stringify(map, null, 2))
    console.log(`✅ Sucesso! ${Object.keys(map).length} arquétipos sincronizados em ./src/utils/ygoproArchetypes.json`)
  })
  .catch(err => {
    console.error("❌ Erro ao sincronizar arquétipos:", err.message)
    process.exit(1)
  })
