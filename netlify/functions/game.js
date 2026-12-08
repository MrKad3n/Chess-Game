import { getDatabase } from '@netlify/database';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { games } from '../../db/schema.ts';

const gameFields = { state: games.state, updated_at: games.updatedAt };
let database;

function getGameDatabase() {
  return database ??= drizzle({ client: getDatabase() });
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
    if (event.httpMethod === 'GET') {
      const code = event.queryStringParameters?.code;
      if (!code) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'code required' }) };
      }

      const rows = await getGameDatabase().select(gameFields).from(games).where(eq(games.code, code));
      if (rows.length === 0) {
        return { statusCode: 404, headers, body: JSON.stringify({ error: 'game not found' }) };
      }

      return { statusCode: 200, headers, body: JSON.stringify(rows[0]) };
    }

    if (event.httpMethod === 'POST') {
      const payload = JSON.parse(event.body || '{}');
      const { code, state, expectedRevision = null } = payload;
      if (!code || !state) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'code and state required' }) };
      }
      if (state.schemaVersion === 2) {
        if (!['lobby', 'playing', 'finished'].includes(state.phase)) {
          return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid game phase' }) };
        }
        if (!Array.isArray(state.seats) || state.seats.length < 2 || state.seats.length > 8) {
          return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid seat count' }) };
        }
        if (new Set(state.seats.map(seat => seat.id)).size !== state.seats.length) {
          return { statusCode: 400, headers, body: JSON.stringify({ error: 'duplicate seats' }) };
        }
      }

      const rows = await getGameDatabase().insert(games).values({ code, state })
        .onConflictDoUpdate({
          target: games.code,
          set: { state: sql`excluded.state`, updatedAt: sql`now()` },
          setWhere: expectedRevision == null
            ? undefined
            : sql`coalesce((${games.state}->>'revision')::int, 0) = ${Number(expectedRevision)}`
        })
        .returning(gameFields);

      if (!rows.length) {
        return { statusCode: 409, headers, body: JSON.stringify({ error: 'revision conflict' }) };
      }

      return { statusCode: 200, headers, body: JSON.stringify(rows[0]) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method not allowed' }) };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'server error' }) };
  }
}
