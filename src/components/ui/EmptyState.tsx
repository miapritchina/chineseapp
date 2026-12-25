interface Props {
  title: string;
  hint?: string;
}

export function EmptyState({ title, hint }: Props) {
  return (
    <div className="empty">
      {title}
      {hint && <p>{hint}</p>}
    </div>
  );
}
