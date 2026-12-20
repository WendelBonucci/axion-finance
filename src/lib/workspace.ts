import { collection, doc, type Firestore, getDocFromServer, getDocsFromServer, onSnapshot, type QuerySnapshot, runTransaction } from "firebase/firestore";
import { books, canonical, joinRecords, marker, type Records, type Row, splitRecords, type Values, verify } from "./records";

export type State = { data: Values; revision: string; records: Records };
type Revision = { revision: string; previous: string; paths: string[]; count: number; state: "ready" | "copying" };
const root = (db: Firestore, uid: string) => doc(db, "users", uid);
const control = (db: Firestore, uid: string) => doc(root(db, uid), "axion", marker);

function legacy(snapshot: QuerySnapshot) {
  const data: Values = new Map();
  for (const row of snapshot.docs) {
    if (row.id === marker) continue;
    const value = row.data().value;
    if (typeof value !== "string") throw Error();
    JSON.parse(value);
    data.set(decodeURIComponent(row.id), value);
  }
  return data;
}

async function load(db: Firestore, uid: string, rev: Revision, previous?: State) {
  const user = root(db, uid);
  const partial = !!previous?.revision && rev.previous === previous.revision && rev.paths.length > 0;
  const records: Records = partial ? new Map(previous.records) : new Map();
  if (partial) {
    await Promise.all(
      rev.paths.map(async (path) => {
        const parts = path.split("/");
        if (parts.length !== 2 || !books.some((n) => n === parts[0]) || !parts[1].startsWith("r-")) throw Error();
        const snap = await getDocFromServer(doc(user, path));
        if (snap.exists()) records.set(path, snap.data() as Row);
        else records.delete(path);
      }),
    );
  } else {
    await Promise.all(
      books.map(async (book) => {
        const list = await getDocsFromServer(collection(user, book));
        for (const row of list.docs) records.set(`${book}/${row.id}`, row.data() as Row);
      }),
    );
  }
  if ((await getDocFromServer(control(db, uid))).data()?.revision !== rev.revision) return;
  if (records.size !== rev.count) throw Error("Dados incompletos");
  const data = joinRecords(records);
  return { data, revision: rev.revision, records };
}

export function watchWorkspace(db: Firestore, uid: string, receive: (state: State | null) => void, fail: () => void) {
  let current: State | undefined;
  let seq = 0;
  const unsubscribe = onSnapshot(
    collection(root(db, uid), "axion"),
    { includeMetadataChanges: true },
    async (snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const index = ++seq;
      try {
        const rev = snap.docs.find((d) => d.id === marker)?.data() as Revision | undefined;
        if (rev?.state === "copying") {
          receive(null);
          return;
        }
        if (rev && rev.state !== "ready") throw Error();
        if (rev && current?.revision === rev.revision) return;
        const next = rev ? await load(db, uid, rev, current) : { data: legacy(snap), revision: "", records: new Map() };
        if (!next || index !== seq) return;
        current = next;
        receive(next);
      } catch {
        if (index === seq) fail();
      }
    },
    fail,
  );
  return () => {
    seq++;
    unsubscribe();
  };
}

function sizeCheck(rows: Records) {
  let total = 0;
  for (const [path, row] of rows) {
    const size = new TextEncoder().encode(JSON.stringify(row)).length;
    if (size > 980000) throw Error("Registro muito grande");
    total += size + path.length + 350;
  }
  if (total > 7800000) throw Error("Operação muito grande");
}

export async function saveRecords(db: Firestore, uid: string, current: State, changes: Values) {
  const data = new Map([...current.data, ...changes]);
  const records = splitRecords(data);
  const paths = [...new Set([...current.records.keys(), ...records.keys()])].filter((k) => canonical(current.records.get(k)) !== canonical(records.get(k)));
  if (!paths.length) return current;
  const changed = new Set(paths);
  sizeCheck(new Map([...records].filter(([k]) => changed.has(k))));
  const revision = crypto.randomUUID();
  const ref = control(db, uid);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).data()?.revision !== current.revision) throw Error("Conflito");
    for (const path of paths) {
      const target = doc(root(db, uid), path);
      const row = records.get(path);
      if (row) tx.set(target, row);
      else tx.delete(target);
    }
    tx.set(ref, { revision, previous: current.revision, state: "ready", paths: paths.length <= 64 ? paths : [], count: records.size });
  });
  return { data, revision, records };
}

export async function migrate(db: Firestore, uid: string) {
  const ref = control(db, uid);
  const user = root(db, uid);
  const token = crypto.randomUUID();
  await getDocFromServer(doc(user, "settings", "r-probe"));
  await runTransaction(db, async (tx) => {
    const prior = (await tx.get(ref)).data();
    if (prior && (prior.state !== "copying" || Date.now() - prior.started < 180000)) throw Error("Migração em andamento");
    tx.set(ref, { state: "copying", revision: token, started: Date.now() });
  });
  try {
    const data = legacy(await getDocsFromServer(collection(user, "axion")));
    const records = splitRecords(data);
    verify(data, records);
    sizeCheck(records);
    const existing = await Promise.all(books.map((book) => getDocsFromServer(collection(user, book))));
    if (existing.some((s) => !s.empty)) throw Error("Destino já utilizado");
    const revision = crypto.randomUUID();
    await runTransaction(db, async (tx) => {
      if ((await tx.get(ref)).data()?.revision !== token) throw Error("Conflito");
      for (const [path, row] of records) tx.set(doc(user, path), row);
      tx.set(ref, { revision, previous: "", state: "ready", paths: [], count: records.size });
    });
  } catch (error) {
    await runTransaction(db, async (tx) => {
      if ((await tx.get(ref)).data()?.revision === token) tx.delete(ref);
    });
    throw error;
  }
}
