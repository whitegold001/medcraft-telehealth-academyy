import { NextResponse } from "next/server";
import {
  getR2Client,
  getR2Config,
} from "@/lib/cloudflare/r2";
import {
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";

export async function GET() {
  try {
    const config = getR2Config();

    const result = await getR2Client().send(
      new ListObjectsV2Command({
        Bucket: config.bucket,
        MaxKeys: 5,
      })
    );

    return NextResponse.json({
      success: true,
      message: "Cloudflare R2 connection successful.",
      bucket: config.bucket,
      objectCount: result.KeyCount,
      objects: result.Contents?.map((item) => ({
        key: item.Key,
        size: item.Size,
      })) || [],
    });
  } catch (error) {
    console.error("R2 connection test failed:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Cloudflare R2 connection failed.",
      },
      { status: 500 }
    );
  }
}