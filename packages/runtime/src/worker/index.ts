import { Queue, Worker } from "bullmq";
import type { JobsOptions } from "bullmq";
import Redis from "ioredis";

type WorkerEvents<Events> = { [Key in keyof Events]: (data: never) => Promise<unknown> };

type WorkerConfig = {
  name: string;
  redisUrl: string;
  run?: (handler: () => Promise<unknown>) => Promise<unknown>;
};

export class AppWorker<Events extends WorkerEvents<Events>> {
  private connection?: Redis;
  private readonly queues = new Map<string, Queue>();
  private readonly workers = new Map<string, Worker>();

  constructor(private readonly config: WorkerConfig) {}

  async init(events: Events): Promise<void> {
    if (this.connection) throw new Error("Worker is already initialized");
    const connection = new Redis(this.config.redisUrl, { maxRetriesPerRequest: null });
    connection.on("error", (error) => {
      // eslint-disable-next-line no-console
      console.error("Worker Redis error:", error);
    });
    this.connection = connection;
    try {
      const eventNames = Object.keys(events) as Array<keyof Events & string>;
      for (const eventName of eventNames) {
        const queueName = `${this.config.name}-${eventName}`;
        const queue = new Queue(queueName, { connection });
        queue.on("error", (error) => {
          // eslint-disable-next-line no-console
          console.error("Worker queue error:", error);
        });
        this.queues.set(eventName, queue);

        const worker = new Worker<Parameters<Events[typeof eventName]>[0]>(
          queueName,
          (job) => {
            const handler = () => events[eventName](job.data);
            return this.config.run ? this.config.run(handler) : handler();
          },
          { connection }
        );
        worker.on("error", (error) => {
          // eslint-disable-next-line no-console
          console.error("Worker error:", error);
        });
        worker.on("failed", (job, error) => {
          // eslint-disable-next-line no-console
          console.error(`Worker job ${job?.name ?? "unknown"} failed:`, error);
        });
        this.workers.set(eventName, worker);
      }
      await Promise.all([
        ...Array.from(this.queues.values(), (queue) => queue.waitUntilReady()),
        ...Array.from(this.workers.values(), (worker) => worker.waitUntilReady()),
      ]);
    } catch (error) {
      try {
        await this.cleanup(true);
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], "Worker initialization and cleanup failed");
      }
      throw error;
    }
  }

  async addQueue<Name extends keyof Events & string>(
    eventName: Name,
    data: Parameters<Events[Name]>[0],
    options?: JobsOptions
  ): Promise<void> {
    if (!this.connection) throw new Error("Worker is not initialized");
    const queue = this.queues.get(eventName);
    if (!queue) throw new Error(`Worker event ${eventName} is not registered`);
    await queue.add(eventName, data, options);
  }

  async close(): Promise<void> {
    if (!this.connection) throw new Error("Worker is not initialized");
    await this.cleanup(false);
  }

  private async cleanup(force: boolean): Promise<void> {
    const errors: unknown[] = [];
    if (force) this.connection?.disconnect();
    for (const worker of this.workers.values()) {
      try {
        await worker.close(force);
      } catch (error) {
        errors.push(error);
      }
    }
    for (const queue of this.queues.values()) {
      try {
        await queue.close();
      } catch (error) {
        errors.push(error);
      }
    }
    try {
      if (!force) await this.connection?.quit();
    } catch (error) {
      errors.push(error);
    }
    this.workers.clear();
    this.queues.clear();
    this.connection = undefined;
    if (errors.length) throw new AggregateError(errors, "Worker cleanup failed");
  }
}
