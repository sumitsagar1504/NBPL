"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { adminId, auth, configured, mutate } from "@/lib/store";
import { z } from "zod";

export async function commit(input: unknown, requestId: string) {
  try {
    await mutate(input, requestId);
    revalidatePath("/", "layout");
    return { message: "Saved." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) {
      console.error(error);
      return { error: "The database could not save this change." };
    }
    return {
      error: error instanceof Error ? error.message : "Unable to save changes.",
    };
  }
}
export async function login(_: string, form: FormData) {
  if (!configured) return "Connect Supabase before signing in.";
  const email = z.email().safeParse(form.get("email"));
  const password = z.string().min(1).max(1024).safeParse(form.get("password"));
  if (!email.success || !password.success)
    return "Enter your email and password.";
  const supabase = await auth();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error || !(await adminId())) {
    await supabase.auth.signOut();
    return "Could not sign in with these credentials.";
  }
  redirect("/admin");
}
export async function logout() {
  if (configured) await (await auth()).auth.signOut();
  redirect("/");
}
export async function recover(_: string, form: FormData) {
  if (!configured) return "Connect Supabase before resetting a password.";
  const email = z.email().safeParse(form.get("email"));
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!email.success || !site)
    return "Enter your administrator email and configure the site URL.";
  await (
    await auth()
  ).auth.resetPasswordForEmail(email.data, {
    redirectTo: new URL("/auth/confirm", site).href,
  });
  return "If the address belongs to an account, a recovery email will arrive shortly.";
}
export async function changePassword(_: string, form: FormData) {
  if (!configured || !(await adminId()))
    return "A valid administrator recovery session is required.";
  const password = z.string().min(12).max(1024).safeParse(form.get("password"));
  if (!password.success) return "Use at least 12 characters.";
  const supabase = await auth();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return "Could not update the password.";
  await supabase.auth.signOut();
  redirect("/admin/login");
}
export async function upload(form: FormData) {
  if (!configured || !(await adminId()))
    return {
      error:
        "Media uploads need a configured Supabase administrator. You can enter an HTTPS image URL.",
    };
  const file = form.get("media");
  const extensions: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/avif": "avif",
  };
  if (
    !(file instanceof File) ||
    !extensions[file.type] ||
    file.size > 5 * 1024 * 1024
  )
    return { error: "Select a PNG, JPEG, WebP or AVIF image under 5 MB." };
  const bucket = (await auth()).storage.from("nbpl-media");
  const path = crypto.randomUUID() + "." + extensions[file.type];
  if ((await bucket.upload(path, file)).error)
    return { error: "Could not upload this image." };
  return { url: bucket.getPublicUrl(path).data.publicUrl };
}
