"use strict";

/** In-memory stand-in for the few Firestore calls the program routes make. Tests only. */
function fakeDb() {
  const cols = new Map();
  let next = 1;
  return {
    collection(name) {
      if (!cols.has(name)) cols.set(name, new Map());
      const docs = cols.get(name);
      const snap = (id) => ({ id, exists: docs.has(id), data: () => structuredClone(docs.get(id)) });
      const query = (match) => {
        const ids = () => [...docs.keys()].filter((id) => match(docs.get(id)));
        return {
          get: async () => ({ docs: ids().map(snap) }),
          count: () => ({ get: async () => ({ data: () => ({ count: ids().length }) }) }),
        };
      };
      return {
        ...query(() => true),
        where: (field, op, value) =>
          query((d) => {
            const found = field.split(".").reduce((at, key) => at?.[key], d);
            return op === "array-contains" ? Boolean(found?.includes(value)) : found === value;
          }),
        doc: (id = `id${next++}`) => ({
          id,
          get: async () => snap(id),
          set: async (data, opts) => void docs.set(id, { ...(opts?.merge ? docs.get(id) : {}), ...data }),
          delete: async () => void docs.delete(id),
          write: (data) => docs.set(id, { createdAt: "now", ...data, updatedAt: "now" }),
          merge: (data) => docs.set(id, { ...docs.get(id), ...data, updatedAt: "now" }),
        }),
      };
    },
    runTransaction: (fn) =>
      fn({ get: (target) => target.get(), set: (ref, data) => ref.write(data), update: (ref, data) => ref.merge(data) }),
  };
}

module.exports = { fakeDb };
