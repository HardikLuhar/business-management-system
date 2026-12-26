"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Lock, User, Loader2, LogIn } from "lucide-react";
import { AlertBanner, FormField, Input, Button } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/status")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.authenticated) {
          router.replace("/");
          return;
        }
        setConfigured(Boolean(data.configured));
        setChecking(false);
      })
      .catch(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    if (!configured && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = configured ? "/api/auth/login" : "/api/auth/setup";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Authentication failed. Please check your credentials.");
        setSubmitting(false);
        return;
      }

      if (!configured) {
        router.replace("/setup");
        router.refresh();
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const next = params.get("next");
      router.replace(next && next.startsWith("/") ? next : "/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-app">
        <Loader2 size={24} className="animate-spin text-forest" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-app">
      <div className="w-full max-w-[400px]">
        <div className="card p-7 sm:p-8">
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-14 h-14 rounded-2xl bg-white border border-line flex items-center justify-center mb-3.5 p-1.5 shadow-[0_2px_10px_rgba(24,36,30,0.06)]">
              <Image
                src="/images/catness-logo.png"
                alt="CATNESS logo"
                width={44}
                height={44}
                priority
                className="object-contain"
              />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              {configured ? "Sign in to CatNess" : "Set up admin account"}
            </h1>
            <p className="text-sm text-ink-muted mt-1 leading-5">
              {configured
                ? "Enter your account credentials to continue."
                : "Create your administrator login to protect bills, cash book, and settings."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Username" htmlFor="login-username">
              <div className="relative">
                <User
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                />
                <Input
                  id="login-username"
                  type="text"
                  className="pl-9"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                  required
                />
              </div>
            </FormField>

            <FormField label="Password" htmlFor="login-password">
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                />
                <Input
                  id="login-password"
                  type="password"
                  className="pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={configured ? "Enter password" : "Minimum 4 characters"}
                  autoComplete={configured ? "current-password" : "new-password"}
                  required
                />
              </div>
            </FormField>

            {!configured && (
              <FormField label="Confirm Password" htmlFor="login-confirm">
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                  />
                  <Input
                    id="login-confirm"
                    type="password"
                    className="pl-9"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </FormField>
            )}

            {error && <AlertBanner tone="danger">{error}</AlertBanner>}

            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              icon={<LogIn size={15} />}
              className="w-full !py-2.5 mt-1"
            >
              {submitting
                ? configured
                  ? "Signing in..."
                  : "Creating account..."
                : configured
                ? "Sign In"
                : "Create Account & Sign In"}
            </Button>
          </form>
        </div>
        <p className="text-center text-xs text-ink-muted mt-4">
          CatNess Business Management System
        </p>
      </div>
    </div>
  );
}
