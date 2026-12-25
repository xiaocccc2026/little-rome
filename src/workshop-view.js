// Draws the carts between sites, workshops and the warehouse (#53). Where
// a cart is follows from the delivery alone, so a save made on the way
// opens with it in the same place. The first few are drawn, all count.
import { cartPath } from './workshops.js';

export const CARTS_DRAWN = 6; // eight with the two that always go round

const LOOKS = { pottery: 'cart-amphora', wine: 'cart-wine' };
export const cartOf = (good) => LOOKS[good] ?? `cart-${good}`;

export function createWorkshopView({ city, cityIso, makePerson, removePerson, showPerson, facingFor }) {
  const drawn = new Map(); // delivery -> { person, path }

  return {
    update() {
      const shown = city.deliveries.slice(0, CARTS_DRAWN);
      for (const [delivery, { person }] of drawn) {
        if (shown.includes(delivery)) continue;
        removePerson(person);
        drawn.delete(delivery);
      }
      for (const delivery of shown) {
        if (!drawn.has(delivery)) {
          const path = cartPath(city, delivery.from, delivery.to) ?? [[delivery.to.x, delivery.to.y]];
          const person = makePerson(...path[0], cartOf(delivery.good));
          person.who = { is: 'cart', good: delivery.good, loaded: true, to: delivery.to.kind };
          drawn.set(delivery, { person, path });
        }
        const { person, path } = drawn.get(delivery);
        const along = (1 - delivery.left / delivery.days) * (path.length - 1);
        const step = Math.min(Math.floor(along), Math.max(0, path.length - 2));
        const [from, to] = [path[step], path[step + 1] ?? path[step]];
        const part = along - step;
        const at = cityIso(from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part);
        person.distance += Math.hypot(at.x - person.x, at.y - person.y);
        Object.assign(person, at);
        if (from !== to) person.facing = facingFor(to[0] - from[0], to[1] - from[1]);
        showPerson(person);
      }
    },
    people: () => [...drawn.values()].map(({ person }) => person)
  };
}
