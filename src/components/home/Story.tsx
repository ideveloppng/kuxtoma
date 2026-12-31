import Icon from './Icon';

/** Messages from everywhere, which gather into one list of orders as the visitor scrolls. */
const NOTES: [string, string, string, number, number, number][] = [
  // from, text, tone, x (vw), y (svh), tilt
  ['WhatsApp', 'Is this still available?', 'white', -34, -30, -7],
  ['Instagram', 'How much is this one?', 'lilac', 3, -36, 4],
  ['Bank app', 'Who sent this ₦25,000?', 'ash', 33, -25, 7],
  ['Phone call', 'Where is your shop?', 'purple', -37, 6, 5],
  ['WhatsApp', 'I have paid. Check your account', 'white', 35, 10, -5],
  ['To do', 'Copy the orders into the book', 'lilac', -27, 32, -4],
  ['Facebook', 'Do you deliver to Kano?', 'purple', 6, 36, 5],
  ['Instagram', 'Please send me your price list', 'ash', 31, 34, -6],
];

const ORDERS: [string, string, string, string, string][] = [
  ['dress', 'Amina B.', 'Wrap dress, size 12', '₦42,500', 'Paid'],
  ['basket', 'Kola S.', '2 woven baskets', '₦24,000', 'Processing'],
  ['jar', 'Grace O.', 'Glass jar, set of 4', '₦22,000', 'Ready'],
  ['bag', 'Tunde A.', 'Leather bag', '₦38,000', 'Delivered'],
];

export default function Story() {
  return (
    <section className="k-night k-story" data-scene>
      <div className="k-story-stage">
        <h2 className="k-h2 k-story-first">Your customers are asking in five different places.</h2>
        <div className="k-story-notes">
          {NOTES.map(([from, text, tone, x, y, r]) => (
            <p key={text} className={`k-note k-note-${tone}`} style={{ '--x': x, '--y': y, '--r': `${r}deg` } as React.CSSProperties}>
              <span><small>{from}</small>{text}</span>
            </p>
          ))}
        </div>
        <div className="k-story-second">
          <h2 className="k-h2">Bring them to one shop.</h2>
          <div className="k-board">
            <p className="k-board-bar"><b>Orders today</b><small>Sample</small></p>
            <ul>
              {ORDERS.map(([icon, who, what, price, status], i) => (
                <li key={who} style={{ '--i': i } as React.CSSProperties}>
                  <span className="k-board-pic"><Icon name={icon} size={24} width={1.4} /></span>
                  <span className="k-board-who"><b>{who}</b><small>{what}</small></span>
                  <span className="k-board-price">{price}</span>
                  <span className={`k-state is-${status.toLowerCase()}`}>{status}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
