import 'dotenv/config'
import { pool } from '../src/db.js'

async function setup() {
  try {
    // 1. Verificar se tipo_torneio 'Top 8' já existe
    const check = await pool.query(`SELECT * FROM tipo_torneio WHERE nome = 'Top 8'`)
    if (check.rows.length === 0) {
      const res = await pool.query(`
        INSERT INTO tipo_torneio (nome, modelo_codigo, pontuacao_vitoria, entra_ranking, formato_codigo, descricao)
        VALUES ('Top 8', 'SEM_RANKING', 3, false, 'ADVANCED', 'Torneio Final do Top 8 FCS (7 Rodadas KCGN + Finais)')
        RETURNING *
      `)
      console.log('Tipo criado com sucesso:', res.rows[0])
    } else {
      console.log('Tipo Top 8 já existe:', check.rows[0])
    }

    // 2. Adicionar coluna torneio_id na tabela top8_config se não existir
    await pool.query(`
      ALTER TABLE top8_config 
      ADD COLUMN IF NOT EXISTS torneio_id UUID REFERENCES torneio(id)
    `)
    console.log('Coluna torneio_id verificada em top8_config com sucesso.')

    process.exit(0)
  } catch (err) {
    console.error('Erro no setup:', err)
    process.exit(1)
  }
}

setup()
