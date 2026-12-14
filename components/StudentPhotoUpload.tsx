
"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Camera, Loader2, User, CheckCircle } from "lucide-react";

type Props = {
  currentPhoto?: string | null;
  onUploadComplete?: (url: string) => void;
};

export default function StudentPhotoUpload({
  currentPhoto,
  onUploadComplete,
}: Props) {
  const supabase = createClient();
  const inputRef = useRef<HTMLInputElement>(null);

  const [photo, setPhoto] = useState(currentPhoto || "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setMessage("");
    setError("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please select a JPG, PNG or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Your image must be smaller than 5MB.");
      return;
    }

    setLoading(true);

    let uploadedPath = "";

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in before uploading.");
      }

      const extension =
        file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
          ? "webp"
          : "jpg";

      uploadedPath = `${user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("student-photos")
        .upload(uploadedPath, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("student-photos")
        .getPublicUrl(uploadedPath);

      const imageUrl = urlData.publicUrl;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ profile_photo_url: imageUrl })
        .eq("id", user.id);

      if (updateError) throw updateError;

      setPhoto(imageUrl);
      onUploadComplete?.(imageUrl);
      setMessage("Your profile photo has been updated successfully.");
    } catch (err) {
      console.error("Student photo upload:", err);

      if (uploadedPath) {
        await supabase.storage
          .from("student-photos")
          .remove([uploadedPath]);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload your photo."
      );
    } finally {
      setLoading(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-5 text-lg font-bold text-[#082C8B]">
        Profile Photo
      </h2>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        {photo ? (
          <img
            src={photo}
            alt="Student profile"
            className="h-28 w-28 rounded-full border-4 border-blue-50 object-cover"
          />
        ) : (
          <div className="flex h-28 w-28 items-center justify-center rounded-full bg-blue-50">
            <User size={48} className="text-[#082C8B]" />
          </div>
        )}

        <div className="text-center sm:text-left">
          <p className="font-semibold text-gray-900">
            Your profile picture
          </p>

          <p className="mt-1 text-sm text-gray-500">
            Upload a professional photo for your student profile.
          </p>

          <button
            type="button"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Camera size={18} />
            )}

            {loading ? "Uploading..." : "Upload Photo"}
          </button>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleUpload}
            className="hidden"
          />
        </div>
      </div>

      {message && (
        <p className="mt-4 flex items-center gap-2 text-sm text-green-700">
          <CheckCircle size={17} />
          {message}
        </p>
      )}

      {error && (
        <p className="mt-4 text-sm text-red-600">{error}</p>
      )}
    </section>
  );
}
