import Link from 'next/link';

/**
 * Render transmission text with #hashtags and @handles as links.
 * Plain text, so no markdown dependency and no HTML injection surface.
 */
export default function PostContent({
  content,
  className = '',
}: {
  content: string;
  className?: string;
}) {
  const parts = content.split(/(#[a-zA-Z0-9_]{2,32}|@[a-zA-Z0-9_]{2,50})/g);

  return (
    <p className={`whitespace-pre-wrap break-words ${className}`}>
      {parts.map((part, index) => {
        if (part.startsWith('#') && part.length > 1) {
          const tag = part.slice(1);
          return (
            <Link
              key={index}
              href={`/search?q=%23${encodeURIComponent(tag)}`}
              className="text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
            >
              {part}
            </Link>
          );
        }
        if (part.startsWith('@') && part.length > 1) {
          const handle = part.slice(1);
          return (
            <Link
              key={index}
              href={`/${encodeURIComponent(handle)}`}
              className="text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
            >
              {part}
            </Link>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </p>
  );
}
