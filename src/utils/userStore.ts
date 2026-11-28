import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { DictionaryEntry } from "../types/subtitle";
import { db, handleFirestoreError, OperationType } from "../firebase";

export interface UserPreferencesDoc {
  contextPrompt: string;
  hotwords: string;
  maxCharsPerLine: number;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

function clampPrefs(prefs: UserPreferencesDoc): UserPreferencesDoc {
  return {
    contextPrompt: String(prefs.contextPrompt ?? "").slice(0, 1000),
    hotwords: String(prefs.hotwords ?? "").slice(0, 1000),
    maxCharsPerLine: Math.min(
      40,
      Math.max(8, Math.round(Number(prefs.maxCharsPerLine) || 16))
    ),
  };
}

function buildRulePayload(
  uid: string,
  entry: DictionaryEntry,
  isCreate: boolean
): Record<string, unknown> {
  const find = String(entry.find ?? "").trim().slice(0, 120);
  const replace = String(entry.replace ?? "").slice(0, 120);
  const note = entry.note ? String(entry.note).trim().slice(0, 120) : "";

  const payload: Record<string, unknown> = {
    ownerId: uid,
    find,
    replace,
    enabled: Boolean(entry.enabled),
    updatedAt: serverTimestamp(),
  };

  if (note.length > 0) {
    payload.note = note;
  }
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

export async function ensureUserDocument(
  uid: string,
  defaults: UserPreferencesDoc
): Promise<UserPreferencesDoc> {
  const safeUid = sanitizeId(uid);
  const userPath = `users/${safeUid}`;
  const userRef = doc(db, "users", safeUid);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const clamped = clampPrefs(defaults);
      await setDoc(userRef, {
        ownerId: safeUid,
        contextPrompt: clamped.contextPrompt,
        hotwords: clamped.hotwords,
        maxCharsPerLine: clamped.maxCharsPerLine,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return clamped;
    }

    const data = snap.data();
    return clampPrefs({
      contextPrompt: data.contextPrompt ?? defaults.contextPrompt,
      hotwords: data.hotwords ?? defaults.hotwords,
      maxCharsPerLine: data.maxCharsPerLine ?? defaults.maxCharsPerLine,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: UserPreferencesDoc
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const userPath = `users/${safeUid}`;
  const userRef = doc(db, "users", safeUid);
  const clamped = clampPrefs(prefs);

  try {
    await updateDoc(userRef, {
      contextPrompt: clamped.contextPrompt,
      hotwords: clamped.hotwords,
      maxCharsPerLine: clamped.maxCharsPerLine,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export function subscribeUserDictionary(
  uid: string,
  onEntries: (entries: DictionaryEntry[], hasDocs: boolean) => void
): () => void {
  const safeUid = sanitizeId(uid);
  const dictPath = `users/${safeUid}/dictionary`;
  const q = query(
    collection(db, "users", safeUid, "dictionary"),
    where("ownerId", "==", safeUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: DictionaryEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          find: String(data.find ?? ""),
          replace: String(data.replace ?? ""),
          enabled: Boolean(data.enabled),
          note: typeof data.note === "string" ? data.note : undefined,
        };
      });
      onEntries(list, !snapshot.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, dictPath);
    }
  );
}

export async function syncDictionaryToFirestore(
  uid: string,
  entries: DictionaryEntry[]
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const dictPath = `users/${safeUid}/dictionary`;
  const colRef = collection(db, "users", safeUid, "dictionary");

  try {
    const existingSnap = await getDocs(
      query(colRef, where("ownerId", "==", safeUid))
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const desiredEntries = entries
      .filter((e) => String(e.find ?? "").trim().length > 0)
      .map((e) => ({ ...e, id: sanitizeId(e.id) }));
    const desiredIds = new Set(desiredEntries.map((e) => e.id));

    const batch = writeBatch(db);

    for (const oldId of existingIds) {
      if (!desiredIds.has(oldId)) {
        batch.delete(doc(db, "users", safeUid, "dictionary", oldId));
      }
    }

    for (const entry of desiredEntries) {
      const ref = doc(db, "users", safeUid, "dictionary", entry.id);
      if (existingIds.has(entry.id)) {
        const existingData = existingSnap.docs.find((d) => d.id === entry.id)?.data();
        batch.update(ref, {
          find: String(entry.find).trim().slice(0, 120),
          replace: String(entry.replace ?? "").slice(0, 120),
          enabled: Boolean(entry.enabled),
          ...(entry.note
            ? { note: String(entry.note).trim().slice(0, 120) }
            : existingData?.note !== undefined
              ? { note: "" }
              : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, buildRulePayload(safeUid, entry, true));
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, dictPath);
  }
}

export async function deleteDictionaryRule(
  uid: string,
  entryId: string
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeEntryId = sanitizeId(entryId);
  const path = `users/${safeUid}/dictionary/${safeEntryId}`;
  try {
    await deleteDoc(doc(db, "users", safeUid, "dictionary", safeEntryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
