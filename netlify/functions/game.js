import { neon } from '@netlify/neon';

const sql = neon();

async function ensureTable() {
  await sql`CREATE TABLE IF NOT EXISTS games (
    code TEXT PRIMARY KEY,
    state JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );`;
}

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  try {
    await ensureTable();

    if (event.httpMethod === 'GET') {
      const code = event.queryStringParameters?.code;
      if (!code) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'code required' }) };
      }

      const rows = await sql`SELECT state, updated_at FROM games WHERE code = ${code};`;
      if (rows.length === 0) {
        return { statusCode: 404, headers, body: JSON.stringify({ error: 'game not found' }) };
      }

      return { statusCode: 200, headers, body: JSON.stringify(rows[0]) };
    }

    if (event.httpMethod === 'POST') {
      const payload = JSON.parse(event.body || '{}');
      const { code, state } = payload;
      if (!code || !state) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'code and state required' }) };
      }

      const rows = await sql`INSERT INTO games (code, state) VALUES (${code}, ${state})
        ON CONFLICT (code) DO UPDATE SET state = EXCLUDED.state, updated_at = now()
        RETURNING state, updated_at;`;

      return { statusCode: 200, headers, body: JSON.stringify(rows[0]) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method not allowed' }) };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'server error' }) };
  }
}
