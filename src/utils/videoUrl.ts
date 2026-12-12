/** URLs de video que la app acepta: YouTube (cualquier formato de enlace) o archivos .mp4/.webm/.ogg por http(s). */
const YOUTUBE_HOSTS = [
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
];
const YOUTUBE_ID = /^[\w-]{11}$/;

const parseHttpUrl = (raw: string) => {
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
};

export const isYouTubeUrl = (raw: string) => {
  const url = parseHttpUrl(raw);
  return url !== null && (url.hostname === "youtu.be" || YOUTUBE_HOSTS.includes(url.hostname));
};

/**
 * Convierte lo que pega el usuario en la URL que se guarda: YouTube (watch, youtu.be, shorts, embed, live)
 * pasa a su versión embebible y un archivo .mp4/.webm/.ogg queda igual. Devuelve null si no es ninguno.
 */
export const toVideoUrl = (raw: string): string | null => {
  const url = parseHttpUrl(raw);
  if (!url) return null;
  let id: string | null = null;
  if (url.hostname === "youtu.be") id = url.pathname.split("/")[1] ?? null;
  else if (YOUTUBE_HOSTS.includes(url.hostname)) {
    const [, first, second] = url.pathname.split("/");
    id =
      first === "watch" ? url.searchParams.get("v") : ["embed", "shorts", "live", "v"].includes(first) ? second : null;
  } else if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) return url.href;
  return id && YOUTUBE_ID.test(id) ? `https://www.youtube.com/embed/${id}` : null;
};
