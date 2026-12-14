
import { createHmac } from "node:crypto";

// =====================================================
// MEDCRAFT TELEHEALTH ACADEMY
// ZOOM MEETING SDK HELPER
//
// Uses the current Zoom Client ID / Client Secret.
// Server-side only.
//
// role 0 = Student / Participant
// role 1 = Administrator / Host
// =====================================================

export type ZoomMeetingRole = 0 | 1;

// =====================================================
// BASE64 URL ENCODING
// =====================================================

function base64Url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

// =====================================================
// GENERATE ZOOM MEETING SDK SIGNATURE
// =====================================================

export function generateMeetingSdkSignature(
  meetingNumber: string,
  role: ZoomMeetingRole
): string {

  const clientId =
    process.env.ZOOM_MEETING_SDK_CLIENT_ID;

  const clientSecret =
    process.env.ZOOM_MEETING_SDK_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Zoom Meeting SDK credentials are missing. Check ZOOM_MEETING_SDK_CLIENT_ID and ZOOM_MEETING_SDK_CLIENT_SECRET in .env.local."
    );
  }

  // Validate Zoom meeting number.

  const normalizedMeetingNumber =
    String(meetingNumber).trim();

  if (!/^\d{9,13}$/.test(normalizedMeetingNumber)) {
    throw new Error(
      "Invalid Zoom meeting number."
    );
  }

  // Validate meeting role.

  if (role !== 0 && role !== 1) {
    throw new Error(
      "Invalid Zoom meeting role."
    );
  }

  // Zoom JWT timestamps use Unix seconds.

  const issuedAt =
    Math.floor(Date.now() / 1000) - 30;

  // Two-hour expiration.
  // Zoom requires a minimum of 30 minutes
  // and recommends a maximum of 48 hours.

  const expiresAt =
    issuedAt + 60 * 60 * 2;

  // JWT HEADER.

  const header = {
    alg: "HS256",
    typ: "JWT",
  };

  // JWT PAYLOAD.

  const payload = {
    appKey: clientId,
    mn: normalizedMeetingNumber,
    role,
    iat: issuedAt,
    exp: expiresAt,
    tokenExp: expiresAt,
  };

  const encodedHeader = base64Url(
    JSON.stringify(header)
  );

  const encodedPayload = base64Url(
    JSON.stringify(payload)
  );

  // SIGN WITH ZOOM CLIENT SECRET.

  const unsignedToken =
    `${encodedHeader}.${encodedPayload}`;

  const signature = createHmac(
    "sha256",
    clientSecret
  )
    .update(unsignedToken)
    .digest("base64url");

  return `${unsignedToken}.${signature}`;
}

// =====================================================
// GET ZOOM SERVER-TO-SERVER OAUTH TOKEN
// Used for retrieving administrator host ZAK.
// =====================================================

async function getServerToServerAccessToken(): Promise<string> {

  const accountId =
    process.env.ZOOM_ACCOUNT_ID;

  const clientId =
    process.env.ZOOM_CLIENT_ID;

  const clientSecret =
    process.env.ZOOM_CLIENT_SECRET;

  if (!accountId || !clientId || !clientSecret) {
    throw new Error(
      "Zoom Server-to-Server OAuth credentials are incomplete. Check ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET."
    );
  }

  const credentials = Buffer.from(
    `${clientId}:${clientSecret}`
  ).toString("base64");

  const tokenUrl = new URL(
    "https://zoom.us/oauth/token"
  );

  tokenUrl.searchParams.set(
    "grant_type",
    "account_credentials"
  );

  tokenUrl.searchParams.set(
    "account_id",
    accountId
  );

  const response = await fetch(
    tokenUrl.toString(),
    {
      method: "POST",

      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type":
          "application/x-www-form-urlencoded",
      },

      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    console.error(
      "Zoom OAuth authentication error:",
      result
    );

    throw new Error(
      result.reason ||
      result.message ||
      "Unable to authenticate with Zoom Server-to-Server OAuth."
    );
  }

  return result.access_token as string;
}

// =====================================================
// GET ADMINISTRATOR ZAK TOKEN
//
// ZAK = Zoom Access Key.
// Required to start an existing scheduled meeting
// as the authenticated Zoom host.
// =====================================================

export async function getZoomHostZakToken(): Promise<string> {

  const hostUserId =
    process.env.ZOOM_HOST_USER_ID?.trim();

  if (!hostUserId) {
    throw new Error(
      "ZOOM_HOST_USER_ID is missing from .env.local."
    );
  }

  if (hostUserId.toLowerCase() === "me") {
    throw new Error(
      "Set ZOOM_HOST_USER_ID to the actual Zoom host email or Zoom user ID, not 'me'."
    );
  }

  // 1. GET SERVER ACCESS TOKEN.

  const accessToken =
    await getServerToServerAccessToken();

  // 2. REQUEST HOST ZAK.

  const endpoint =
    `https://api.zoom.us/v2/users/${encodeURIComponent(hostUserId)}/token?type=zak`;

  const response = await fetch(
    endpoint,
    {
      method: "GET",

      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },

      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok || !result.token) {

    console.error(
      "Zoom ZAK retrieval failed:",
      result
    );

    throw new Error(
      result.message ||
      result.reason ||
      "Unable to retrieve the Zoom host authorization token. Verify the user:read:token:admin permission and Zoom host account."
    );
  }

  return result.token as string;
}
