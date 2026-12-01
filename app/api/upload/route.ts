import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { uploadScreenshot } from "@/lib/cloudinary";
import { isCloudinaryConfigured } from "@/lib/demo-store";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { dataUrl?: string };
    if (!body.dataUrl || !body.dataUrl.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Valid image dataUrl is required." },
        { status: 400 }
      );
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { url: body.dataUrl, publicId: `demo-local-${Date.now()}` },
        { status: 201 }
      );
    }

    const uploaded = await uploadScreenshot(body.dataUrl);
    return NextResponse.json(uploaded, { status: 201 });
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload screenshot to Cloudinary." },
      { status: 500 }
    );
  }
}
