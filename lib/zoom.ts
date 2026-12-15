
type ZoomMeetingInput = {
  topic: string;
  agenda?: string;
  startTime: string;
  duration: number;
  timezone?: string;
};

type ZoomMeetingResult = {
  id: string;
  topic: string;
  join_url: string;
  start_url: string;
  password?: string;
  start_time: string;
};

function getZoomConfiguration() {
  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;

  const hostUserId = process.env.ZOOM_HOST_USER_ID || "me";

  if (!accountId || !clientId || !clientSecret) {
    throw new Error(
      "Zoom configuration is incomplete. Check ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET."
    );
  }

  return { accountId, clientId, clientSecret, hostUserId };
}

// Generate Zoom Server-to-Server OAuth token
async function getZoomAccessToken(): Promise<string> {
  const config = getZoomConfiguration();

  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString("base64");

  const tokenUrl = new URL("https://zoom.us/oauth/token");

  tokenUrl.searchParams.set("grant_type", "account_credentials");
  tokenUrl.searchParams.set("account_id", config.accountId);

  const response = await fetch(tokenUrl.toString(), {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    console.error("Zoom authentication error:", result);
    throw new Error(
      result.reason || result.message || "Unable to authenticate with Zoom."
    );
  }

  return result.access_token as string;
}

// Validate meeting details
function validateMeeting(input: ZoomMeetingInput) {
  if (!input.topic.trim()) {
    throw new Error("Meeting title is required.");
  }

  const startDate = new Date(input.startTime);

  if (Number.isNaN(startDate.getTime())) {
    throw new Error("Invalid Zoom meeting start date.");
  }

  if (startDate.getTime() <= Date.now()) {
    throw new Error("The meeting date must be in the future.");
  }

  if (
    !Number.isInteger(input.duration) ||
    input.duration < 1 ||
    input.duration > 1440
  ) {
    throw new Error("Meeting duration must be between 1 and 1440 minutes.");
  }

  return startDate;
}

// Create Zoom meeting
export async function createZoomMeeting(
  input: ZoomMeetingInput
): Promise<ZoomMeetingResult> {
  const config = getZoomConfiguration();
  const startDate = validateMeeting(input);
  const token = await getZoomAccessToken();

  const endpoint =
    `https://api.zoom.us/v2/users/${encodeURIComponent(config.hostUserId)}/meetings`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      topic: input.topic,
      type: 2,
      agenda: input.agenda || "",
      start_time: startDate.toISOString(),
      duration: input.duration,
      timezone: input.timezone || "Africa/Lagos",
      settings: {
        host_video: true,
        participant_video: false,
        join_before_host: false,
        mute_upon_entry: true,
        waiting_room: true,
        auto_recording: "none",
      },
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.id || !result.join_url) {
    console.error("Zoom meeting creation error:", result);
    throw new Error(
      result.message || result.reason || "Unable to create Zoom meeting."
    );
  }

  return {
    id: String(result.id),
    topic: result.topic,
    join_url: result.join_url,
    start_url: result.start_url,
    password: result.password,
    start_time: result.start_time,
  };
}

// Update an existing Zoom meeting
export async function updateZoomMeeting(
  meetingId: string,
  input: ZoomMeetingInput
): Promise<void> {
  if (!meetingId) {
    throw new Error("Zoom meeting ID is required.");
  }

  const startDate = validateMeeting(input);
  const token = await getZoomAccessToken();

  const response = await fetch(
    `https://api.zoom.us/v2/meetings/${encodeURIComponent(meetingId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({
        topic: input.topic,
        agenda: input.agenda || "",
        start_time: startDate.toISOString(),
        duration: input.duration,
        timezone: input.timezone || "Africa/Lagos",
      }),
    }
  );

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    console.error("Zoom meeting update error:", result);

    throw new Error(
      result.message || result.reason || "Unable to update Zoom meeting."
    );
  }
}

// Delete Zoom meeting
export async function deleteZoomMeeting(
  meetingId: string
): Promise<void> {
  if (!meetingId) {
    throw new Error("Zoom meeting ID is required.");
  }

  const token = await getZoomAccessToken();

  const response = await fetch(
    `https://api.zoom.us/v2/meetings/${encodeURIComponent(meetingId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  if (!response.ok && response.status !== 404) {
    const result = await response.json().catch(() => ({}));

    throw new Error(
      result.message || "Unable to delete Zoom meeting."
    );
  }
}