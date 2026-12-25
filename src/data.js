export const id = () => crypto.randomUUID();
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function pretty(s) {
  return new Date(s + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export const dueLabel = (d) =>
  d === day()
    ? "Due today"
    : d === day(1)
      ? "Due tomorrow"
      : "Due " + pretty(d);
export const earned = (r) => (!r ? 0 : r.status === "correct" ? 2 : 1);
export const pending = (r) => Math.max(0, earned(r) - (r?.stamped || 0));

export function addCodes(start, count) {
  return Array.from({ length: count }, (_, i) => ({
    id: id(),
    number: start + i + 1,
  }));
}
export function newClass(name, count) {
  return {
    name,
    id: id(),
    students: addCodes(0, count),
    lastNumber: count,
    assignments: [],
  };
}
const examples = [
  "Aiden T.",
  "Bella L.",
  "Caleb W.",
  "Dahlia L.",
  "Ethan N.",
  "Farah A.",
  "Grace O.",
  "Haris A.",
  "Isabel G.",
  "Jayden C.",
  "Kai C.",
  "Lily Y.",
  "Maya K.",
  "Noah L.",
  "Olivia C.",
  "Priya R.",
  "Ryan T.",
  "Sofia L.",
  "Tara L.",
  "Uma K.",
  "Victor L.",
  "Wei M.",
  "Yasmin A.",
  "Zara T.",
];
export function labelClass(cls, demo = false) {
  return {
    ...cls,
    students: cls.students.map(({ id, number, photoPermission }, index) => {
      const n = number || index + 1;
      const code = "Pupil " + String(n).padStart(2, "0");
      const alias = demo ? examples[n - 1] : cls.displayNames?.[id];
      return {
        id,
        number: n,
        code,
        alias,
        name: alias || code,
        avatar: (n - 1) % 12,
        photoPermission,
      };
    }),
  };
}
export function codesOnly(cls) {
  return {
    ...cls,
    students: labelClass(cls).students.map(
      ({ id, number, photoPermission }) => ({ id, number, photoPermission }),
    ),
    lastNumber: cls.lastNumber ?? cls.students.length,
  };
}
// Migrate legacy names into the private lookup without touching QR identifiers.
export function privateRoster(cls) {
  const displayNames = { ...cls.displayNames };
  for (const s of cls.students) if (s.name) displayNames[s.id] = s.name;
  return { ...codesOnly(cls), displayNames };
}
export function revoke(cls, sid, remove = false) {
  const displayNames = { ...cls.displayNames };
  if (remove) delete displayNames[sid];
  const students = remove
    ? cls.students.filter((s) => s.id !== sid)
    : cls.students.map((s) =>
        s.id === sid ? { ...s, photoPermission: null } : s,
      );
  const assignments = cls.assignments.map((task) => {
    const notes = { ...task.notes },
      records = { ...task.records };
    if (remove) {
      delete records[sid];
      delete notes[sid];
    } else if (notes[sid]?.photo) {
      if (!notes[sid].text) delete notes[sid];
      else notes[sid] = { text: notes[sid].text, photo: "" };
    }
    return { ...task, notes, records };
  });
  return { ...cls, students, assignments, displayNames };
}
export function sample() {
  const cls = newClass("Class 3A", 24);
  cls.assignments = [
    ["Fractions & Decimals", "Mathematics", 0, "Workbook"],
    ["The Water Cycle", "Science", -1, "Experiment"],
    ["A Day at the Beach", "English", -3, "Essay 2"],
    ["Long Division", "Mathematics", -5, "Practice"],
    ["My Favourite Place", "English", -7, "Essay 1"],
  ].map(([title, subject, offset, category], j) => {
    const due = day(offset),
      records = {};
    cls.students.forEach(({ id }, i) => {
      const k = (i + j * 3) % 24;
      if (
        [
          [2, 6, 10, 13, 17, 22],
          [4, 10, 14, 0],
          [0, 2, 11],
          [5, 1],
          [8, 2],
        ][j].includes(i)
      )
        return;
      const status = (j === 0 ? [1, 5, 11, 16].includes(i) : k % 5 === 1)
        ? "submitted"
        : k % 4 === 3
          ? "completed"
          : "correct";
      const late = j === 0 ? [3, 8, 21].includes(i) : k % 6 === 1;
      const received = new Date(
        day(offset + (late && j ? 1 : 0)) + "T08:00:00",
      );
      received.setMinutes(i * 3);
      const r = (records[id] = {
        status,
        late,
        received: new Date(Math.min(received, Date.now())).toISOString(),
      });
      r.stamped = i === 4 ? 0 : earned(r);
    });
    return { id: id(), title, subject, category, due, records };
  });
  cls.current = cls.assignments[0].id;
  return { demo: true, classes: [cls], active: cls.id };
}
export const vault = "booktick.teacher.v1";
export const demoKey = "booktick.practice.v1";
export const encoder = new TextEncoder();
const decode64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
export function encode64(b) {
  let result = "";
  const bytes = new Uint8Array(b);
  for (let i = 0; i < bytes.length; i += 8192)
    result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(result);
}
export async function credentials(
  password,
  salt = encode64(crypto.getRandomValues(new Uint8Array(16))),
) {
  const raw = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: decode64(salt),
      iterations: 600000,
      hash: "SHA-256",
    },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}
export async function unlock(password, stored, uid) {
  const { salt, iv, cipher, owner } = JSON.parse(stored);
  if (owner !== uid) throw Error("Wrong workspace");
  const auth = await credentials(password, salt);
  const bytes = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: decode64(iv),
      ...(uid ? { additionalData: encoder.encode(uid) } : {}),
    },
    auth.key,
    decode64(cipher),
  );
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (
    data.demo ||
    !data.classes?.length ||
    !data.classes.find((c) => c.id === data.active)
  )
    throw Error();
  return { auth: { ...auth, uid }, data };
}
