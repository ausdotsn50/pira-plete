/**
 * Who gets the discounted fare (UC04), at the end of the Info tab.
 */
export function DiscountNote() {
  return (
    <section aria-labelledby="discount-note" className="flex flex-col gap-1">
      <h2 id="discount-note" className="section-title">
        20% discount
      </h2>
      <p className="secondary">
        Students, senior citizens and PWDs pay 20% less.
      </p>
      <p className="secondary text-muted">
        Applies every day, including weekends and holidays.
      </p>
    </section>
  );
}
