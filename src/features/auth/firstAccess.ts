const key = "axion:first-access";

export function registerAccess(uid: string, isNew: boolean) {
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
