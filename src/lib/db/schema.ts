import { pgTable, text, timestamp, jsonb, integer, boolean, uuid, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Table des utilisateurs (Better Auth compatible)
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name'),
  image: text('image'),
  emailVerified: boolean('email_verified').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Table des sessions (Better Auth compatible)
export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Table des projets de recherche
export const researchProjects = pgTable('research_projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  searchQuery: text('search_query'),
  inclusionCriteria: jsonb('inclusion_criteria'), // Critères d'inclusion/exclusion
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Table principale des articles scientifiques normalisés
export const articles = pgTable('articles', {
  id: uuid('id').primaryKey().defaultRandom(),
  // Métadonnées principales
  title: text('title').notNull(),
  authors: jsonb('authors'), // Array d'objets auteur {name, affiliation, orcid}
  abstract: text('abstract'),
  doi: text('doi'),
  pmid: text('pmid'), // PubMed ID
  year: integer('year'),
  month: integer('month'),
  // Journal/source
  journal: text('journal'),
  volume: text('volume'),
  issue: text('issue'),
  pages: text('pages'),
  // URLs et accès
  pdfUrl: text('pdf_url'),
  fullTextUrl: text('full_text_url'),
  // Métadonnées techniques
  sourceApis: jsonb('source_apis'), // Array des APIs sources ["plos", "crossref", "pubmed"]
  rawData: jsonb('raw_data'), // Données brutes de chaque source
  // Timestamps
  publishedDate: timestamp('published_date'),
  indexedDate: timestamp('indexed_date').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  // Index unique sur DOI pour éviter les doublons
  doiIdx: uniqueIndex('articles_doi_idx').on(table.doi),
  // Index sur PMID
  pmidIdx: uniqueIndex('articles_pmid_idx').on(table.pmid),
}));

// Table de liaison articles-projets (screening)
export const projectArticles = pgTable('project_articles', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => researchProjects.id, { onDelete: 'cascade' }),
  articleId: uuid('article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  // Statut de screening
  screeningStatus: text('screening_status', { 
    enum: ['pending', 'title_screened', 'abstract_screened', 'full_text_screened', 'included', 'excluded'] 
  }).default('pending'),
  // Décisions de screening
  titleDecision: text('title_decision', { enum: ['include', 'exclude', 'maybe'] }),
  abstractDecision: text('abstract_decision', { enum: ['include', 'exclude', 'maybe'] }),
  fullTextDecision: text('full_text_decision', { enum: ['include', 'exclude'] }),
  // Notes et raisons d'exclusion
  exclusionReason: text('exclusion_reason'),
  notes: text('notes'),
  // Métadonnées de screening
  screenedBy: uuid('screened_by').references(() => users.id),
  screenedAt: timestamp('screened_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Table des tâches de collecte de données
export const collectionTasks = pgTable('collection_tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => researchProjects.id, { onDelete: 'cascade' }),
  apiSource: text('api_source', { 
    enum: ['plos', 'doaj', 'pubmed', 'openalex', 'crossref'] 
  }).notNull(),
  query: text('query').notNull(),
  status: text('status', { 
    enum: ['pending', 'running', 'completed', 'failed'] 
  }).default('pending'),
  progress: integer('progress').default(0), // Pourcentage de progression
  totalResults: integer('total_results').default(0),
  processedResults: integer('processed_results').default(0),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  researchProjects: many(researchProjects),
}));

export const researchProjectsRelations = relations(researchProjects, ({ one, many }) => ({
  user: one(users, {
    fields: [researchProjects.userId],
    references: [users.id],
  }),
  projectArticles: many(projectArticles),
  collectionTasks: many(collectionTasks),
}));

export const articlesRelations = relations(articles, ({ many }) => ({
  projectArticles: many(projectArticles),
}));

export const projectArticlesRelations = relations(projectArticles, ({ one }) => ({
  project: one(researchProjects, {
    fields: [projectArticles.projectId],
    references: [researchProjects.id],
  }),
  article: one(articles, {
    fields: [projectArticles.articleId],
    references: [articles.id],
  }),
  screenedByUser: one(users, {
    fields: [projectArticles.screenedBy],
    references: [users.id],
  }),
}));

export const collectionTasksRelations = relations(collectionTasks, ({ one }) => ({
  project: one(researchProjects, {
    fields: [collectionTasks.projectId],
    references: [researchProjects.id],
  }),
}));