
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import {
  createHmac,
  timingSafeEqual,
} from "crypto";

import {
  finalizePaidRegistration,
} from "@/lib/payments/paystack";

// ================================================
// VERIFY MODERN PAYSTACK WEBHOOK SIGNATURE
// ================================================

function verifyModernSignature(
  rawBody: Buffer,
  signature: string,
  secret: string
): boolean {
  const parts = signature.split(",");

  let timestamp: number | null = null;

  const signatures: string[] = [];

  for (const part of parts) {
    const separator = part.indexOf("=");

    if (separator < 0) continue;

    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    if (key === "t") {
      timestamp = Number(value);
    }

    if (key === "v1") {
      const colon = value.indexOf(":");

      if (colon >= 0) {
        signatures.push(value.slice(colon + 1));
      } else {
        signatures.push(value);
      }
    }
  }

  if (
    !timestamp ||
    !Number.isFinite(timestamp) ||
    Math.abs(Date.now() / 1000 - timestamp) > 300
  ) {
    return false;
  }

  const expected = createHmac("sha512", secret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest();

  return signatures.some((signatureValue) => {
    if (!/^[a-f0-9]{128}$/i.test(signatureValue)) {
      return false;
    }

    const received = Buffer.from(signatureValue, "hex");

    return (
      received.length === expected.length &&
      timingSafeEqual(expected, received)
    );
  });
}

// ================================================
// VERIFY LEGACY PAYSTACK SIGNATURE
// ================================================

function verifyLegacySignature(
  rawBody: Buffer,
  signature: string,
  secret: string
): boolean {
  if (!/^[a-f0-9]{128}$/i.test(signature)) {
    return false;
  }

  const expected = createHmac("sha512", secret)
    .update(rawBody)
    .digest();

  const received = Buffer.from(signature, "hex");

  return (
    received.length === expected.length &&
    timingSafeEqual(expected, received)
  );
}

// ================================================
// WEBHOOK ENDPOINT
// ================================================

export async function POST(request: NextRequest) {
  await connection();

  try {
    const rawBody = Buffer.from(
      await request.arrayBuffer()
    );

    const modernSignature =
      request.headers.get("paystack-signature");

    const legacySignature =
      request.headers.get("x-paystack-signature");

    const webhookSecret =
      process.env.PAYSTACK_WEBHOOK_SECRET;

    const paymentSecret =
      process.env.PAYSTACK_SECRET_KEY;

    let validSignature = false;

    if (modernSignature && webhookSecret) {
      validSignature = verifyModernSignature(
        rawBody,
        modernSignature,
        webhookSecret
      );
    } else if (legacySignature && paymentSecret) {
      validSignature = verifyLegacySignature(
        rawBody,
        legacySignature,
        paymentSecret
      );
    }

    if (!validSignature) {
      return NextResponse.json(
        { error: "Invalid Paystack webhook signature." },
        { status: 401 }
      );
    }

    const event = JSON.parse(rawBody.toString("utf8"));

    if (event.event !== "charge.success") {
      return NextResponse.json({
        received: true,
        ignored: true,
      });
    }

    const reference = String(
      event.data?.reference || ""
    ).trim();

    if (!reference) {
      return NextResponse.json(
        { error: "Payment reference is missing." },
        { status: 400 }
      );
    }

    // Verify with Paystack's transaction API before
    // creating any student account.

    const result =
      await finalizePaidRegistration(reference);

    if (!result.paymentConfirmed) {
      return NextResponse.json(
        {
          received: true,
          processed: false,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      received: true,
      processed: true,
      invitationSent: result.invitationSent,
    });

  } catch (error) {
    console.error("Paystack webhook error:", error);

    return NextResponse.json(
      {
        received: false,
        error:
          error instanceof Error
            ? error.message
            : "Webhook processing failed.",
      },
      { status: 500 }
    );
  }
}
