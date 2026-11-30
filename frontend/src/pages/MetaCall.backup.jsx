import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { API_URL } from "../services/api"
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer
} from "recharts"
import { getDeckArt, isMokeyMokey } from "../utils/deckArt"

const CHART_COLORS = [
  "#f59e0b", // 1º Amber / Gold
  "#06b6d4", // 2º Cyan
  "#8b5cf6", // 3º Purple
  "#10b981", // 4º Emerald
  "#ec4899", // 5º Pink
  "#64748b"  // 6º+ Slate
]

function MetaCall() {
  const [banlists, setBanlists] = useState([])
  const [banlistSelecionada, setBanlistSelecionada] = useState("")
  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(false)
  const [expandido, setExpandido] = useState(null)
  const [mostrarTierC, setMostrarTierC] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API_URL}/banlists`)
        const data = await res.json()
        setBanlists(data)
        if (data.length > 0) setBanlistSelecionada(data[0].id)
      } catch (err) {
        console.error("Erro ao carregar banlists:", err)
      }
    }
    load()
  }, [])

  useEffect(() => {
    if (!banlistSelecionada) return

    async function loadMeta() {
      setLoading(true)
      try {
        const res = await fetch(`${API_URL}/stats/banlist/${banlistSelecionada}`)
        const data = await res.json()

        const normalizado = {
          ...data,
          decks: (data.decks || []).map(d => ({
            ...d,
            uso: Number(d.uso),
            vitorias: Number(d.vitorias),
            derrotas: Number(d.derrotas),
            top_cut: Number(d.top_cut),
            titulos: Number(d.titulos),
            winrate: Number(d.winrate),
            players_unicos: Number(d.players_unicos)
          }))
        }

        setDados(normalizado)
      } catch (err) {
        console.error("Erro ao carregar stats do meta:", err)
      } finally {
        setLoading(false)
      }
    }

    loadMeta()
  }, [banlistSelecionada])

  function getTier(index) {
    if (index === 0) return "S"
    if (index <= 2) return "A"
    if (index <= 5) return "B"
    return "C"
  }

  function getTierInfo(tier) {
    switch (tier) {
      case "S":
        return {
          title: "Tier S • Meta Dominante",
          color: "text-amber-400",
          border: "border-amber-500/40 hover:border-amber-400/80",
          bgBadge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
          accentLine: "from-amber-500 to-amber-700"
        }
      case "A":
        return {
          title: "Tier A • Alto Impacto",
          color: "text-sky-400",
          border: "border-sky-500/40 hover:border-sky-400/80",
          bgBadge: "bg-sky-500/15 text-sky-300 border-sky-500/40",
          accentLine: "from-sky-500 to-blue-700"
        }
      case "B":
        return {
          title: "Tier B • Competitivo",
          color: "text-emerald-400",
          border: "border-emerald-500/40 hover:border-emerald-400/80",
          bgBadge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
          accentLine: "from-emerald-500 to-teal-700"
        }
      default:
        return {
          title: "Tier Rogue / C • Fora do Radar",
          color: "text-slate-400",
          border: "border-slate-700 hover:border-slate-600",
          bgBadge: "bg-slate-800 text-slate-300 border-slate-700",
          accentLine: "from-slate-600 to-slate-800"
        }
    }
  }

  function getResultados(deck) {
    if (!dados || !dados.resultados) return []
    return dados.resultados.filter(r => r.deck === deck)
  }

  // Dados para o gráfico de Donut
  const totalUsoGeral = dados?.decks?.reduce((acc, d) => acc + d.uso, 0) || 1
  const top5Decks = dados?.decks?.slice(0, 5) || []

  const dadosGrafico = top5Decks.map((d, index) => ({
    name: d.deck,
    value: d.uso,
    color: CHART_COLORS[index % CHART_COLORS.length],
    share: ((d.uso / totalUsoGeral) * 100).toFixed(1)
  }))

  const outrosUso = (dados?.decks?.slice(5) || []).reduce((acc, d) => acc + d.uso, 0)
  if (outrosUso > 0) {
    dadosGrafico.push({
      name: "Outros Decks",
      value: outrosUso,
      color: CHART_COLORS[5],
      share: ((outrosUso / totalUsoGeral) * 100).toFixed(1)
    })
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 text-white space-y-8">

      {/* =========================================================
          HEADER & SELETOR DE FORMATO
      ========================================================= */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-32 bg-sky-500/10 blur-3xl pointer-events-none rounded-full" />

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">📊</span>
              <h1 className="text-3xl font-extrabold text-white tracking-tight">
                Meta Call
              </h1>
              <span className="text-xs bg-sky-500/20 text-sky-300 font-bold px-2.5 py-0.5 rounded-full border border-sky-500/30">
                Tier List Oficial
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1 max-w-xl">
              Análise de desempenho, popularidade e taxa de conversão dos arquétipos na Liga FCS.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <button
              onClick={() => setShowHelp(true)}
              className="text-xs font-semibold px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 border border-slate-700 transition flex items-center gap-1.5"
            >
              <span>❓</span>
              <span>Como funciona</span>
            </button>
          </div>
        </div>

        {/* SELETOR DE BANLIST */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <label className="text-xs uppercase tracking-wider font-bold text-slate-400 shrink-0">
            Formato / Banlist:
          </label>
          <div className="relative w-full sm:w-auto">
            <select
              value={banlistSelecionada}
              onChange={(e) => setBanlistSelecionada(e.target.value)}
              className="w-full sm:w-80 bg-slate-800 text-white border border-slate-700 hover:border-slate-600 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-sky-500 shadow-inner cursor-pointer"
            >
              {banlists.map(b => (
                <option key={b.id} value={b.id} className="bg-slate-900 text-white py-1">
                  {b.nome} {b.ativa ? "• (Vigente)" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
          <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-400 text-sm font-semibold">Carregando dados do Meta Call...</p>
        </div>
      )}

      {!loading && dados && (
        <div className="space-y-10">

          {/* =========================================================
              DONUT CHART • POPULARIDADE DO FORMATO
          ========================================================= */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <span>🍩 Popularidade no Formato</span>
                  <span className="text-xs font-normal text-slate-400">
                    ({totalUsoGeral} registros de deck)
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Arquétipos com maior presença nas mesas dos torneios desta banlist
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* GRÁFICO DONUT */}
              <div className="lg:col-span-5 h-64 sm:h-72 relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dadosGrafico}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={95}
                      paddingAngle={3}
                      stroke="transparent"
                    >
                      {dadosGrafico.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload
                          return (
                            <div className="bg-slate-950/95 border border-slate-700 px-3 py-2 rounded-lg shadow-xl text-xs backdrop-blur-md">
                              <span className="font-bold text-white block">{item.name}</span>
                              <span className="text-sky-400 font-semibold">{item.value} registros</span>
                              <span className="text-slate-400 ml-1">({item.share}%)</span>
                            </div>
                          )
                        }
                        return null
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                {/* CENTRO DO DONUT */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                  <span className="text-2xl font-black text-white">{totalUsoGeral}</span>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Decks Jogados</span>
                </div>
              </div>

              {/* CARDS LATERAL COM O TOP 5 */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {top5Decks.map((d, index) => {
                  const share = ((d.uso / totalUsoGeral) * 100).toFixed(1)
                  const color = CHART_COLORS[index % CHART_COLORS.length]

                  return (
                    <div
                      key={d.deck}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center gap-3 relative overflow-hidden group hover:border-slate-700 transition shadow"
                    >
                      <div
                        className="w-1.5 absolute left-0 top-0 bottom-0 rounded-l z-10"
                        style={{ backgroundColor: color }}
                      />

                      {/* BANNER MEIO TRANSPARENTE NA ESQUERDA (SEM ÍCONE MENOR) */}
                      <div className="absolute left-0 top-0 bottom-0 w-28 overflow-hidden pointer-events-none rounded-l-xl">
                        <img
                          src={getDeckArt(d.deck)}
                          alt=""
                          className="w-full h-full object-cover object-center opacity-30 group-hover:opacity-45 transition duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-900/80 to-slate-900" />
                      </div>

                      <div className="flex-1 min-w-0 relative z-10 pl-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-white text-sm truncate group-hover:text-amber-300 transition">
                            {d.deck}
                          </span>
                          <span className="text-xs font-black" style={{ color }}>
                            {share}%
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          <span>{d.uso} {d.uso === 1 ? "registro" : "registros"}</span>
                          <span>•</span>
                          <span className="text-green-400 font-semibold">{d.winrate}% WR</span>
                        </div>
                      </div>
                    </div>
                  )
                })}

                {outrosUso > 0 && (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center gap-3 sm:col-span-2 text-xs text-slate-400">
                    <span className="w-3 h-3 rounded-full bg-slate-500 shrink-0" />
                    <span>Outros arquétipos e variações rogue somam <strong>{outrosUso} registros ({((outrosUso / totalUsoGeral) * 100).toFixed(1)}%)</strong> do meta.</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* =========================================================
              TIER LIST COMPETITIVA (S, A, B, C / ROGUE)
          ========================================================= */}
          {["S", "A", "B", "C"].map(tier => {
            let decks = dados.decks
              .map((d, i) => ({ ...d, tier: getTier(i) }))
              .filter(d => d.tier === tier)

            if (tier === "C" && !mostrarTierC) {
              decks = decks.slice(0, 5)
            }

            if (decks.length === 0) return null

            const info = getTierInfo(tier)

            return (
              <div key={tier} className="space-y-4">

                {/* TÍTULO DO TIER COM BADGE */}
                <div className="flex items-center gap-3">
                  <div className={`h-6 w-1.5 rounded-full bg-gradient-to-b ${info.accentLine}`} />
                  <h2 className={`text-xl font-black tracking-tight ${info.color}`}>
                    {info.title}
                  </h2>
                  <span className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full border ${info.bgBadge}`}>
                    {decks.length} {decks.length === 1 ? "deck" : "decks"}
                  </span>
                </div>

                {/* GRID DOS CARDS DE DECK */}
                <div className="grid gap-3">
                  {decks.map((d) => {
                    const resultados = getResultados(d.deck)
                    const isOpen = expandido === d.deck
                    const isMokey = isMokeyMokey(d.deck)

                    return (
                      <div
                        key={d.deck}
                        className={`bg-slate-900 border rounded-2xl transition-all duration-300 relative overflow-hidden group shadow-lg ${
                          isOpen ? "border-sky-500/80 shadow-sky-500/10" : info.border
                        }`}
                      >
                        {/* BANNER MEIO TRANSPARENTE NA ESQUERDA (SEM ÍCONE MENOR) */}
                        <div className="absolute left-0 top-0 bottom-0 w-44 sm:w-64 overflow-hidden pointer-events-none rounded-l-2xl">
                          <img
                            src={getDeckArt(d.deck)}
                            alt=""
                            className="w-full h-full object-cover object-center opacity-30 sm:opacity-40 group-hover:opacity-55 group-hover:scale-105 transition-all duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-900/80 to-slate-900" />
                        </div>

                        {/* CONTEÚDO PRINCIPAL DO CARD */}
                        <div
                          className="p-4 sm:p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 cursor-pointer relative z-10"
                          onClick={() => setExpandido(isOpen ? null : d.deck)}
                        >
                          {/* ESQUERDA: NOME, MOKEY MOKEY BADGE E ESTATÍSTICAS */}
                          <div className="min-w-0 pl-1 sm:pl-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-extrabold text-lg sm:text-xl text-white group-hover:text-amber-300 transition">
                                {d.deck}
                              </h3>

                              {isMokey && (
                                <span
                                  title="Deck sem arquétipo oficial catalogado — representado pelo lendário Mokey Mokey!"
                                  className="text-[10px] bg-amber-400/15 text-amber-300 border border-amber-400/40 px-2 py-0.5 rounded-full font-bold flex items-center gap-1 shadow"
                                >
                                  <span>☁️</span>
                                  <span>Mokey Mokey</span>
                                </span>
                              )}
                            </div>

                            {/* BADGES DE DESEMPENHO */}
                            <div className="flex items-center gap-2 sm:gap-3 flex-wrap mt-2 text-xs">
                              <span className="bg-slate-800/90 text-slate-300 px-2.5 py-1 rounded-lg border border-slate-700/80 font-medium flex items-center gap-1">
                                <span>👥</span>
                                <span>{d.players_unicos} {d.players_unicos === 1 ? "player" : "players"}</span>
                              </span>

                              <span className="bg-slate-800/90 text-slate-300 px-2.5 py-1 rounded-lg border border-slate-700/80 font-medium flex items-center gap-1">
                                <span>⭐</span>
                                <span>{d.top_cut} {d.top_cut === 1 ? "top" : "tops"}</span>
                              </span>

                              {d.titulos > 0 && (
                                <span className="bg-amber-500/20 text-amber-300 px-2.5 py-1 rounded-lg border border-amber-500/40 font-bold flex items-center gap-1">
                                  <span>🏆</span>
                                  <span>{d.titulos} {d.titulos === 1 ? "título" : "títulos"}</span>
                                </span>
                              )}

                              <span className="text-slate-400 text-[11px] hidden md:inline">
                                ({d.vitorias}V - {d.derrotas}D)
                              </span>
                            </div>
                          </div>

                          {/* DIREITA: WINRATE PILL E TOGGLE */}
                          <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                            <div className="text-left sm:text-right">
                              <div className="flex items-baseline gap-1 sm:justify-end">
                                <span className={`text-xl sm:text-2xl font-black ${
                                  d.winrate >= 65 ? "text-green-400" : d.winrate >= 50 ? "text-sky-400" : "text-slate-300"
                                }`}>
                                  {d.winrate}%
                                </span>
                                <span className="text-[11px] text-slate-400 uppercase font-bold">WR</span>
                              </div>
                              <span className="text-[11px] text-slate-400 block">
                                Score: {Number(d.score).toFixed(1)}
                              </span>
                            </div>

                            <button className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 border border-slate-700 transition flex items-center gap-1 shrink-0">
                              <span>{isOpen ? "▲ Recolher" : "▼ Campanhas"}</span>
                              <span className="text-[10px] text-slate-400">({resultados.length})</span>
                            </button>
                          </div>
                        </div>

                        {/* ACCORDION DE CAMPANHAS INDIVIDUAIS */}
                        {isOpen && (
                          <div className="bg-slate-950/80 border-t border-slate-800 p-4 sm:p-5 space-y-2 relative z-10 animate-fadeIn">
                            <h4 className="text-xs uppercase font-extrabold text-slate-400 tracking-wider mb-2 flex items-center gap-1.5">
                              <span>📜</span>
                              <span>Histórico de Campanhas Registradas</span>
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                              {resultados.map((r, idx) => (
                                <div
                                  key={idx}
                                  className="bg-slate-900 border border-slate-800/90 rounded-xl p-3 flex items-center justify-between text-xs hover:border-slate-700 transition"
                                >
                                  <div>
                                    <span className="font-bold text-white block">
                                      {r.torneio_nome}
                                    </span>
                                    <span className="text-slate-400 text-[11px]">
                                      Duelista: <strong className="text-sky-300">{r.nickname}</strong>
                                    </span>
                                  </div>

                                  <span className={`px-2 py-1 rounded-md font-black text-xs ${
                                    Number(r.colocacao) === 1
                                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                      : Number(r.colocacao) <= 4
                                      ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                                      : "bg-slate-800 text-slate-300"
                                  }`}>
                                    {r.colocacao}º lugar
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}

                  {tier === "C" && dados.decks.length > 5 && (
                    <button
                      onClick={() => setMostrarTierC(!mostrarTierC)}
                      className="w-full py-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-sky-400 text-xs font-bold transition flex items-center justify-center gap-1.5"
                    >
                      <span>{mostrarTierC ? "▲ Ocultar Decks Menos Jogados" : `▼ Exibir Todos os Decks Rogue (+${dados.decks.length - 5} arquétipos)`}</span>
                    </button>
                  )}
                </div>

              </div>
            )
          })}

        </div>
      )}

      {/* =========================================================
          MODAL: COMO O META É CALCULADO
      ========================================================= */}
      {showHelp && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl max-w-lg w-full shadow-2xl relative">
            <h2 className="text-xl font-black text-white mb-2 flex items-center gap-2">
              <span>📐</span>
              <span>Como o Meta é Calculado</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              O posicionamento de cada deck nos Tiers é determinado por uma pontuação composta oficial da liga:
            </p>

            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 text-xs space-y-2 mb-4 font-mono">
              <div className="text-amber-400 font-bold">Fórmula de Score:</div>
              <div className="text-sky-300">
                Score = Uso + (Top Cut × 3) + (Títulos × 5) + (Winrate × 0.1)
              </div>
            </div>

            <ul className="text-xs text-slate-300 space-y-2 mb-6">
              <li className="flex items-start gap-2">
                <span className="text-amber-400 font-bold">•</span>
                <span><strong>Uso:</strong> Popularidade e frequência em que o deck foi levado às mesas.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-sky-400 font-bold">•</span>
                <span><strong>Top Cut:</strong> Premia decks com alta taxa de conversão para o mata-mata (peso 3).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-yellow-400 font-bold">•</span>
                <span><strong>Títulos:</strong> Bonificação máxima por campeonatos conquistados (peso 5).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400 font-bold">•</span>
                <span><strong>Winrate:</strong> Impacto percentual sobre o total de partidas disputadas.</span>
              </li>
            </ul>

            <button
              onClick={() => setShowHelp(false)}
              className="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs py-2.5 rounded-xl transition shadow-lg shadow-sky-600/20"
            >
              Entendido!
            </button>
          </div>
        </div>
      )}

    </div>
  )
}

export default MetaCall
