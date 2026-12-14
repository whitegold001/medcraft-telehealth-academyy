
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import {
  finalizePaidRegistration,
} from "@/lib/payments/paystack";

export async function POST(request: NextRequest) {
  await connection();

  try {
    const body = await request.json();

    const reference = String(
      body.reference || ""
    ).trim();

    if (
      !reference ||
      !/^MCTA-[A-Za-z0-9-]+$/.test(reference)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid payment reference.",
        },
        { status: 400 }
      );
    }

    const result =
      await finalizePaidRegistration(reference, {
        forceResend: body.resend === true,
      });

    return NextResponse.json(
      result,
      {
        status: result.paymentConfirmed ? 200 : 400,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Paystack verification error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to verify payment.",
      },
      { status: 500 }
    );
  }
}
