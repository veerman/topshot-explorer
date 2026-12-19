import { useEffect, useMemo, useState } from "react";
import { subscribeAccountContext, getAccountContext } from "../services/account.context";

/*
 * Subscribes a page to the account context (the address being browsed as)
 * and derives the lookup maps the pages annotate themselves with. Returns
 * null when no address is set, so `const owned = useAccountCollection();`
 * followed by `if (owned) ...` is the whole integration.
 *
 * index shape (all keys numeric or "setID_playID" strings):
 *   total                     moments owned
 *   byPlay:    Map(playID -> count)
 *   byEdition: Map("set_play" -> count)            (parallels included)
 *   bySet:     Map(setID -> { count, editions: Set(playID) })
 *   serials:   Map("set_play_sub" -> [serialNumber, ...])
 */
export function useAccountCollection() {
  const [ctx, setCtx] = useState(getAccountContext);

  useEffect(() => subscribeAccountContext(setCtx), []);

  // The collection index is computed once in account.context whenever the
  // primary or linked moments change, so Navbar and the active page share
  // one copy instead of each indexing 60k+ moments independently.
  // The wrapper keeps a stable identity between renders: pages put the
  // whole return value in useMemo dep arrays, and a fresh literal every
  // render would defeat all of them.
  const index = ctx.index;
  const owned = useMemo(
    () => ({ address: ctx.address, addresses: [ctx.address, ...(ctx.included || [])], index }),
    [ctx.address, ctx.included, index]
  );
  if (!ctx.address) return null;
  return owned;
}
