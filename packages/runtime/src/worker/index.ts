import { Queue, Worker } from "bullmq";
import type { JobsOptions } from "bullmq";
import Redis from "ioredis";

type WorkerConfig = {
  name: string;
  redisUrl: string;
  process: (name: string, data: unknown) => Promise<unknown>;
};

export class AppWorker {
  private connection?: Redis;
  private queue?: Queue;
  private worker?: Worker;

  constructor(private readonly config: WorkerConfig) {}

  async init(): Promise<void> {
    if (this.connection) throw new Error("Worker is already initialized");
    const connection = new Redis(this.config.redisUrl, { maxRetriesPerRequest: null });
    connection.on("error", (error) => {
      // eslint-disable-next-line no-console
      console.error("Worker Redis error:", error);
    });
    this.connection = connection;
    try {
      this.queue = new Queue(this.config.name, { connection });
      this.queue.on("error", (error) => {
        // eslint-disable-next-line no-console
        console.error("Worker queue error:", error);
      });
      this.worker = new Worker(this.config.name, (job) => this.config.process(job.name, job.data), { connection });
      this.worker.on("error", (error) => {
        // eslint-disable-next-line no-console
        console.error("Worker error:", error);
      });
      this.worker.on("failed", (job, error) => {
        // eslint-disable-next-line no-console
        console.error(`Worker job ${job?.name ?? "unknown"} failed:`, error);
      });
      await Promise.all([this.queue.waitUntilReady(), this.worker.waitUntilReady()]);
    } catch (error) {
      try {
        await this.cleanup(true);
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], "Worker initialization and cleanup failed");
      }
      throw error;
    }
  }

  async add(name: string, data: unknown, options?: JobsOptions): Promise<void> {
    if (!this.queue) throw new Error("Worker is not initialized");
    await this.queue.add(name, data, options);
  }

  async schedule(name: string, every: number): Promise<void> {
    if (!this.queue) throw new Error("Worker is not initialized");
    await this.queue.upsertJobScheduler(
      name,
      { every },
      {
        name,
        data: {},
        opts: { removeOnComplete: true, removeOnFail: { count: 100 } },
      }
    );
  }

  async close(): Promise<void> {
    if (!this.connection || !this.queue || !this.worker) throw new Error("Worker is not initialized");
    await this.cleanup(false);
  }

  private async cleanup(force: boolean): Promise<void> {
    const errors: unknown[] = [];
    if (force) this.connection?.disconnect();
    for (const close of [
      () => this.worker?.close(force),
      () => this.queue?.close(),
      () => (force ? undefined : this.connection?.quit()),
    ]) {
      try {
        await close();
      } catch (error) {
        errors.push(error);
      }
    }
    this.worker = undefined;
    this.queue = undefined;
    this.connection = undefined;
    if (errors.length) throw new AggregateError(errors, "Worker cleanup failed");
  }
}
