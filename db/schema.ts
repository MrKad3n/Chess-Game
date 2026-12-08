import { jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const games = pgTable('games', {
  code: text('code').primaryKey(),
  state: jsonb('state').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});
