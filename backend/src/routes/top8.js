import express from 'express'
import { pool } from '../db.js'
import { adminMiddleware } from '../middleware/admin.js'

const router = express.Router()

/*
==================================================
GET - Configuração atual do Top 8 (status, fase, pódio)
==================================================
*/
router.get('/config', async (req, res) => {
  try {
    const configResult = await pool.query(`
      select 
        c.id,
        c.ano,
        c.status,
        c.fase_atual,
        c.campeao_id,
        c.vice_id,
        c.terceiro_id,
        c.torneio_id,
        j1.nickname as campeao_nickname,
        j1.foto_url as campeao_foto,
        p1.deck as campeao_deck,
        j2.nickname as vice_nickname,
        j2.foto_url as vice_foto,
        p2.deck as vice_deck,
        j3.nickname as terceiro_nickname,
        j3.foto_url as terceiro_foto,
        p3.deck as terceiro_deck
      from top8_config c
      left join jogador j1 on j1.id = c.campeao_id
      left join jogador j2 on j2.id = c.vice_id
      left join jogador j3 on j3.id = c.terceiro_id
      left join participacao_torneio p1 on p1.torneio_id = c.torneio_id and p1.jogador_id = c.campeao_id
      left join participacao_torneio p2 on p2.torneio_id = c.torneio_id and p2.jogador_id = c.vice_id
      left join participacao_torneio p3 on p3.torneio_id = c.torneio_id and p3.jogador_id = c.terceiro_id
      where c.ano = 2026
      limit 1
    `)

    if (configResult.rows.length === 0) {
      // Inserção padrão se não existir
      const inserted = await pool.query(`
        insert into top8_config (ano, status, fase_atual)
        values (2026, 'pendente', 'mural')
        returning *
      `)
      return res.json(inserted.rows[0])
    }

    res.json(configResult.rows[0])
  } catch (error) {
    console.error("Erro ao buscar config do Top 8:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
PUT - Atualizar Configuração do Top 8 (Admin)
==================================================
*/
router.put('/config', adminMiddleware, async (req, res) => {
  const { status, fase_atual, campeao_id, vice_id, terceiro_id } = req.body

  try {
    const result = await pool.query(`
      update top8_config
      set status = coalesce($1, status),
          fase_atual = coalesce($2, fase_atual),
          campeao_id = $3,
          vice_id = $4,
          terceiro_id = $5
      where ano = 2026
      returning *
    `, [status, fase_atual, campeao_id || null, vice_id || null, terceiro_id || null])

    res.json(result.rows[0])
  } catch (error) {
    console.error("Erro ao atualizar config do Top 8:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
GET - 8 Classificados da Fase Regular
==================================================
*/
router.get('/classificados', async (req, res) => {
  try {
    const result = await pool.query(`
      with top_ranking as (
        select 
          r.jogador_id,
          r.nickname,
          r.total_pontos,
          r.total_vitorias,
          r.total_derrotas,
          r.aproveitamento,
          r.titulos,
          r.tops,
          row_number() over (
            order by 
              r.total_pontos desc,
              r.total_vitorias desc,
              r.aproveitamento desc,
              r.total_derrotas asc,
              r.media_colocacao asc nulls last,
              r.participacoes desc
          ) as seed
        from public.ranking_geral r
        limit 8
      )
      select 
        tr.*,
        j.nome,
        j.foto_url,
        (
          select pt.deck
          from participacao_torneio pt
          join top8_config tc on tc.torneio_id = pt.torneio_id
          where tc.ano = 2026
            and pt.jogador_id = tr.jogador_id
          limit 1
        ) as deck_top8,
        (
          select p.deck
          from participacao_torneio p
          where p.jogador_id = tr.jogador_id
            and p.deck is not null and p.deck <> ''
          group by p.deck
          order by count(*) desc, sum(p.vitorias) desc
          limit 1
        ) as deck_principal
      from top_ranking tr
      join jogador j on j.id = tr.jogador_id
      order by tr.seed asc
    `)

    res.json(result.rows)
  } catch (error) {
    console.error("Erro ao buscar classificados do Top 8:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
GET - Partidas e Classificação das 7 Rodadas do Top 8
==================================================
*/
router.get('/partidas', async (req, res) => {
  try {
    const partidasResult = await pool.query(`
      select 
        p.id,
        p.ano,
        p.rodada,
        p.jogador1_id,
        p.jogador2_id,
        p.vitorias_j1,
        p.vitorias_j2,
        p.empates,
        p.concluida,
        j1.nickname as jogador1_nickname,
        j1.foto_url as jogador1_foto,
        j2.nickname as jogador2_nickname,
        j2.foto_url as jogador2_foto
      from top8_partidas p
      left join jogador j1 on j1.id = p.jogador1_id
      left join jogador j2 on j2.id = p.jogador2_id
      where p.ano = 2026
      order by 
        case 
          when p.rodada = 'final' then 8
          when p.rodada = 'terceiro_lugar' then 9
          else cast(replace(p.rodada, 'rodada_', '') as int)
        end asc,
        p.id asc
    `)

    // Buscar decks utilizados no Top 8 (a partir do torneio vinculado em top8_config)
    const decksTop8Res = await pool.query(`
      select pt.jogador_id, pt.deck
      from participacao_torneio pt
      join top8_config tc on tc.torneio_id = pt.torneio_id
      where tc.ano = 2026
    `)
    const deckMap = new Map(decksTop8Res.rows.map(r => [r.jogador_id, r.deck]))

    // Calcular tabela de classificação das 7 rodadas + placares das finais
    const tabelaMap = new Map()
    const finaisStatsMap = new Map()

    const initPlayerTabela = (id, nickname, foto_url) => ({
      jogador_id: id,
      nickname,
      foto_url,
      deck: deckMap.get(id) || null,
      jogos: 0,
      vitorias: 0,
      derrotas: 0,
      double_losses: 0,
      pontos: 0,
      sets_pro: 0,
      sets_contra: 0,
      saldo_sets: 0,
      final_vitorias: 0,
      final_derrotas: 0,
      terceiro_vitorias: 0,
      terceiro_derrotas: 0
    })

    for (const p of partidasResult.rows) {
      if (p.rodada === 'final' || p.rodada === 'terceiro_lugar') {
        if (p.concluida && p.jogador1_id && p.jogador2_id) {
          for (const id of [p.jogador1_id, p.jogador2_id]) {
            if (!finaisStatsMap.has(id)) {
              finaisStatsMap.set(id, { final_v: 0, final_d: 0, terceiro_v: 0, terceiro_d: 0 })
            }
          }
          const s1 = finaisStatsMap.get(p.jogador1_id)
          const s2 = finaisStatsMap.get(p.jogador2_id)
          if (p.rodada === 'final') {
            if (p.vitorias_j1 > p.vitorias_j2) { s1.final_v++; s2.final_d++ }
            else if (p.vitorias_j2 > p.vitorias_j1) { s2.final_v++; s1.final_d++ }
          } else {
            if (p.vitorias_j1 > p.vitorias_j2) { s1.terceiro_v++; s2.terceiro_d++ }
            else if (p.vitorias_j2 > p.vitorias_j1) { s2.terceiro_v++; s1.terceiro_d++ }
          }
        }
        continue
      }

      // Iniciar jogador 1 se não existir
      if (p.jogador1_id && !tabelaMap.has(p.jogador1_id)) {
        tabelaMap.set(p.jogador1_id, initPlayerTabela(p.jogador1_id, p.jogador1_nickname, p.jogador1_foto))
      }

      // Iniciar jogador 2 se não existir
      if (p.jogador2_id && !tabelaMap.has(p.jogador2_id)) {
        tabelaMap.set(p.jogador2_id, initPlayerTabela(p.jogador2_id, p.jogador2_nickname, p.jogador2_foto))
      }

      if (p.concluida && p.jogador1_id && p.jogador2_id) {
        const j1 = tabelaMap.get(p.jogador1_id)
        const j2 = tabelaMap.get(p.jogador2_id)

        j1.jogos += 1
        j2.jogos += 1

        j1.sets_pro += p.vitorias_j1
        j1.sets_contra += p.vitorias_j2
        j2.sets_pro += p.vitorias_j2
        j2.sets_contra += p.vitorias_j1

        if (p.vitorias_j1 > p.vitorias_j2) {
          j1.vitorias += 1
          j1.pontos += 3
          j2.derrotas += 1
        } else if (p.vitorias_j2 > p.vitorias_j1) {
          j2.vitorias += 1
          j2.pontos += 3
          j1.derrotas += 1
        } else {
          // ⏱️ Regra oficial Yu-Gi-Oh! (KCGN / KDE):
          // Tempo esgotado sem 2 vitórias (ex: 1x1 ou 0x0) -> DOUBLE LOSS!
          // Ambos os duelistas recebem Derrota (+1 D) e 0 pontos na rodada.
          j1.derrotas += 1
          j2.derrotas += 1
          j1.double_losses += 1
          j2.double_losses += 1
        }

        j1.saldo_sets = j1.sets_pro - j1.sets_contra
        j2.saldo_sets = j2.sets_pro - j2.sets_contra
      }
    }

    // Mesclar stats das finais/terceiro lugar na tabela
    for (const [id, st] of finaisStatsMap.entries()) {
      if (tabelaMap.has(id)) {
        const row = tabelaMap.get(id)
        row.final_vitorias = st.final_v
        row.final_derrotas = st.final_d
        row.terceiro_vitorias = st.terceiro_v
        row.terceiro_derrotas = st.terceiro_d
      }
    }

    const tabelaClassificacao = Array.from(tabelaMap.values()).sort((a, b) => {
      if (b.pontos !== a.pontos) return b.pontos - a.pontos
      if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias
      if (b.saldo_sets !== a.saldo_sets) return b.saldo_sets - a.saldo_sets
      return b.sets_pro - a.sets_pro
    }).map((item, idx) => ({ ...item, posicao: idx + 1 }))

    res.json({
      partidas: partidasResult.rows,
      classificacao_top8: tabelaClassificacao
    })
  } catch (error) {
    console.error("Erro ao buscar partidas do Top 8:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
POST - Gerar Grade das 7 Rodadas do Round Robin (Admin)
==================================================
*/
router.post('/gerar-rodadas', adminMiddleware, async (req, res) => {
  const { jogadores_ids } = req.body

  try {
    let ids = jogadores_ids

    // Se não foi passada a lista de IDs, pega os 8 do ranking
    if (!ids || ids.length !== 8) {
      const topRanking = await pool.query(`
        select r.jogador_id
        from public.ranking_geral r
        order by 
          r.total_pontos desc,
          r.total_vitorias desc,
          r.aproveitamento desc,
          r.total_derrotas asc,
          r.media_colocacao asc nulls last,
          r.participacoes desc
        limit 8
      `)
      ids = topRanking.rows.map(r => r.jogador_id)
    }

    if (ids.length !== 8) {
      return res.status(400).json({ error: "É necessário exatamente 8 jogadores para o Top 8." })
    }

    // Limpar partidas anteriores do round-robin do ano
    await pool.query(`delete from top8_partidas where ano = 2026`)

    // Algoritmo clássico de Round Robin para 8 jogadores (Círculo com 1 fixo):
    // Jogadores indexados de 0 a 7
    const roundMatches = [
      // Rodada 1
      [[0, 7], [1, 6], [2, 5], [3, 4]],
      // Rodada 2
      [[0, 6], [7, 5], [1, 4], [2, 3]],
      // Rodada 3
      [[0, 5], [6, 4], [7, 3], [1, 2]],
      // Rodada 4
      [[0, 4], [5, 3], [6, 2], [7, 1]],
      // Rodada 5
      [[0, 3], [4, 2], [5, 1], [6, 7]],
      // Rodada 6
      [[0, 2], [3, 1], [4, 7], [5, 6]],
      // Rodada 7
      [[0, 1], [2, 7], [3, 6], [4, 5]]
    ]

    for (let r = 0; r < 7; r++) {
      const rodadaNome = `rodada_${r + 1}`
      const duelos = roundMatches[r]

      for (const [idx1, idx2] of duelos) {
        await pool.query(`
          insert into top8_partidas (ano, rodada, jogador1_id, jogador2_id, vitorias_j1, vitorias_j2, empates, concluida)
          values ($1, $2, $3, $4, 0, 0, 0, false)
        `, [2026, rodadaNome, ids[idx1], ids[idx2]])
      }
    }

    // Atualizar status para em_andamento e fase para rodada_1
    await pool.query(`
      update top8_config
      set status = 'em_andamento', fase_atual = 'rodada_1'
      where ano = 2026
    `)

    res.json({ message: "7 rodadas do Top 8 geradas com sucesso!" })
  } catch (error) {
    console.error("Erro ao gerar rodadas:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
POST - Lançar Partida do KCGN (Admin)
==================================================
*/
router.post('/partida', adminMiddleware, async (req, res) => {
  const { rodada, jogador1_id, jogador2_id, vitorias_j1, vitorias_j2, empates, concluida } = req.body

  if (!rodada || !jogador1_id || !jogador2_id) {
    return res.status(400).json({ error: "Rodada, Jogador 1 e Jogador 2 são obrigatórios." })
  }

  try {
    const result = await pool.query(`
      insert into top8_partidas (ano, rodada, jogador1_id, jogador2_id, vitorias_j1, vitorias_j2, empates, concluida)
      values (2026, $1, $2, $3, $4, $5, $6, $7)
      returning *
    `, [
      rodada,
      jogador1_id,
      jogador2_id,
      Number(vitorias_j1) || 0,
      Number(vitorias_j2) || 0,
      Number(empates) || 0,
      concluida !== undefined ? concluida : true
    ])

    // Se houver partida lançada, garante que o status está em_andamento
    await pool.query(`
      update top8_config
      set status = 'em_andamento'
      where ano = 2026 and status = 'pendente'
    `)

    res.status(201).json(result.rows[0])
  } catch (error) {
    console.error("Erro ao lançar partida:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
PUT - Atualizar Resultado de uma Partida (Admin)
==================================================
*/
router.put('/partida/:id', adminMiddleware, async (req, res) => {
  const { vitorias_j1, vitorias_j2, empates, concluida } = req.body

  try {
    const result = await pool.query(`
      update top8_partidas
      set vitorias_j1 = coalesce($1, vitorias_j1),
          vitorias_j2 = coalesce($2, vitorias_j2),
          empates = coalesce($3, empates),
          concluida = coalesce($4, concluida)
      where id = $5
      returning *
    `, [vitorias_j1, vitorias_j2, empates, concluida, id])

    res.json(result.rows[0])
  } catch (error) {
    console.error("Erro ao atualizar partida:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
DELETE - Remover Partida Específica do Top 8 (Admin)
==================================================
*/
router.delete('/partida/:id', adminMiddleware, async (req, res) => {
  const { id } = req.params

  try {
    await pool.query(`delete from top8_partidas where id = $1`, [id])
    res.json({ message: "Partida removida com sucesso." })
  } catch (error) {
    console.error("Erro ao remover partida:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
POST - Definir Finais (1ºx2º e 3ºx4º) (Admin)
==================================================
*/
router.post('/definir-finais', adminMiddleware, async (req, res) => {
  const { final_j1, final_j2, terceiro_j1, terceiro_j2 } = req.body

  try {
    // Remover finais antigas se houver
    await pool.query(`
      delete from top8_partidas 
      where ano = 2026 and rodada in ('final', 'terceiro_lugar')
    `)

    // Inserir Grande Final
    await pool.query(`
      insert into top8_partidas (ano, rodada, jogador1_id, jogador2_id, vitorias_j1, vitorias_j2, concluida)
      values (2026, 'final', $1, $2, 0, 0, false)
    `, [final_j1, final_j2])

    // Inserir Disputa de 3º Lugar
    await pool.query(`
      insert into top8_partidas (ano, rodada, jogador1_id, jogador2_id, vitorias_j1, vitorias_j2, concluida)
      values (2026, 'terceiro_lugar', $1, $2, 0, 0, false)
    `, [terceiro_j1, terceiro_j2])

    // Atualizar fase_atual para 'finais'
    await pool.query(`
      update top8_config
      set fase_atual = 'finais'
      where ano = 2026
    `)

    res.json({ message: "Confrontos finais do Top 8 definidos com sucesso!" })
  } catch (error) {
    console.error("Erro ao definir finais:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
DELETE - Resetar Partidas do Top 8 (Admin)
==================================================
*/
router.delete('/reset', adminMiddleware, async (req, res) => {
  try {
    await pool.query(`delete from top8_partidas where ano = 2026`)
    await pool.query(`
      update top8_config
      set status = 'pendente',
          fase_atual = 'mural',
          campeao_id = null,
          vice_id = null,
          terceiro_id = null
      where ano = 2026
    `)

    res.json({ message: "Top 8 resetado para o estado inicial (mural)." })
  } catch (error) {
    console.error("Erro ao resetar Top 8:", error)
    res.status(500).json({ error: error.message })
  }
})

/*
==================================================
POST - Publicar/Inserir Torneio do Top 8 em /torneios (Admin)
==================================================
*/
router.post('/publicar-torneio', adminMiddleware, async (req, res) => {
  const { nome, data_inicio } = req.body

  try {
    const ano = 2026

    // 1. Obter config atual do Top 8
    const configRes = await pool.query(`select * from top8_config where ano = $1 limit 1`, [ano])
    if (configRes.rows.length === 0) {
      return res.status(400).json({ error: "Configuração do Top 8 não encontrada." })
    }
    const config = configRes.rows[0]

    // 2. Buscar tipo_torneio 'Top 8'
    let tipoRes = await pool.query(`select id from tipo_torneio where nome = 'Top 8' limit 1`)
    if (tipoRes.rows.length === 0) {
      tipoRes = await pool.query(`
        insert into tipo_torneio (nome, modelo_codigo, pontuacao_vitoria, entra_ranking, formato_codigo, descricao)
        values ('Top 8', 'SEM_RANKING', 3, false, 'ADVANCED', 'Torneio Final do Top 8 FCS (7 Rodadas KCGN + Finais)')
        returning id
      `)
    }
    const tipo_id = tipoRes.rows[0].id

    // 3. Buscar banlist ativa
    const banlistRes = await pool.query(`select id from banlist where ativa = true limit 1`)
    if (banlistRes.rows.length === 0) {
      return res.status(400).json({ error: "Nenhuma banlist ativa encontrada." })
    }
    const banlist_id = banlistRes.rows[0].id

    // 4. Buscar todas as partidas do Top 8 do ano
    const partidasRes = await pool.query(`select * from top8_partidas where ano = $1`, [ano])
    const partidas = partidasRes.rows

    // 5. Buscar os 8 classificados e seus decks principais
    const classificadosRes = await pool.query(`
      with top_ranking as (
        select r.jogador_id
        from public.ranking_geral r
        limit 8
      )
      select 
        tr.jogador_id,
        j.nickname,
        coalesce(
          (
            select p.deck
            from participacao_torneio p
            where p.jogador_id = tr.jogador_id
              and p.deck is not null and p.deck <> ''
            group by p.deck
            order by count(*) desc, sum(p.vitorias) desc
            limit 1
          ),
          'Rogue / Outro'
        ) as deck
      from top_ranking tr
      join jogador j on j.id = tr.jogador_id
    `)
    const classificados = classificadosRes.rows

    // Preservar decks já registrados no torneio vinculado (se houver)
    const decksExistentesMap = new Map()
    if (config.torneio_id) {
      const decksExistRes = await pool.query(
        `select jogador_id, deck from participacao_torneio where torneio_id = $1`,
        [config.torneio_id]
      )
      for (const r of decksExistRes.rows) {
        if (r.deck) decksExistentesMap.set(r.jogador_id, r.deck)
      }
    }

    const jogadorMap = new Map()
    for (const c of classificados) {
      jogadorMap.set(c.jogador_id, {
        jogador_id: c.jogador_id,
        deck: decksExistentesMap.get(c.jogador_id) || c.deck,
        vitorias: 0,
        derrotas: 0,
        empates: 0,
        pontos: 0,
        sets_pro: 0,
        sets_contra: 0,
        saldo_sets: 0
      })
    }

    // Calcular estatísticas de todos os confrontos
    for (const p of partidas) {
      if (!p.concluida || !p.jogador1_id || !p.jogador2_id) continue

      if (!jogadorMap.has(p.jogador1_id)) {
        jogadorMap.set(p.jogador1_id, {
          jogador_id: p.jogador1_id,
          deck: 'Rogue / Outro',
          vitorias: 0, derrotas: 0, empates: 0, pontos: 0, sets_pro: 0, sets_contra: 0, saldo_sets: 0
        })
      }
      if (!jogadorMap.has(p.jogador2_id)) {
        jogadorMap.set(p.jogador2_id, {
          jogador_id: p.jogador2_id,
          deck: 'Rogue / Outro',
          vitorias: 0, derrotas: 0, empates: 0, pontos: 0, sets_pro: 0, sets_contra: 0, saldo_sets: 0
        })
      }

      const j1 = jogadorMap.get(p.jogador1_id)
      const j2 = jogadorMap.get(p.jogador2_id)

      j1.sets_pro += p.vitorias_j1
      j1.sets_contra += p.vitorias_j2
      j2.sets_pro += p.vitorias_j2
      j2.sets_contra += p.vitorias_j1

      if (p.vitorias_j1 > p.vitorias_j2) {
        j1.vitorias += 1
        j1.pontos += 3
        j2.derrotas += 1
      } else if (p.vitorias_j2 > p.vitorias_j1) {
        j2.vitorias += 1
        j2.pontos += 3
        j1.derrotas += 1
      } else {
        j1.derrotas += 1
        j2.derrotas += 1
        j1.empates += 1
        j2.empates += 1
      }
      j1.saldo_sets = j1.sets_pro - j1.sets_contra
      j2.saldo_sets = j2.sets_pro - j2.sets_contra
    }

    // 6. Determinar colocação final de 1º a 8º:
    const finalMatch = partidas.find(p => p.rodada === 'final')
    const terceiroMatch = partidas.find(p => p.rodada === 'terceiro_lugar')

    let campeaoId = config.campeao_id
    let viceId = config.vice_id
    let terceiroId = config.terceiro_id
    let quartoId = null

    if (finalMatch && finalMatch.concluida) {
      if (finalMatch.vitorias_j1 > finalMatch.vitorias_j2) {
        campeaoId = finalMatch.jogador1_id
        viceId = finalMatch.jogador2_id
      } else if (finalMatch.vitorias_j2 > finalMatch.vitorias_j1) {
        campeaoId = finalMatch.jogador2_id
        viceId = finalMatch.jogador1_id
      }
    }

    if (terceiroMatch && terceiroMatch.concluida) {
      if (terceiroMatch.vitorias_j1 > terceiroMatch.vitorias_j2) {
        terceiroId = terceiroMatch.jogador1_id
        quartoId = terceiroMatch.jogador2_id
      } else if (terceiroMatch.vitorias_j2 > terceiroMatch.vitorias_j1) {
        terceiroId = terceiroMatch.jogador2_id
        quartoId = terceiroMatch.jogador1_id
      }
    }

    const rankingGeral = Array.from(jogadorMap.values()).sort((a, b) => {
      if (b.pontos !== a.pontos) return b.pontos - a.pontos
      if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias
      if (b.saldo_sets !== a.saldo_sets) return b.saldo_sets - a.saldo_sets
      return b.sets_pro - a.sets_pro
    })

    const colocacoesDefinidas = []
    const atribuidos = new Set()

    if (campeaoId && jogadorMap.has(campeaoId)) {
      colocacoesDefinidas.push({ ...jogadorMap.get(campeaoId), colocacao: 1 })
      atribuidos.add(campeaoId)
    }
    if (viceId && jogadorMap.has(viceId) && !atribuidos.has(viceId)) {
      colocacoesDefinidas.push({ ...jogadorMap.get(viceId), colocacao: 2 })
      atribuidos.add(viceId)
    }
    if (terceiroId && jogadorMap.has(terceiroId) && !atribuidos.has(terceiroId)) {
      colocacoesDefinidas.push({ ...jogadorMap.get(terceiroId), colocacao: 3 })
      atribuidos.add(terceiroId)
    }
    if (quartoId && jogadorMap.has(quartoId) && !atribuidos.has(quartoId)) {
      colocacoesDefinidas.push({ ...jogadorMap.get(quartoId), colocacao: 4 })
      atribuidos.add(quartoId)
    }

    let proximaColocacao = colocacoesDefinidas.length + 1
    for (const j of rankingGeral) {
      if (!atribuidos.has(j.jogador_id)) {
        colocacoesDefinidas.push({ ...j, colocacao: proximaColocacao })
        atribuidos.add(j.jogador_id)
        proximaColocacao++
      }
    }

    // 7. Criar ou Atualizar Registro na tabela `torneio`
    const nomeFinal = (nome && nome.trim()) || `Top 8 FCS ${ano}`
    const dataFinal = (data_inicio && data_inicio.trim()) || new Date().toISOString().split('T')[0]

    let torneioId = config.torneio_id
    let torneioCriado = null

    if (torneioId) {
      const updateRes = await pool.query(`
        update torneio
        set nome = $1, data_inicio = $2, banlist_id = $3, tem_top_cut = true, top_cut = 8
        where id = $4
        returning *
      `, [nomeFinal, dataFinal, banlist_id, torneioId])

      if (updateRes.rows.length > 0) {
        torneioCriado = updateRes.rows[0]
      }
    }

    if (!torneioCriado) {
      const insertRes = await pool.query(`
        insert into torneio (nome, tipo_id, data_inicio, ano, banlist_id, tem_top_cut, top_cut)
        values ($1, $2, $3, $4, $5, true, 8)
        returning *
      `, [nomeFinal, tipo_id, dataFinal, ano, banlist_id])
      torneioCriado = insertRes.rows[0]
      torneioId = torneioCriado.id

      await pool.query(`update top8_config set torneio_id = $1 where ano = $2`, [torneioId, ano])
    }

    // 8. Inserir ou recriar participações do torneio
    await pool.query(`delete from participacao_torneio where torneio_id = $1`, [torneioId])

    for (const c of colocacoesDefinidas) {
      await pool.query(`
        insert into participacao_torneio (jogador_id, torneio_id, deck, vitorias, derrotas, empates, pontuacao_final, colocacao_manual)
        values ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        c.jogador_id,
        torneioId,
        c.deck || 'Rogue / Outro',
        c.vitorias,
        c.derrotas,
        c.empates,
        c.pontos,
        c.colocacao
      ])
    }

    res.json({
      success: true,
      torneio_id: torneioId,
      torneio_nome: torneioCriado.nome,
      total_jogadores: colocacoesDefinidas.length,
      message: "Torneio do Top 8 publicado e sincronizado em /torneios com sucesso!"
    })
  } catch (error) {
    console.error("Erro ao publicar torneio do Top 8:", error)
    res.status(500).json({ error: error.message })
  }
})

export default router
