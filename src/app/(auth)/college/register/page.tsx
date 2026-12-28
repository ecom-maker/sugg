import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { CollegeRegisterForm } from "@/components/college/register-form";
import { isFeatureEnabled } from "@/lib/feature-flags";

export const metadata: Metadata = { title: "College Registration — Sugg Platform" };
export const dynamic = "force-dynamic";

export default async function CollegeRegisterPage() {
  const open = await isFeatureEnabled("college_self_registration");

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary text-primary-foreground mb-4">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Register Your Institution</h1>
          <p className="text-gray-500 text-sm mt-2">
            Join the Sugg platform and start receiving verified student admissions.
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
          {open ? (
            <CollegeRegisterForm />
          ) : (
            <div className="text-center py-6">
              <h2 className="text-lg font-semibold text-gray-900">College registration is currently closed</h2>
              <p className="text-gray-500 text-sm mt-2">
                We&apos;re not accepting new institution sign-ups right now. Please check back later or contact the Sugg team.
              </p>
            </div>
          )}
        </div>

        <p className="text-center text-sm text-gray-500 mt-6">
          Already have an account?{" "}
          <Link href="/login" className="text-primary font-medium hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
