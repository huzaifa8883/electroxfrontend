import { useState } from "react";
import { Package } from "lucide-react";
import { resolveImageUrl, resolveThumbnailUrl } from "../services/api";

// Retry each candidate once, then show a clean placeholder instead of a broken icon.
function ImageAttempt({ urls, alt, className, eager, placeholderSize }) {
  const [attempt, setAttempt] = useState(0);
  const src = urls[attempt];
  if (!src) return (
    <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-500" role="img" aria-label={alt ? alt + " — photo unavailable" : "Photo unavailable"}>
      <Package size={placeholderSize} />
    </div>
  );
  return <img key={src} src={src} alt={alt} className={className}
    loading={eager ? "eager" : "lazy"} decoding="async"
    onError={() => setAttempt(i => i + 1)} />;
}
export default function ProductImage({ sources = [], alt = "", className = "w-full h-full object-cover", thumbnail = false, cachedThumbnails = {}, eager = false, placeholderSize = 24 }) {
  const urls = [...new Set(sources.flatMap(value => thumbnail ?
    [resolveImageUrl(cachedThumbnails[value]), resolveThumbnailUrl(value), resolveImageUrl(value)] : [resolveImageUrl(value)]).filter(Boolean))];
  return <ImageAttempt key={JSON.stringify(urls)} urls={urls} alt={alt} className={className} eager={eager} placeholderSize={placeholderSize} />;
}
