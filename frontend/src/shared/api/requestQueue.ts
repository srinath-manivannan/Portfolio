/**
 * Single-active-request queue enforcing Rules 65–68:
 * - Strictly 1 active backend request per frontend instance
 * - Deduplicates identical concurrent read keys
 * - Cancels obsolete read requests via AbortController
 * - Always releases slot in `finally` on success, failure, or cancellation
 */

export interface QueueTelemetry {
  active: number;
  queued: number;
  completed: number;
  cancelled: number;
  deduped: number;
  lastLatencyMs: number;
}

interface QueueEntry<T> {
  task: (signal: AbortSignal) => Promise<T>;
  controller: AbortController;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
  dedupKey?: string;
}

type TelemetryListener = (snapshot: QueueTelemetry) => void;

export class SingleRequestQueue {
  private active = 0;
  private readonly pending: Array<QueueEntry<unknown>> = [];
  private readonly inflightReads = new Map<string, Promise<unknown>>();
  private readonly cancelByGroup = new Map<string, AbortController>();
  private readonly listeners = new Set<TelemetryListener>();
  private completed = 0;
  private cancelled = 0;
  private deduped = 0;
  private lastLatencyMs = 0;

  enqueue<T>(
    task: (signal: AbortSignal) => Promise<T>,
    options?: { dedupKey?: string; cancelGroup?: string },
  ): Promise<T> {
    if (options?.dedupKey) {
      const existing = this.inflightReads.get(options.dedupKey);
      if (existing) {
        this.deduped += 1;
        this.emit();
        return existing as Promise<T>;
      }
    }

    if (options?.cancelGroup) {
      const prev = this.cancelByGroup.get(options.cancelGroup);
      if (prev) {
        prev.abort();
        this.cancelled += 1;
        this.emit();
      }
    }

    const controller = new AbortController();
    if (options?.cancelGroup) {
      this.cancelByGroup.set(options.cancelGroup, controller);
    }

    const promise = new Promise<T>((resolve, reject) => {
      const entry: QueueEntry<T> = {
        task,
        controller,
        resolve,
        reject,
        dedupKey: options?.dedupKey,
      };
      this.pending.push(entry as QueueEntry<unknown>);
      this.emit();
      this.pump();
    });

    if (options?.cancelGroup) {
      const group = options.cancelGroup;
      // Once this request is over there is nothing left to cancel. Without this, the next
      // request in the group would "cancel" a finished one and the counter would be wrong.
      const leaveGroup = (): void => {
        if (this.cancelByGroup.get(group) === controller) {
          this.cancelByGroup.delete(group);
        }
      };
      promise.then(leaveGroup, leaveGroup);
    }

    if (options?.dedupKey) {
      const key = options.dedupKey;
      this.inflightReads.set(key, promise);
      const forget = (): void => {
        if (this.inflightReads.get(key) === promise) {
          this.inflightReads.delete(key);
        }
      };
      // `then(forget, forget)` and not `finally(forget)`: `finally` returns a second promise that
      // rejects again when the request fails, and nobody would be listening to that one. The
      // browser reported every failed read as an "unhandled rejection" even though the caller
      // had handled the error.
      promise.then(forget, forget);
    }

    return promise;
  }

  private pump(): void {
    if (this.active > 0) return;
    const next = this.pending.shift();
    if (!next) return;

    if (next.controller.signal.aborted) {
      next.reject(new DOMException('Request superseded', 'AbortError'));
      this.pump();
      return;
    }

    this.active = 1;
    const started = performance.now();
    this.emit();

    const releaseSlot = (): void => {
      this.active = 0;
      this.emit();
    };

    next
      .task(next.controller.signal)
      .then((result) => {
        this.lastLatencyMs = Math.round((performance.now() - started) * 100) / 100;
        if (next.controller.signal.aborted) {
          releaseSlot();
          next.reject(new DOMException('Request superseded', 'AbortError'));
          this.pump();
          return;
        }
        this.completed += 1;
        releaseSlot();
        next.resolve(result);
        this.pump();
      })
      .catch((error: unknown) => {
        this.lastLatencyMs = Math.round((performance.now() - started) * 100) / 100;
        releaseSlot();
        next.reject(error);
        this.pump();
      });
  }

  getSnapshot(): QueueTelemetry {
    return {
      active: this.active,
      queued: this.pending.length,
      completed: this.completed,
      cancelled: this.cancelled,
      deduped: this.deduped,
      lastLatencyMs: this.lastLatencyMs,
    };
  }

  subscribe(listener: TelemetryListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }
}

export const requestQueue = new SingleRequestQueue();
