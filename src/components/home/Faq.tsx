const FAQS: [string, string][] = [
  ['How long does vendor approval take?', 'Most applications are reviewed within 24 hours. You will receive a notification once your store is approved or if more information is needed.'],
  ['Do I need a payment gateway to start selling?', 'No. Bank transfer works from the start. Enter your bank details in your store settings and customers can pay right away.'],
  ['Can I use Paystack and bank transfer at the same time?', 'Yes. Turn on any mix of payment methods in your settings. Customers see the ones you turned on at checkout.'],
  ['Is customer data shared between vendors?', 'Never. Each vendor only sees customers who registered or bought through their own store.'],
  ['What currencies are supported?', 'Prices are in Nigerian Naira (₦) for now. More currencies are planned.'],
  ['Can I use my own logo and banner?', 'Yes. Upload both in Store Settings. They show on your store right away.'],
];

export default function Faq({ title = 'Good questions.', items = FAQS }: { title?: string; items?: [string, string][] }) {
  return (
    <section id="faq" className="k-section">
      <div className="k-wrap k-faq">
        <h2 className="k-h2" data-reveal>{title}</h2>
        <div data-reveal>
          {items.map(([q, a]) => (
            <details key={q}><summary>{q}<i aria-hidden="true" /></summary><p>{a}</p></details>
          ))}
        </div>
      </div>
    </section>
  );
}
