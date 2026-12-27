export function ErrorText({ children }: { children: string }) {
  return <p className="error" role="alert">{children}</p>;
}
