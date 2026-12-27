// Verotel calls this after a sale. It is the only trustworthy proof of payment.
import { verify } from './_verotel.js';

export default function handler(req, res) {
  const secret = process.env.VEROTEL_SIGNATURE_KEY;
  if (!secret || !verify({ ...req.query }, secret)) return res.status(400).send('ERROR');
  // TODO before going live: save the sale to a database and unlock the item for the buyer's account
  console.log('sale', req.query.saleID, req.query.custom1);
  res.status(200).send('OK');
}
