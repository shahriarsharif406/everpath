import { Timestamp, deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from "firebase/firestore";
import { GoogleAuthProvider, getAuth, linkWithPopup, signInWithCredential, signOut } from "firebase/auth";
import type { SharePayload } from "../core/share";
import { newShareId, shareExpiry } from "../core/share";
import { getFirebaseApp, ensureSignedIn } from "../ai/firebase";
import { loadShares, saveShares } from "./storage";

export class ShareError extends Error { constructor(public code: "not-configured" | "needs-google" | "expired" | "not-found" | "failed", msg?: string) { super(msg ?? code); } }

const db = () => { const a = getFirebaseApp(); if (!a) throw new ShareError("not-configured"); return getFirestore(a); };
export const isGoogleLinked = () => { const a = getFirebaseApp(); return !!a && !!getAuth(a).currentUser?.providerData.some((p) => p.providerId === "google.com"); };

/** Upgrades the anonymous user to a Google account so shares can be created and revoked from any device. */
export async function linkGoogle(): Promise<void> {
  const a = getFirebaseApp(); if (!a) throw new ShareError("not-configured");
  await ensureSignedIn();
  const auth = getAuth(a), user = auth.currentUser!;
  try { await linkWithPopup(user, new GoogleAuthProvider()); }
  catch (e) {
    const err = e as { code?: string };
    if (err.code === "auth/credential-already-in-use") {
      const cred = GoogleAuthProvider.credentialFromError(e as never);
      if (cred) { await signInWithCredential(auth, cred); return; }
    }
    throw new ShareError("failed", err.code);
  }
}

export async function createShare(payload: SharePayload, hours: number, now = new Date()): Promise<{ id: string; expiresAt: Date }> {
  await ensureSignedIn();
  if (!isGoogleLinked()) throw new ShareError("needs-google");
  const id = newShareId(), expiresAt = shareExpiry(now, hours), uid = getAuth(getFirebaseApp()!).currentUser!.uid;
  try { await setDoc(doc(db(), "shares", id), { ownerUid: uid, createdAt: serverTimestamp(), expiresAt: Timestamp.fromDate(expiresAt), payload }); }
  catch (e) { throw new ShareError("failed", (e as Error).message); }
  await saveShares([...(await loadShares()), { id, expiresAt: expiresAt.toISOString() }]);
  return { id, expiresAt };
}
export async function revokeShare(id: string): Promise<void> {
  await ensureSignedIn();
  await deleteDoc(doc(db(), "shares", id));
  await saveShares((await loadShares()).filter((s) => s.id !== id));
}
/** Helper side: no sign-in needed, one unguessable document until it expires. */
export async function readShare(id: string): Promise<{ payload: SharePayload; expiresAt: Date }> {
  await ensureSignedIn();
  try {
    const snap = await getDoc(doc(db(), "shares", id));
    if (!snap.exists()) throw new ShareError("not-found");
    const d = snap.data() as { payload: SharePayload; expiresAt: Timestamp };
    if (d.expiresAt.toDate() < new Date()) throw new ShareError("expired");
    return { payload: d.payload, expiresAt: d.expiresAt.toDate() };
  } catch (e) {
    if (e instanceof ShareError) throw e;
    const code = (e as { code?: string }).code;
    throw new ShareError(code === "permission-denied" ? "expired" : "failed", code);   // rules deny get after expiry
  }
}
export async function deleteAllShares(): Promise<void> {
  for (const s of await loadShares()) { try { await revokeShare(s.id); } catch { /* best effort */ } }
}
export async function signOutFirebase(): Promise<void> {
  const a = getFirebaseApp(); if (a) await signOut(getAuth(a)).catch(() => {});
}
