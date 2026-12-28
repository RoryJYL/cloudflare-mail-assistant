interface FootnoteLinkProps {
  children: string;
  targetId: string;
  note: string;
}

export function FootnoteLink({ children, targetId, note }: FootnoteLinkProps) {
  return (
    <a className="footnote" href={`#${targetId}`} title={note} aria-label={`${children} · ${note}`}>
      <span>{children}</span>
      <sup aria-hidden="true">*</sup>
    </a>
  );
}
