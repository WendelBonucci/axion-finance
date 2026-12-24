import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { deleteApp, initializeApp } from "firebase/app";
import { connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getFirestore, setDoc, setLogLevel } from "firebase/firestore";

const hooks = registerHooks({
  resolve(path, ctx, next) {
    return next(["./records", "./sync"].includes(path) && ctx.parentURL.endsWith("/workspace.ts") ? path + ".ts" : path, ctx);
  },
});
const { watchWorkspace, migrate, saveRecords, clearWorkspaceCache } = await import("../src/lib/firebase/workspace.ts");
hooks.deregister();
setLogLevel("silent");
test("Isolamento, migração, sincronização e conflito locais", { timeout: 25000 }, async (t) => {
  const uid = crypto.randomUUID();
  const app = initializeApp({ projectId: "demo-axion" }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8787, { mockUserToken: { sub: uid } });
  let stop = () => {};
  t.after(async () => {
    stop();
    await deleteApp(app);
  });
  const legacy = doc(db, "users", uid, "axion", "ax-notes");
  const denied = (e) => e.code === "permission-denied";
  for (const path of ["axion/schema-v2", "transactions/r-0", "settings/r-ax-notes"]) {
    const other = doc(db, "users", uid + "2", path);
    await assert.rejects(getDocFromServer(other), denied);
    await assert.rejects(setDoc(other, { value: "[]" }), denied);
    await assert.rejects(deleteDoc(other), denied);
  }
  await setDoc(legacy, { value: "[]" });
  function read() {
    return new Promise((resolve, reject) => {
      stop();
      stop = watchWorkspace(
        db,
        uid,
        (s) => {
          if (s) resolve(s);
        },
        () => reject(Error("sync")),
      );
    });
  }
  const before = await read();
  assert.equal(before.data.get("ax-notes"), "[]");
  await migrate(db, uid);
  const migrated = await read();
  assert.ok(migrated.revision);
  assert.equal(migrated.data.get("ax-notes"), "[]");
  await assert.rejects(setDoc(legacy, { value: "[]" }), denied);
  const value = '[{"name":"ok"}]';
  const saved = await saveRecords(db, uid, migrated, new Map([["ax-notes", value]]));
  const next = await read();
  assert.equal(next.revision, saved.revision);
  assert.equal(next.data.get("ax-notes"), value);
  await assert.rejects(saveRecords(db, uid, migrated, new Map([["ax-notes", "[1]"]])), /Conflito/);
  clearWorkspaceCache();
  assert.equal((await read()).data.get("ax-notes"), value);
});
