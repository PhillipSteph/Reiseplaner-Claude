import type { Id } from "../../convex/_generated/dataModel";

export const ACCENTS = [
  { id: "teal", label: "Petrol", swatch: "bg-teal-700" },
  { id: "blue", label: "Blau", swatch: "bg-blue-600" },
  { id: "violet", label: "Violett", swatch: "bg-violet-600" },
  { id: "rose", label: "Rosé", swatch: "bg-rose-600" },
  { id: "orange", label: "Orange", swatch: "bg-orange-600" },
  { id: "green", label: "Grün", swatch: "bg-green-600" },
] as const;

export type Accent = (typeof ACCENTS)[number]["id"];

// Without a configured URL (Docker build), the app talks to the address it was
// loaded from. Files are served from the same address, see Caddyfile.
const base = () =>
  (import.meta.env.VITE_CONVEX_URL as string | undefined) ?? location.origin;

export function storageUrl(id: Id<"_storage">) {
  return `${base()}/api/storage/${id}`;
}

// The backend hands out upload URLs with its internal address. Keep the path
// and swap in the address the app was loaded from.
export function uploadUrl(url: string) {
  const target = new URL(url);
  const app = new URL(base());
  target.protocol = app.protocol;
  target.hostname = app.hostname;
  // Also clears the backend's internal port, which is not reachable from outside.
  target.port = app.port;
  return target.toString();
}

const MAX_SIDE = 1920;

const UNREADABLE =
  "Dieses Bild kann nicht gelesen werden. Bitte wähle ein anderes Bild.";

/**
 * Scales the picture down so the upload stays small on a phone. Decodes with an
 * <img> element, which also reads HEIC photos on iPhones.
 */
export async function shrinkImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error(UNREADABLE);
    });
    const scale = Math.min(
      1,
      MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error(UNREADABLE))),
        "image/jpeg",
        0.85,
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadImage(
  blob: Blob,
  generateUrl: () => Promise<string>,
): Promise<Id<"_storage">> {
  const response = await fetch(uploadUrl(await generateUrl()), {
    method: "POST",
    headers: { "Content-Type": blob.type },
    body: blob,
  });
  if (!response.ok) throw new Error("Hochladen fehlgeschlagen");
  const { storageId } = (await response.json()) as {
    storageId: Id<"_storage">;
  };
  return storageId;
}
