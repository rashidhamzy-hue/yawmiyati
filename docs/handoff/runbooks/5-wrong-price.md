# 5. A wrong price is live

**What happens by itself**

- A price that would lose money is not shown: the product is hidden when Taager raises its cost or minimum over our price.
- Every night all prices are checked again, and an ad stops when its video says another price than the page.
- The amount at the door is calculated on the server. A price changed by a visitor in his browser is never accepted.

**What you do**

1. Look the product up: `/admin/products` → search → open it → "How its price was decided". Often the price is right: Taager's cost changed, or a daily offer ended.
2. It is wrong: write to Claude the store, the Taager ID, the price you see and the price you expect. Claude hides or corrects it.
3. It is wrong for **many** products: Settings → Stores and ordering → **Stop ordering** for that store, then Claude.
4. Too **low**, and orders came in: **keep the promise** for those customers. She saw that price. If the loss is large, decide with Claude before Taager calls her.
5. Too **high**, and orders came in: Taager confirms by phone. Ask Claude how the lower price can be given before the call. The courier must never ask for more than the page said.

**Do not** change the price on the order site or at Taager: ours is sent with every order, and theirs is not used.

**Finished when:** the page shows the right price in a private window and the price check says 0 problems.
