import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { appStateSchema, sampleState, type AppState } from '@kidshuffler/shared';

/** One teacher's data. The online version will add a MongoDB store with one of these per teacher. */
export interface Store {
  read(): Promise<AppState>;
  /** Applies a change and saves it. Changes run one at a time; if `change` throws, nothing is saved. */
  update(change: (state: AppState) => void): Promise<AppState>;
}

/** Trial-version storage: a single JSON file on this Mac. */
export class FileStore implements Store {
  private state: AppState | undefined;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly path: string) {}

  async read(): Promise<AppState> {
    if (this.state) return this.state;
    let text: string | undefined;
    try {
      text = await readFile(this.path, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    // A damaged file is an error, never a reason to start over and overwrite it.
    this.state = text === undefined ? sampleState() : appStateSchema.parse(JSON.parse(text));
    return this.state;
  }

  update(change: (state: AppState) => void): Promise<AppState> {
    const run = this.queue.then(async () => {
      const next = structuredClone(await this.read());
      change(next);
      await mkdir(dirname(this.path), { recursive: true });
      const temp = `${this.path}.tmp`;
      await writeFile(temp, JSON.stringify(next, null, 1), { mode: 0o600 });
      await rename(temp, this.path);
      this.state = next;
      return next;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
