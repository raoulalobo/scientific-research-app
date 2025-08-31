import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

// Créer une instance de pool PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// Créer l'instance Drizzle avec le schéma
export const db = drizzle(pool, { schema });

// Types exportés pour utilisation dans l'application
export type User = typeof schema.users.$inferSelect;
export type NewUser = typeof schema.users.$inferInsert;
export type Session = typeof schema.sessions.$inferSelect;
export type NewSession = typeof schema.sessions.$inferInsert;
export type ResearchProject = typeof schema.researchProjects.$inferSelect;
export type NewResearchProject = typeof schema.researchProjects.$inferInsert;
export type Article = typeof schema.articles.$inferSelect;
export type NewArticle = typeof schema.articles.$inferInsert;
export type ProjectArticle = typeof schema.projectArticles.$inferSelect;
export type NewProjectArticle = typeof schema.projectArticles.$inferInsert;
export type CollectionTask = typeof schema.collectionTasks.$inferSelect;
export type NewCollectionTask = typeof schema.collectionTasks.$inferInsert;