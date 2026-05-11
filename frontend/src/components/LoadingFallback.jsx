export default function LoadingFallback() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4"
         style={{ backgroundColor: "var(--gray-50)" }}>
      <img
        src="/logo-card.png"
        alt="Umoyo Digital Shield"
        width={96}
        height={96}
        className="object-contain animate-pulse"
      />
      <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin"
           style={{ borderColor: "var(--green-primary)", borderTopColor: "transparent" }} />
    </div>
  );
}
