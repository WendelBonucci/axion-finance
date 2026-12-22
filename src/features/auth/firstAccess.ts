const key = "axion:first-access";

export function registerAccess(uid: string, isNew: boolean) {
  if (isNew) { try { localStorage.setItem(key + ":" + uid, "pending"); } catch {} }
  try {
    if (isNew) sessionStorage.setItem(key, uid);
    else sessionStorage.removeItem(key);
  } catch {}
}

export function takeWelcome(uid: string) {
  try {
    const pending = sessionStorage.getItem(key);
    if (!pending) return false;
    sessionStorage.removeItem(key);
    return pending === uid;
  } catch {
    return false;
  }
}

export function pendingSetup(uid: string) {
  try { return localStorage.getItem(key + ":" + uid) === "pending"; } catch { return false; }
}

export function finishSetup(uid: string) {
  try { localStorage.removeItem(key + ":" + uid); } catch {}
}
