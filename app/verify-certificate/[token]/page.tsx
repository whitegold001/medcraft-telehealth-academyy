
import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";

import CertificateVerificationClient from "./CertificateVerificationClient";

export const metadata: Metadata = {
  title: "Certificate Verification | MedCraft Telehealth Academy",
  description:
    "Verify certificates officially issued by MedCraft Telehealth Academy.",
};

type PageProps = {
  params: Promise<{
    token: string;
  }>;
};

// ================================================
// DYNAMIC CERTIFICATE CONTENT
// This component must remain inside Suspense.
// ================================================

async function CertificateVerificationContent({
  params,
}: PageProps) {
  // Wait for an actual request.
  await connection();

  // Resolve dynamic route parameters inside Suspense.
  const { token } = await params;

  return (
    <CertificateVerificationClient token={token} />
  );
}

// ================================================
// PAGE SUSPENSE FALLBACK
// ================================================

function VerificationLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-6">

      <div className="text-center">

        <div className="mx-auto mb-5 h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-[#12B6AE]" />

        <h2 className="font-bold text-[#082C8B]">
          MedCraft Certificate Verification
        </h2>

        <p className="mt-2 text-sm text-gray-500">
          Loading certificate information...
        </p>

      </div>

    </main>
  );
}

// ================================================
// MAIN PAGE
// ================================================

export default function VerifyCertificatePage(
  props: PageProps
) {
  return (
    <Suspense fallback={<VerificationLoading />}>
      <CertificateVerificationContent
        params={props.params}
      />
    </Suspense>
  );
}
