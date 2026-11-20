import type { Connection } from "mongoose";

// Each report operation persists its changes immediately in the application database.
export interface MigrationReport {
  success: (value: unknown) => Promise<void>;
  failed: (value: unknown) => Promise<void>;
  setPending: (values: unknown[]) => Promise<void>;
}

export interface MigrationContext {
  connection: Connection;
  report: MigrationReport;
}

export interface Migration {
  id: string;
  description?: string;
  migrate: (context: MigrationContext) => Promise<void>;
}

export interface MigrationRunnerOptions {
  app: string;
  connection: Connection;
  migrations: Migration[];
}

// This document stores both the overall migration status and its item-level report.
export interface MigrationRun {
  app: string;
  migrationId: string;
  status: "running" | "completed" | "failed";
  startedAt: Date;
  completedAt?: Date;
  error?: string;
  success: unknown[];
  failed: unknown[];
  pending: unknown[];
}
