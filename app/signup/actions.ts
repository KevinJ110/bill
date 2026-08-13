"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth"; // your better-auth instance — adjust path if different
import { provisionTenant, SlugTakenError } from "@/lib/tenant-provisioning";
import { slugify, isValidSlug } from "@/lib/slug";

export interface SignupState {
  error?: string;
}

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
const PROTOCOL = process.env.NODE_ENV === "production" ? "https" : "http";

export async function signupAction(
  _prevState: SignupState,
  formData: FormData
): Promise<SignupState> {
  const companyName = String(formData.get("companyName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const requestedSlugRaw = String(formData.get("subdomain") ?? companyName);

  if (!companyName || !email || !password) {
    return { error: "Company name, email and password are all required." };
  }

  const slug = slugify(requestedSlugRaw);
  if (!isValidSlug(slug)) {
    return { error: `"${slug}" isn't available as a subdomain. Try something else.` };
  }

  // 1. Create the user in the control-plane auth tables.
  //    Adjust this call to match your actual better-auth server config —
  //    signature shown is the standard `auth.api.signUpEmail` shape.
  let userId: string;
  try {
    const signUpResult = await auth.api.signUpEmail({
      body: { email, password, name: companyName },
    });
    userId = signUpResult.user.id;
  } catch {
    return { error: "Could not create your account. That email may already be in use." };
  }

  // 2. Provision the tenant database + org record.
  try {
    const org = await provisionTenant({
      companyName,
      requestedSlug: slug,
      ownerUserId: userId,
    });

    redirect(`${PROTOCOL}://${org.slug}.${ROOT_DOMAIN}/dashboard`);
  } catch (err) {
    if (err instanceof SlugTakenError) {
      return { error: err.message };
    }
    console.error("Tenant provisioning failed:", err);
    return {
      error:
        "Your account was created but we couldn't set up your workspace. Please contact support.",
    };
  }
}
