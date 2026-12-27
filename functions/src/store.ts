// 문서 저장소의 최소 모양. 경로는 "컬렉션/문서". 운영에서는 Firestore, 테스트에서는 메모리.
export interface Store {
  get<T>(path: string): Promise<T | undefined>;
  set(path: string, value: unknown): Promise<void>;
  /** 한 문서를 원자적으로 읽고 바꾼다. */
  update<T>(path: string, fn: (current: T | undefined) => T): Promise<T>;
  delete(path: string): Promise<void>;
  /** 컬렉션의 문서를 최대 limit 개 읽는다. */
  list<T>(collection: string, limit: number): Promise<T[]>;
  /** field 값이 value 인 문서를 최대 limit 개 읽는다. */
  where<T>(collection: string, field: string, value: string, limit: number): Promise<T[]>;
}

export class MemoryStore implements Store {
  private docs = new Map<string, unknown>();
  private tail: Promise<unknown> = Promise.resolve();

  async get<T>(path: string) {
    return this.docs.get(path) as T | undefined;
  }

  async set(path: string, value: unknown) {
    this.docs.set(path, value);
  }

  async delete(path: string) {
    this.docs.delete(path);
  }

  async where<T>(collection: string, field: string, value: string, limit: number) {
    return (await this.list<T>(collection, Infinity)).filter(v => (v as Record<string, unknown>)[field] === value).slice(0, limit);
  }

  async list<T>(collection: string, limit: number) {
    return [...this.docs].filter(([p]) => p.startsWith(collection + '/') && !p.slice(collection.length + 1).includes('/')).slice(0, limit).map(([, v]) => v as T);
  }

  // 같은 저장소 안의 update 는 차례로 실행한다(트랜잭션 흉내).
  update<T>(path: string, fn: (current: T | undefined) => T): Promise<T> {
    const run = this.tail.then(() => {
      const next = fn(this.docs.get(path) as T | undefined);
      this.docs.set(path, next);
      return next;
    });
    this.tail = run.catch(() => undefined);
    return run;
  }
}
