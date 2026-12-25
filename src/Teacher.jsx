import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import { ArrowRight, ArrowLeft, ShieldCheck, MailCheck } from "lucide-react";
import config from "./firebase.config.json";
import { credentials, unlock, privateRoster, sample, demoKey } from "./data";
import { readVault, readLegacy, persist } from "./storage";
import "./teacher.css";

// A new tab always starts signed out. There is no remembered Firebase session.
const firebase = initializeAuth(initializeApp(config), {
  persistence: inMemoryPersistence,
});
const minutes = 5;
const channelName = "nicedu.lock";
function message(error) {
  switch (error.code) {
    case "auth/too-many-requests":
      return "Too many attempts. Try again later.";
    case "auth/network-request-failed":
      return "Check your internet connection and try again.";
    case "auth/weak-password":
      return "Choose a stronger password.";
    case "auth/invalid-email":
      return "Check the email address.";
    case "auth/email-already-in-use":
      return "Try signing in or resetting your password.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/user-disabled":
      return "Check your email and password.";
    default:
      return "Couldn’t open NicEdu. Check your connection and browser storage.";
  }
}

export function Teacher({ Brand, Workspace }) {
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState("login");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [email, setEmail] = useState("");
  const current = useRef(null),
    events = useRef(null),
    generation = useRef(0);
  function page(next) {
    fail("");
    setMode(next);
  }
  function lock(notify = true) {
    generation.current++;
    current.current = null;
    flushSync(() => {
      setSession(null);
      setEmail("");
      page("login");
      wait(false);
    });
    if (notify) events.current?.postMessage("lock");
    signOut(firebase).catch(() => {});
  }
  useEffect(() => {
    try {
      sessionStorage.removeItem(demoKey);
    } catch {}
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(channelName)
        : null;
    events.current = channel;
    if (channel) channel.onmessage = () => lock(false);
    let last = Date.now(),
      picking = false;
    function picker(e) {
      picking =
        e.target instanceof HTMLInputElement && e.target.type === "file";
    }
    function done() {
      picking = false;
    }
    document.addEventListener("click", picker, true);
    document.addEventListener("change", done, true);
    document.addEventListener("cancel", done, true);
    function activity() {
      if (current.current && Date.now() - last >= minutes * 60000) lock();
      last = Date.now();
    }
    function check() {
      if (current.current && Date.now() - last >= minutes * 60000) lock();
    }
    function leave() {
      lock(false);
    }
    const id = setInterval(check, 5000);
    const inputs = ["pointerdown", "keydown", "input", "touchstart", "wheel"];
    for (const name of inputs) window.addEventListener(name, activity, true);
    function visible() {
      document.documentElement.classList.toggle("away", document.hidden);
      // Native camera and document pickers can temporarily hide Safari.
      if (document.hidden && !picking) lock(false);
      else check();
      if (!document.hidden) done();
    }
    window.addEventListener("pageshow", visible);
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(id);
      channel?.close();
      document.removeEventListener("click", picker, true);
      document.removeEventListener("change", done, true);
      document.removeEventListener("cancel", done, true);
      for (const name of inputs)
        window.removeEventListener(name, activity, true);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  async function enter(info, data) {
    if (current.current !== info) return;
    const legacy = !data && !!(await readLegacy());
    if (current.current !== info) return;
    setSession({
      ...info,
      legacy,
      data: data
        ? { ...data, classes: data.classes.map(privateRoster) }
        : sample(),
      active: () => current.current === info,
    });
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const password = new FormData(e.currentTarget).get("password");
    const attempt = generation.current;
    const valid = () => attempt === generation.current;
    wait(true);
    fail("");
    try {
      if (mode === "previous") {
        const info = current.current;
        const stored = await readVault(info.uid);
        const { data } = await unlock(password, stored, info.uid);
        if (valid()) await persist(data, info.key);
        await enter(info, data);
        return;
      }
      if (mode === "reset") {
        await sendPasswordResetEmail(firebase, email.trim());
        if (valid()) page("sent");
        return;
      }
      const login =
        mode === "signup"
          ? createUserWithEmailAndPassword
          : signInWithEmailAndPassword;
      const { user } = await login(firebase, email.trim(), password);
      if (!valid()) return;
      if (!user.emailVerified) {
        await sendEmailVerification(user);
        await signOut(firebase);
        if (valid()) page("verify");
        return;
      }
      const uid = user.uid;
      events.current?.postMessage("lock");
      const stored = await readVault(uid);
      if (!valid()) return;
      let key, data;
      if (stored) {
        try {
          const result = await unlock(password, stored, uid);
          key = result.auth;
          data = result.data;
        } catch {
          key = { ...(await credentials(password)), uid };
          if (valid()) {
            current.current = { uid, email: user.email, key };
            page("previous");
          }
          return;
        }
      } else key = { ...(await credentials(password)), uid };
      if (!valid()) return;
      current.current = { uid, email: user.email, key };
      await enter(current.current, data);
    } catch (err) {
      if (!valid()) return;
      if (mode === "previous")
        fail("Couldn’t open these records. Check your previous password.");
      else {
        current.current = null;
        await signOut(firebase).catch(() => {});
        if (valid()) fail(message(err));
      }
    } finally {
      if (valid()) wait(false);
    }
  }
  if (session)
    return (
      <Workspace key={session.uid} session={session} onLock={() => lock()} />
    );
  const signup = mode === "signup",
    login = mode === "login",
    reset = mode === "reset",
    previous = mode === "previous";
  const title = {
    signup: "Create account",
    login: "Teacher sign in",
    reset: "Reset password",
    verify: "Check your email",
    sent: "Check your email",
    previous: "Unlock saved classes",
  }[mode];
  const sent = mode === "verify" || mode === "sent";
  return (
    <main className="lock-screen teacher-screen">
      <section className="panel">
        <Brand />
        {sent ? (
          <MailCheck className="blue" size={56} />
        ) : (
          <img src="./pip.webp" alt="" className="teacher-pip" />
        )}
        <h1>{title}</h1>
        {sent ? (
          <p role="status">
            {mode === "verify"
              ? "Open the verification link, then sign in."
              : "If this account exists, a reset link is on its way."}
          </p>
        ) : (
          <form
            key={mode + generation.current}
            onSubmit={submit}
            autoComplete="off"
          >
            {reset && (
              <p>
                You’ll still need the old password to open encrypted classes and
                backups.
              </p>
            )}
            {previous && (
              <p>
                Enter your previous password once to protect this device’s
                classes with your new password.
              </p>
            )}
            {!previous && (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="off"
                />
              </label>
            )}
            {!reset && (
              <label>
                {previous ? "Previous password" : "Password"}
                <input
                  name="password"
                  type="password"
                  required
                  minLength={signup ? 10 : 1}
                  placeholder={signup ? "10 or more characters" : undefined}
                  autoComplete={signup ? "new-password" : "off"}
                />
              </label>
            )}
            {login && (
              <button
                type="button"
                className="link forgot"
                disabled={busy}
                onClick={() => page("reset")}
              >
                Forgot password?
              </button>
            )}
            {signup && (
              <p>
                Use your own teacher or tutor email. Keep your password safe to
                reopen local classes.
              </p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button disabled={busy} className="primary">
              {busy
                ? "Please wait…"
                : signup
                  ? "Create account"
                  : reset
                    ? "Send reset link"
                    : previous
                      ? "Unlock classes"
                      : "Sign in"}
              <ArrowRight size={18} />
            </button>
          </form>
        )}
        {login ? (
          <button
            className="link"
            disabled={busy}
            onClick={() => page("signup")}
          >
            Create account
          </button>
        ) : (
          <button
            className="link"
            disabled={busy}
            onClick={() => (previous ? lock() : page("login"))}
          >
            <ArrowLeft size={16} />
            Back to sign in
          </button>
        )}
        <small>
          <ShieldCheck size={16} />
          Pupil records stay on this device
        </small>
      </section>
    </main>
  );
}
