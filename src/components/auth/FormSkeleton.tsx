/** A quiet stand-in while a form is being prepared. */
export function FormSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading the form" className="space-y-7">
      {Array.from({ length: fields }, (_, index) => (
        <div key={index}>
          <div className="bg-ivory/10 h-3 w-28 animate-pulse" />
          <div className="bg-ivory/[0.06] mt-3 h-12 animate-pulse" />
        </div>
      ))}
      <div className="bg-gold/25 h-13 animate-pulse" />
    </div>
  );
}
