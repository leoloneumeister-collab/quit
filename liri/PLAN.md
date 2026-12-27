# Liri: plan

## 0. Before any more building
- **Is it really Liri?** Short video call. Her chat replies repeat your words back and ask little, which is how chatbots and agency chatters often sound. Not proof, but check.
- **Written agreement:** who owns the code, what you get, who pays fees, how either side can quit. Your own site lists a 3D scroll site at €1,999 plus hosting from €19 a month. If you skip that fee, ask for a clear share (suggestion: 15-25% of site revenue). "Chip in later" is not an agreement.
- **Proof she is 18+ and owns her content** (ID check, written consent for every use).

## 1. Phases
| Phase | What | Done when |
|---|---|---|
| 1 (built) | Personal site, links, teaser | Her photos and links are in, live |
| 2 | Email list, free daily gift | 200+ signups |
| 3 | Shop: cards and content, paid in euros | First 50 buyers |
| 4 | Liri Dollars, collections, mini game | Only if phase 3 sells |

If nobody buys in phase 3, a game will not fix it.

## 2. Liri Dollars
- Fixed rate: 100 = €1. Euro price next to **every** item.
- Sell the exact amount needed, so nobody is stuck with leftovers.
- No expiry, no cash-out, no transfers between users (avoids e-money and fraud trouble).
- **Dropped: hiding the real price.** EU consumer authorities say real-money prices must be clearly shown ([CPC principles, 2025](https://www.reedsmith.com/articles/qas-on-the-eu-consumer-protection-authorities-joint-guidance-paper/)). Non-binding on paper, but it is how they read the law.

## 3. Cards
- You see what you buy. Numbered editions (e.g. 1 of 100) give scarcity without gambling.
- Sets: complete 5 cards, unlock a bonus (voice note, photo set).
- No random paid packs. The EU's proposed [Digital Fairness Act](https://basic-tutorials.com/news/digital-fairness-act-eu-seeks-to-ban-loot-boxes-for-children-subscription-traps-and-dark-patterns/) targets them (not law yet), and payment processors may refuse them.

## 4. Fun stuff that keeps people coming back
- Daily free gift (no streak that resets)
- Loyalty levels by what you collected
- Fan votes on the next shoot
- Birthday card, seasonal drops
- Mini game ("movie night": pick scenes, unlock teasers) earning free coins only
- Monthly spend limit users can set

## 5. Money and rules
- **Payments:** not Stripe or PayPal for adult content. Ask CCBill, Segpay or Verotel. Expect higher fees and reserves ([overview](https://thefinrate.com/adult-merchant-accounts-how-to-get-approved-fast-in-2026/), vendor source, get quotes).
- **OnlyFans:** don't sell OnlyFans content or interactions outside OnlyFans. Secondary sources say the terms ban it. She should read the current terms, because her account is at risk.
- **Germany/EU:** imprint, privacy policy, VAT, withdrawal-right waiver for digital goods, takedown contact.
- **Age checks:** the click-through gate is fine only while the site is non-explicit. Explicit content needs real age verification.
- **Hosting:** check the host allows adult businesses before phase 3.
- Get one hour with a lawyer before phase 3.

## 6. Tech (phase 2 onward)
Next.js, Postgres with a coin ledger (append only), server-side balances, private file storage with expiring links, adult-friendly processor webhooks.

## 7. Verotel (chosen)
Code is ready in `api/` and switched off.
1. She applies as the merchant, since she is the seller. Ask them to confirm the Basic account includes FlexPay.
2. In the Verotel Control Center set the postback URL to `/api/postback` and copy shop ID and signature key.
3. Add them in Vercel as `VEROTEL_SHOP_ID` and `VEROTEL_SIGNATURE_KEY`. Never in the code or chat.
4. Still missing: buyer accounts, database, delivery, age verification, terms, imprint, privacy, refunds.
5. Only when step 4 is done: set `VEROTEL_LIVE=1`.
