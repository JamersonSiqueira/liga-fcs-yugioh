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

/**
 * Gráfico de Pizza Sólido no estilo Tournament Report (ex: YCS Santiago / Road of the King)
 * com as ilustrações oficiais dos arquétipos preenchendo as fatias e traçados divisórios nítidos.
 */
function TournamentPieChart({
  slices,
  hoveredDeck,
  onHoverDeck,
  usarFotos = true,
  size = 310
}) {
  const [tooltip, setTooltip] = useState(null)
  const cx = size / 2
  const cy = size / 2
  const radius = (size / 2) - 8

  const total = slices.reduce((acc, s) => acc + s.value, 0) || 1

  // Cálculo dos arcos e ângulos para cada fatia
  let currentAngle = -Math.PI / 2 // Inicia às 12h
  const sliceAngles = slices.map((s) => {
    const angle = (s.value / total) * 2 * Math.PI
    const start = currentAngle
    const end = currentAngle + angle
    const mid = (start + end) / 2
    currentAngle = end
    return { ...s, startAngle: start, endAngle: end, midAngle: mid, angleSize: angle }
  })

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="w-64 h-64 sm:w-72 sm:h-72 md:w-80 md:h-80 select-none overflow-visible drop-shadow-2xl"
      >
        <defs>
          {sliceAngles.map((s, i) => {
            const x1 = cx + radius * Math.cos(s.startAngle)
            const y1 = cy + radius * Math.sin(s.startAngle)
            const x2 = cx + radius * Math.cos(s.endAngle)
            const y2 = cy + radius * Math.sin(s.endAngle)
            const largeArc = s.angleSize > Math.PI ? 1 : 0
            const pathD = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`

            return (
              <clipPath key={`clip-${i}`} id={`tournament-pie-clip-${i}`}>
                <path d={pathD} />
              </clipPath>
            )
          })}
        </defs>

        {sliceAngles.map((s, i) => {
          const x1 = cx + radius * Math.cos(s.startAngle)
          const y1 = cy + radius * Math.sin(s.startAngle)
          const x2 = cx + radius * Math.cos(s.endAngle)
          const y2 = cy + radius * Math.sin(s.endAngle)
          const largeArc = s.angleSize > Math.PI ? 1 : 0
          const pathD = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`

          const isHovered = hoveredDeck === s.name

          // Posição central da imagem na fatia
          const imgSize = radius * 2.2
          const imgCenterX = cx + (radius * 0.52 * Math.cos(s.midAngle))
          const imgCenterY = cy + (radius * 0.52 * Math.sin(s.midAngle))
          const imgX = imgCenterX - (imgSize / 2)
          const imgY = imgCenterY - (imgSize / 2)

          return (
            <g
              key={s.name}
              className="cursor-pointer"
              onMouseEnter={(e) => {
                onHoverDeck?.(s.name)
                setTooltip({
                  name: s.name,
                  value: s.value,
                  share: s.share,
                  winrate: s.winrate,
                  color: s.color,
                  x: e.clientX,
                  y: e.clientY
                })
              }}
              onMouseMove={(e) => {
                setTooltip(prev => prev ? ({ ...prev, x: e.clientX, y: e.clientY }) : null)
              }}
              onMouseLeave={() => {
                onHoverDeck?.(null)
                setTooltip(null)
              }}
            >
              {/* Cor de fundo base */}
              <path d={pathD} fill={s.color} />

              {/* Arte oficial da carta recortada pela fatia */}
              {usarFotos && (
                <image
                  href={getDeckArt(s.name)}
                  x={imgX}
                  y={imgY}
                  width={imgSize}
                  height={imgSize}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#tournament-pie-clip-${i})`}
                  style={{
                    filter: isHovered ? "brightness(1.18) contrast(1.05)" : "brightness(1)",
                    transition: "filter 0.15s ease"
                  }}
                />
              )}

              {/* Linha divisória da fatia (estilo YCS) */}
              <path
                d={pathD}
                fill="none"
                stroke={isHovered ? "#38bdf8" : "#090d16"}
                strokeWidth={isHovered ? 4 : 2.8}
                className="transition-colors duration-150"
              />
            </g>
          )
        })}

        {/* Borda circular sólida externa do gráfico */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="#090d16"
          strokeWidth={3.5}
        />
      </svg>

      {/* Tooltip flutuante */}
      {tooltip && (
        <div
          className="fixed pointer-events-none z-50 bg-slate-950/95 border border-slate-700 px-3 py-2 rounded-xl shadow-2xl backdrop-blur-md text-xs -translate-x-1/2 -translate-y-full mb-3"
          style={{ left: tooltip.x, top: tooltip.y - 10 }}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: tooltip.color }} />
            <span className="font-extrabold text-white text-sm">{tooltip.name}</span>
          </div>
          <div className="text-slate-300 space-y-0.5">
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Presença:</span>
              <span className="font-bold text-sky-400">{tooltip.value} decks ({tooltip.share}%)</span>
            </div>
            {tooltip.winrate !== undefined && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-400">Win Rate:</span>
                <span className="font-bold text-emerald-400">{tooltip.winrate}%</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function MetaCall() {
  const [banlists, setBanlists] = useState([])
  const [banlistSelecionada, setBanlistSelecionada] = useState("")
  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(false)
  const [expandido, setExpandido] = useState(null)
  const [mostrarTierC, setMostrarTierC] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [usarFotosNoGrafico, setUsarFotosNoGrafico] = useState(true)
  const [hoveredDeck, setHoveredDeck] = useState(null)
  const [mostrarTodosTabela, setMostrarTodosTabela] = useState(false)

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

  // Empates no Score recebem o mesmo Tier pela posição do primeiro empatado
  function assignTiers(decks) {
    let rankIndex = 0
    return decks.map((d, i) => {
      if (i > 0 && Number(d.score).toFixed(4) !== Number(decks[i - 1].score).toFixed(4)) {
        rankIndex = i
      }
      return { ...d, tier: getTier(rankIndex) }
    })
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

  // Cálculos para o Breakdown de Meta e Gráfico de Pizza no estilo YCS Santiago
  const totalUsoGeral = dados?.decks?.reduce((acc, d) => acc + d.uso, 0) || 1
  const top5Decks = dados?.decks?.slice(0, 5) || []

  // Fatias do Gráfico de Pizza: Top 5 decks para fatias nítidas com arte do monstro
  const totalUsoTop5 = top5Decks.reduce((acc, d) => acc + d.uso, 0) || 1
  const pieChartSlices = top5Decks.map((d, index) => ({
    name: d.deck,
    value: d.uso,
    winrate: d.winrate,
    color: CHART_COLORS[index % CHART_COLORS.length],
    share: ((d.uso / totalUsoGeral) * 100).toFixed(1),
    topShare: ((d.uso / totalUsoTop5) * 100).toFixed(1)
  }))

  // Outros arquétipos / Rogue
  const outrosDecks = dados?.decks?.slice(5) || []
  const outrosUso = outrosDecks.reduce((acc, d) => acc + d.uso, 0)
  const outrosTops = outrosDecks.reduce((acc, d) => acc + (d.top_cut || 0), 0)
  const outrosTitulos = outrosDecks.reduce((acc, d) => acc + (d.titulos || 0), 0)
  const outrosVitorias = outrosDecks.reduce((acc, d) => acc + (d.vitorias || 0), 0)
  const outrosDerrotas = outrosDecks.reduce((acc, d) => acc + (d.derrotas || 0), 0)
  const outrosTotalPartidas = outrosVitorias + outrosDerrotas
  const outrosWinrate = outrosTotalPartidas > 0 ? ((outrosVitorias / outrosTotalPartidas) * 100).toFixed(1) : "0.0"

  const decksNaTabela = mostrarTodosTabela ? (dados?.decks || []) : top5Decks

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
              BREAKDOWN DO META • ESTILO TOURNAMENT REPORT (YCS SANTIAGO)
          ========================================================= */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
            {/* CABEÇALHO DO RELATÓRIO */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
                    <span>Meta Breakdown</span>
                    <span className="text-xs bg-sky-500/20 text-sky-400 font-bold px-2.5 py-0.5 rounded border border-sky-500/30">
                      Top Reports
                    </span>
                  </h2>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {totalUsoGeral} Registros de Deck • {dados.decks.length} Arquétipos Catalogados nesta Banlist
                </p>
              </div>

              {/* BOTÃO DE ALTERNÂNCIA: FOTOS VS CORES */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setUsarFotosNoGrafico(prev => !prev)}
                  className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition flex items-center gap-1.5 shadow-sm"
                  title="Alternar entre fotos das cartas ou cores sólidas no gráfico"
                >
                  <span>{usarFotosNoGrafico ? "🖼️ Fotos nos Arcos" : "🎨 Cores Clássicas"}</span>
                </button>
              </div>
            </div>

            {/* CORPO: TABELA NA ESQUERDA + PIE CHART NA DIREITA (ESTILO YCS SANTIAGO) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              
              {/* TABELA DE RESULTADOS (ESQUERDA) */}
              <div className="lg:col-span-7 space-y-3">
                <div className="overflow-x-auto rounded-lg border border-slate-700 shadow-md">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-950/80 text-slate-300 font-bold border-b border-slate-700 text-xs uppercase tracking-wider">
                        <th className="p-3 border-r border-slate-700">Arquétipo</th>
                        <th className="p-3 border-r border-slate-700 text-center">Decks</th>
                        <th className="p-3 border-r border-slate-700 text-center">Top Cut</th>
                        <th className="p-3 border-r border-slate-700 text-center">Títulos</th>
                        <th className="p-3 text-center">Win Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700">
                      {decksNaTabela.map((d, index) => {
                        const isHovered = hoveredDeck === d.deck
                        const color = CHART_COLORS[index % CHART_COLORS.length]
                        const share = ((d.uso / totalUsoGeral) * 100).toFixed(1)

                        return (
                          <tr
                            key={d.deck}
                            onMouseEnter={() => setHoveredDeck(d.deck)}
                            onMouseLeave={() => setHoveredDeck(null)}
                            className={`transition-colors cursor-pointer ${
                              isHovered
                                ? "bg-sky-500/20 text-white"
                                : "bg-slate-900/60 hover:bg-slate-800/60 text-slate-200"
                            }`}
                          >
                            <td className="p-3 border-r border-slate-700 font-semibold flex items-center gap-2.5">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: color }}
                              />
                              <span className="truncate">{d.deck}</span>
                            </td>
                            <td className="p-3 border-r border-slate-700 text-center font-bold text-white">
                              {d.uso}{" "}
                              <span className="text-xs text-slate-400 font-normal">({share}%)</span>
                            </td>
                            <td className="p-3 border-r border-slate-700 text-center font-bold text-amber-400">
                              {d.top_cut > 0 ? d.top_cut : "-"}
                            </td>
                            <td className="p-3 border-r border-slate-700 text-center font-bold text-amber-300">
                              {d.titulos > 0 ? d.titulos : "-"}
                            </td>
                            <td className="p-3 text-center font-bold text-emerald-400">
                              {d.winrate}%
                            </td>
                          </tr>
                        )
                      })}

                      {/* LINHA DE OUTROS ARQUÉTIPOS (EXATAMENTE COMO <unknown> DO YCS SANTIAGO) */}
                      {!mostrarTodosTabela && outrosUso > 0 && (
                        <tr className="bg-slate-950/40 text-slate-400 italic hover:bg-slate-900/60 transition-colors">
                          <td className="p-3 border-r border-slate-700 font-medium">
                            &lt;outros arquétipos / rogue&gt;
                          </td>
                          <td className="p-3 border-r border-slate-700 text-center font-semibold text-slate-300">
                            {outrosUso}{" "}
                            <span className="text-xs text-slate-500">
                              ({((outrosUso / totalUsoGeral) * 100).toFixed(1)}%)
                            </span>
                          </td>
                          <td className="p-3 border-r border-slate-700 text-center">
                            {outrosTops > 0 ? outrosTops : "-"}
                          </td>
                          <td className="p-3 border-r border-slate-700 text-center">
                            {outrosTitulos > 0 ? outrosTitulos : "-"}
                          </td>
                          <td className="p-3 text-center text-slate-400 font-semibold">
                            {outrosWinrate}%
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* CONTROLE PARA EXPANDIR TABELA */}
                {dados.decks.length > 5 && (
                  <div className="flex justify-between items-center text-xs text-slate-400 px-1 pt-1">
                    <span>
                      Exibindo {mostrarTodosTabela ? dados.decks.length : top5Decks.length} de {dados.decks.length} arquétipos
                    </span>
                    <button
                      onClick={() => setMostrarTodosTabela(prev => !prev)}
                      className="text-sky-400 hover:text-sky-300 font-semibold transition"
                    >
                      {mostrarTodosTabela ? "Voltar ao Top 5" : `Ver todos os arquétipos (${dados.decks.length})`}
                    </button>
                  </div>
                )}
              </div>

              {/* GRÁFICO DE PIZZA SÓLIDO COM ARTE DAS CARTAS (DIREITA) */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
                <TournamentPieChart
                  slices={pieChartSlices}
                  hoveredDeck={hoveredDeck}
                  onHoverDeck={setHoveredDeck}
                  usarFotos={usarFotosNoGrafico}
                  size={310}
                />

                {/* LEGENDA INFORMATIVA ABAIXO DA PIZZA */}
                <div className="mt-4 text-center">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                    Distribuição dos Top Arquétipos
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Passe o mouse sobre as fatias ou linhas para destacar
                  </span>
                </div>
              </div>

            </div>
          </div>

          {/* =========================================================
              TIER LIST COMPETITIVA (S, A, B, C / ROGUE)
          ========================================================= */}
          {["S", "A", "B", "C"].map(tier => {
            let decks = assignTiers(dados.decks).filter(d => d.tier === tier)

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
                        {/* BANNER MEIO TRANSPARENTE NA ESQUERDA (AMPLIADO E OTIMIZADO PARA MOBILE) */}
                        <div className="absolute left-0 top-0 bottom-0 w-56 sm:w-80 md:w-96 overflow-hidden pointer-events-none rounded-l-2xl">
                          <img
                            src={getDeckArt(d.deck)}
                            alt=""
                            className="w-full h-full object-cover object-center opacity-35 sm:opacity-45 group-hover:opacity-60 group-hover:scale-105 transition-all duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-900/75 to-slate-900" />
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
                Score = Saldo (V − D) + (Top Cut × 3) + (Títulos × 5) + (Winrate × 0.1)
              </div>
            </div>

            <ul className="text-xs text-slate-300 space-y-2 mb-6">
              <li className="flex items-start gap-2">
                <span className="text-amber-400 font-bold">•</span>
                <span><strong>Saldo (V − D):</strong> Vitórias menos derrotas do deck, premiando desempenho real em vez de apenas volume de uso.</span>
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
