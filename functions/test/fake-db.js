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
      const query = (match) => ({
        get: async () => ({ docs: [...docs.keys()].filter((id) => match(docs.get(id))).map(snap) }),
      });
      return {
        ...query(() => true),
        where: (field, _op, value) => query((d) => d[field] === value),
        doc: (id = `id${next++}`) => ({
          id,
          get: async () => snap(id),
          write: (data) => docs.set(id, { ...data, createdAt: "now", updatedAt: "now" }),
        }),
      };
    },
    runTransaction: (fn) => fn({ get: (target) => target.get(), set: (ref, data) => ref.write(data) }),
  };
}

module.exports = { fakeDb };
