'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { readCart, subscribeToCart } from '../lib/cart-store';
import { cartCount } from '../lib/marketplace';

export default function CartStatusLink() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () => setCount(cartCount(readCart()));
    update();
    return subscribeToCart(update);
  }, []);

  return (
    <Link className="btn btn-sm btn-secondary hb-store-cart-link" href="/checkout" aria-label={`Open cart, ${count} items`}>
      Cart <span aria-hidden="true">{count}</span>
    </Link>
  );
}
