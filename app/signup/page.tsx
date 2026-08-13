"use client";

import { useActionState } from "react";
import { signupAction, type SignupState } from "./actions";

const initialState: SignupState = {};

export default function SignupPage() {
  const [state, formAction, pending] = useActionState(signupAction, initialState);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <h1 className="mb-1 text-2xl font-semibold">Start your free 14-day trial</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        No credit card required. Set up your invoicing workspace in under a minute.
      </p>

      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="companyName" className="text-sm font-medium">
            Company name
          </label>
          <input
            id="companyName"
            name="companyName"
            required
            className="rounded-md border px-3 py-2"
            placeholder="Acme Plumbing"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="subdomain" className="text-sm font-medium">
            Your workspace URL
          </label>
          <div className="flex items-center overflow-hidden rounded-md border">
            <input
              id="subdomain"
              name="subdomain"
              className="w-full px-3 py-2 outline-none"
              placeholder="acme"
            />
            <span className="whitespace-nowrap bg-muted px-3 py-2 text-sm text-muted-foreground">
              .yourapp.com
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="rounded-md border px-3 py-2"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            className="rounded-md border px-3 py-2"
          />
        </div>

        {state.error && <p className="text-sm text-red-600">{state.error}</p>}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 rounded-md bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {pending ? "Setting up your workspace…" : "Start free trial"}
        </button>
      </form>
    </main>
  );
}
