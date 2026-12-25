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
export function newClass(name, names) {
  return {
    name,
    id: id(),
    students: names.map((n, i) => ({ id: id(), name: n, avatar: i % 12 })),
    assignments: [],
  };
}
export function sample() {
  const cls = newClass("Class 3A", [
    "Aiden Tan",
    "Bella Lim",
    "Caleb Wong",
    "Dahlia Lee",
    "Ethan Ng",
    "Farah Aziz",
    "Grace Ong",
    "Haris Ali",
    "Isabel Goh",
    "Jayden Cho",
    "Kai Chen",
    "Lily Yap",
    "Maya Koh",
    "Noah Lee",
    "Olivia Chan",
    "Priya Raj",
    "Ryan Tan",
    "Sofia Lim",
    "Tara Loh",
    "Uma Kaur",
    "Victor Low",
    "Wei Ming",
    "Yasmin Ali",
    "Zara Teo",
  ]);
  cls.assignments = [
    ["Fractions & Decimals", "Mathematics", 0],
    ["The Water Cycle", "Science", -2],
    ["Story Writing", "English", -5],
    ["Long Division", "Mathematics", -7],
  ].map(([title, subject, offset], j) => {
    const due = day(offset),
      records = {};
    cls.students.forEach(({ id }, i) => {
      const k = (i + j * 3) % 24;
      if (j === 0 ? [2, 6, 10, 13, 17, 22].includes(i) : k % (4 + j) === 0)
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
    return { id: id(), title, subject, due, records };
  });
  cls.current = cls.assignments[0].id;
  return { demo: true, classes: [cls], active: cls.id };
}
export const vault = "booktick.teacher.v1";
export const demoKey = "booktick.practice.v1";
const encoder = new TextEncoder();
const decode64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
function encode64(b) {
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
export async function unlock(password, stored) {
  const { salt, iv, cipher } = JSON.parse(stored);
  const auth = await credentials(password, salt);
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode64(iv) },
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
  return { auth, data };
}
export async function persist(data, auth) {
  if (data.demo) {
    sessionStorage.setItem(demoKey, JSON.stringify(data));
    return;
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    auth.key,
    encoder.encode(JSON.stringify(data)),
  );
  localStorage.setItem(
    vault,
    JSON.stringify({
      salt: auth.salt,
      iv: encode64(iv),
      cipher: encode64(encrypted),
    }),
  );
}
export function downloadBackup() {
  const url = URL.createObjectURL(
    new Blob([localStorage.getItem(vault)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "BookTick-" + day() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
