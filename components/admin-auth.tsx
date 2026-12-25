"use client";
import Image from "next/image";
import { startTransition, useActionState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { changePassword, login, recover } from "@/app/actions";
export default function AdminAuth({
  recovery,
  demo,
  configured,
}: {
  recovery: boolean;
  demo: boolean;
  configured: boolean;
}) {
  const [loginMessage, submit, working] = useActionState(
    recovery ? changePassword : login,
    "",
  );
  const [resetMessage, reset, resetting] = useActionState(recover, "");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string; password: string }>();
  return (
    <div className="login-panel">
      <Image
        unoptimized
        src="/nbpl-logo.png"
        width="55"
        height="55"
        alt="NBPL"
      />
      <h1>{recovery ? "Reset password" : "Administrator"}</h1>
      {demo ? (
        <>
          <p>
            Local development mode uses a separate demonstration database on
            disk.
          </p>
          <div className="toolbar">
            <Link className="button primary" href="/admin">
              Open demo dashboard
            </Link>
          </div>
        </>
      ) : configured ? (
        <>
          <form
            action={submit}
            onSubmit={handleSubmit((values) => {
              const form = new FormData();
              form.set("email", values.email || "");
              form.set("password", values.password);
              startTransition(() => submit(form));
            })}
          >
            {!recovery && (
              <label className="form-field">
                Email
                <input
                  {...register("email", { required: !recovery })}
                  type="email"
                  autoComplete="email"
                  required
                />
              </label>
            )}
            <label className="form-field">
              Password
              <input
                {...register("password", {
                  required: true,
                  minLength: recovery ? 12 : 1,
                })}
                type="password"
                autoComplete={recovery ? "new-password" : "current-password"}
                required
                minLength={recovery ? 12 : 1}
              />
            </label>
            {errors.password && (
              <p className="notice error" role="alert">
                Check the password length.
              </p>
            )}
            {loginMessage && (
              <p className="notice error" role="alert">
                {loginMessage}
              </p>
            )}
            <div className="toolbar">
              <Button type="submit" disabled={working}>
                {recovery ? "Update password" : "Sign in"}
              </Button>
            </div>
          </form>
          {!recovery && (
            <details className="toolbar">
              <summary>Forgot password?</summary>
              <form action={reset}>
                <label className="form-field">
                  Administrator email
                  <input name="email" type="email" required />
                </label>
                <button className="button secondary" disabled={resetting}>
                  Send recovery email
                </button>
                {resetMessage && (
                  <p className="notice" role="status">
                    {resetMessage}
                  </p>
                )}
              </form>
            </details>
          )}
        </>
      ) : (
        <p>Connect Supabase Auth and PostgreSQL to enable sign-in.</p>
      )}
      <div className="toolbar">
        <Link href="/">Return to tournament</Link>
      </div>
    </div>
  );
}
