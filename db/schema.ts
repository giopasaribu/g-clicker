import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const projects = sqliteTable('projects', {
  id:            text('id').primaryKey(),
  name:          text('name').notNull(),
  isActive:      integer('is_active', { mode: 'boolean' }).notNull().default(false),
  createdAt:     text('created_at').notNull(),
  flowEdgesJson: text('flow_edges_json').notNull().default('[]'),
});

export const nodes = sqliteTable('nodes', {
  id:         text('id').primaryKey(),
  projectId:  text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  type:       text('type', { enum: ['TRIGGER', 'ACTION', 'CONDITION'] }).notNull(),
  configJson: text('config_json').notNull().default('{}'),
});

export const assets = sqliteTable('assets', {
  id:        text('id').primaryKey(),
  projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  filePath:  text('file_path').notNull(),
});

export type Project = typeof projects.$inferSelect;
export type Node    = typeof nodes.$inferSelect;
export type Asset   = typeof assets.$inferSelect;
