import { appWorker } from "./client";
import { events } from "./worker.events";

export { appWorker };
export const setupWorker = async () => appWorker.init(events);
